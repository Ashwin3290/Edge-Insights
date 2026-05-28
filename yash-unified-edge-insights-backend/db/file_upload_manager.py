import os
import pandas as pd
import boto3
import logging
from datetime import datetime, timedelta
from typing import Dict, Optional
from sqlalchemy import create_engine, text, inspect
from urllib.parse import quote_plus
from io import BytesIO

logger = logging.getLogger(__name__)

class FileUploadManager:
    """Manages dynamic CSV/XLSX file uploads to Supabase database"""
    
    def __init__(self, db_connection_string: str, s3_client=None):
        """
        Initialize the file upload manager
        
        Args:
            db_connection_string: PostgreSQL connection string
            s3_client: Optional boto3 S3 client for downloading files from S3
        """
        self.engine = create_engine(db_connection_string)
        self.s3_client = s3_client
        self.uploaded_tables = {}  # Track uploaded tables and their expiry times
        
    def download_file_from_s3(self, s3_url: str) -> BytesIO:
        """Download file from S3 URL"""
        try:
            # Parse S3 URL to extract bucket and key
            # Format: https://bucket-name.s3.region.amazonaws.com/key
            # or s3://bucket-name/key
            if s3_url.startswith('s3://'):
                parts = s3_url.replace('s3://', '').split('/', 1)
                bucket = parts[0]
                key = parts[1] if len(parts) > 1 else ''
            else:
                # Parse HTTPS URL
                from urllib.parse import urlparse
                parsed = urlparse(s3_url)
                bucket = parsed.netloc.split('.')[0]
                key = parsed.path.lstrip('/')
            
            logger.info(f"Downloading from S3 - Bucket: {bucket}, Key: {key}")
            
            # Download file from S3
            file_obj = BytesIO()
            self.s3_client.download_fileobj(bucket, key, file_obj)
            file_obj.seek(0)
            
            return file_obj
        except Exception as e:
            logger.error(f"Error downloading file from S3: {e}")
            raise ValueError(f"Failed to download file from S3: {str(e)}")
    
    def read_file_to_dataframe(self, file_content: BytesIO, filename: str) -> pd.DataFrame:
        """Read CSV or XLSX file into pandas DataFrame"""
        try:
            if filename.endswith('.csv'):
                df = pd.read_csv(file_content)
            elif filename.endswith('.xlsx') or filename.endswith('.xls'):
                df = pd.read_excel(file_content)
            else:
                raise ValueError(f"Unsupported file format: {filename}. Only CSV and XLSX are supported.")
            
            logger.info(f"Successfully read file {filename} with {len(df)} rows and {len(df.columns)} columns")
            return df
        except Exception as e:
            logger.error(f"Error reading file {filename}: {e}")
            raise ValueError(f"Failed to read file: {str(e)}")
    
    def sanitize_table_name(self, filename: str, session_id: str) -> str:
        """Generate a safe table name from filename and session ID"""
        # Remove file extension and special characters
        base_name = os.path.splitext(filename)[0]
        base_name = ''.join(c if c.isalnum() else '_' for c in base_name)
        
        # Add session prefix and timestamp to ensure uniqueness
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        table_name = f"temp_{base_name}_{timestamp}_{session_id[:8]}"
        
        # Ensure table name is not too long (PostgreSQL limit is 63 characters)
        if len(table_name) > 63:
            table_name = table_name[:63]
        
        return table_name.lower()
    
    def sanitize_column_names(self, df: pd.DataFrame) -> pd.DataFrame:
        """Sanitize column names to be SQL-safe"""
        new_columns = []
        for col in df.columns:
            # Replace spaces and special characters with underscores
            safe_col = ''.join(c if c.isalnum() else '_' for c in str(col))
            # Ensure column doesn't start with a number
            if safe_col[0].isdigit():
                safe_col = 'col_' + safe_col
            new_columns.append(safe_col.lower())
        
        df.columns = new_columns
        return df
    
    def create_table_from_dataframe(self, df: pd.DataFrame, table_name: str, session_id: str) -> Dict:
        """
        Create a table in Supabase from DataFrame
        
        Args:
            df: pandas DataFrame with the data
            table_name: Name for the new table
            session_id: Session ID for tracking
            
        Returns:
            Dictionary with table info
        """
        try:
            # Sanitize column names
            df = self.sanitize_column_names(df)
            
            # Create table using pandas to_sql
            df.to_sql(table_name, self.engine, if_exists='replace', index=False)
            
            # Calculate expiry time (1 hour from now)
            expiry_time = datetime.now() + timedelta(hours=1)
            
            # Track the uploaded table
            self.uploaded_tables[table_name] = {
                'session_id': session_id,
                'created_at': datetime.now(),
                'expiry_time': expiry_time,
                'row_count': len(df),
                'columns': list(df.columns)
            }
            
            logger.info(f"Created table {table_name} with {len(df)} rows. Expires at {expiry_time}")
            
            return {
                'table_name': table_name,
                'row_count': len(df),
                'columns': list(df.columns),
                'expiry_time': expiry_time.isoformat(),
                'message': f'Table created successfully. Will be automatically deleted after 1 hour.'
            }
        except Exception as e:
            logger.error(f"Error creating table from DataFrame: {e}")
            raise ValueError(f"Failed to create table: {str(e)}")
    
    def upload_file(self, file_content: BytesIO, filename: str, session_id: str, s3_url: Optional[str] = None) -> Dict:
        """
        Main method to upload and process a file
        
        Args:
            file_content: File content as BytesIO (if local upload)
            filename: Original filename
            session_id: Session ID for tracking
            s3_url: Optional S3 URL if file is in S3
            
        Returns:
            Dictionary with upload result
        """
        try:
            # If S3 URL is provided, download from S3
            if s3_url:
                logger.info(f"Downloading file from S3: {s3_url}")
                file_content = self.download_file_from_s3(s3_url)
            
            # Read file into DataFrame
            df = self.read_file_to_dataframe(file_content, filename)
            
            # Generate table name
            table_name = self.sanitize_table_name(filename, session_id)
            
            # Create table in database
            result = self.create_table_from_dataframe(df, table_name, session_id)
            
            return {
                'success': True,
                **result
            }
        except Exception as e:
            logger.error(f"Error in upload_file: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def cleanup_expired_tables(self):
        """Remove tables that have expired (older than 1 hour)"""
        current_time = datetime.now()
        tables_to_remove = []
        
        for table_name, info in self.uploaded_tables.items():
            if current_time >= info['expiry_time']:
                try:
                    with self.engine.connect() as conn:
                        conn.execute(text(f"DROP TABLE IF EXISTS {table_name}"))
                        conn.commit()
                    logger.info(f"Dropped expired table: {table_name}")
                    tables_to_remove.append(table_name)
                except Exception as e:
                    logger.error(f"Error dropping table {table_name}: {e}")
        
        # Remove from tracking
        for table_name in tables_to_remove:
            del self.uploaded_tables[table_name]
        
        if tables_to_remove:
            logger.info(f"Cleaned up {len(tables_to_remove)} expired tables")
    
    def get_table_info(self, table_name: str) -> Optional[Dict]:
        """Get information about an uploaded table"""
        return self.uploaded_tables.get(table_name)
    
    def list_active_tables(self, session_id: Optional[str] = None) -> list:
        """List all active uploaded tables, optionally filtered by session"""
        tables = []
        for table_name, info in self.uploaded_tables.items():
            if session_id is None or info['session_id'] == session_id:
                tables.append({
                    'table_name': table_name,
                    **info,
                    'created_at': info['created_at'].isoformat(),
                    'expiry_time': info['expiry_time'].isoformat()
                })
        return tables
