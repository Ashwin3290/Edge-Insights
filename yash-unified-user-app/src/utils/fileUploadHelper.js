
import { postService } from '../Services';
import { URL, resolveFileType } from './constants';

/**
 * Calculate SHA-256 hash of file content
 */
export const calculateFileHash = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Generate Presigned URLs for file upload
 */
export const generatePresignedUrlsForUpload = async (files) => {
    const documentsToSend = files.map((file) => ({
        name: file.name,
        mimetype: resolveFileType(file),
        size: file.size
    }));

    try {
        const response = await postService(`${URL}/generate-s3-presigned-urls`,
            { action: "upload", documents: documentsToSend },
            {
                headers: {
                    Accept: "application/json",
                }
            }
        );

        // Check multiple possible paths for the documents array
        const docs = response?.data?.data?.documents || response?.data?.documents || [];
        return docs;
    } catch (err) {
        console.error("Failed to generate presigned URLs:", err);
        return [];
    }
};

/**
 * Upload a file to S3 using a presigned URL
 */
export const uploadToS3 = async (file, presignedData, onProgress) => {
    const formDataUpload = new FormData();
    Object.keys(presignedData.fields).forEach((key) => {
        formDataUpload.append(key, presignedData.fields[key]);
    });
    formDataUpload.append("file", file);

    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        // Track upload progress
        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                if (onProgress) onProgress(percentComplete);
            }
        });

        xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve({
                    uid: file.uid,
                    s3_key: presignedData.key,
                    file_name: file.name,
                    file_type: file.type,
                    file_url: presignedData.key,
                    file_size: file.size
                });
            } else {
                reject(new Error(`S3 upload failed: ${xhr.status}`));
            }
        });

        xhr.addEventListener('error', () => {
            reject(new Error('Network error during upload'));
        });

        xhr.addEventListener('abort', () => {
            reject(new Error('Upload cancelled'));
        });


        xhr.open('POST', presignedData.url);
        xhr.send(formDataUpload);
    });
};

/**
 * Generate a view-only presigned URL for a file
 */
export const getPresignedUrl = async (key) => {
    if (!key || typeof key !== 'string') {
        console.warn('Invalid key provided to getPresignedUrl:', key);
        return null;
    }

    try {
        const response = await postService(`${URL}/generate-s3-presigned-urls`, {
            action: 'view',
            documents: [{ key }]
        });

        const url = response?.data?.data?.documents?.[0]?.url;

        if (!url) {
            console.warn('No URL found in response:', response);
            return null;
        }

        return url;
    } catch (error) {
        console.error('Presigned URL error:', error);
        return null;
    }
};

export const generateReportPresignedUrls = async (files) => {
    const documents = files.map((file) => ({
        name: file.name,
        mimetype: file.type,
        size: file.size,
    }));
    try {
        console.log("DEBUG: Calling generate-s3-presigned-urls with:", documents);
        const response = await postService(`${URL}/generate-s3-presigned-urls`, { action: "upload", documents });
        console.log("DEBUG: Raw API response for presigned URLs:", response);
        
        // Check multiple possible paths for the documents array
        const docs = response?.data?.data?.documents || response?.data?.documents || [];
        console.log("DEBUG: Extracted documents array:", docs);
        return docs;
    } catch (err) {
        console.error("Failed to generate presigned URLs:", err);
        return [];
    }
};

export const uploadFileToS3 = async (file, presignedDoc) => {
    console.log("DEBUG: Initiating S3 upload for:", file.name);
    if (presignedDoc.fields) {
        const formData = new FormData();
        // S3 requires fields to be appended BEFORE the file
        Object.entries(presignedDoc.fields).forEach(([key, value]) => {
            formData.append(key, value);
        });
        // The 'file' field MUST be last
        formData.append("file", file);

        let uploadUrl = String(presignedDoc.url || '').trim();
        if (!uploadUrl.endsWith('/')) uploadUrl += '/';

        try {
            const response = await fetch(uploadUrl, { 
                method: "POST", 
                body: formData 
            });

            if (!response.ok) {
                const errorXml = await response.text();
                console.error("CRITICAL: S3 POST Upload Failed!", {
                    status: response.status,
                    statusText: response.statusText,
                    errorDetail: errorXml
                });
                throw new Error(`S3 Upload Failed: ${response.status} ${errorXml}`);
            }

            // Construct the final URL
            const finalUrl = uploadUrl.replace(/\/+$/, "") + "/" + presignedDoc.fields.key;
            console.log("SUCCESS: File uploaded to S3:", finalUrl);
            return finalUrl;
        } catch (err) {
            console.error("S3 POST Fetch Error:", err);
            throw err;
        }
    } else if (presignedDoc.url) {
        // Handle PUT uploads if fields aren't provided
        try {
            const response = await fetch(presignedDoc.url, { 
                method: "PUT", 
                body: file, 
                headers: { "Content-Type": file.type } 
            });
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`S3 PUT failed: ${response.status} ${errorText}`);
            }
            return presignedDoc.url.split("?")[0];
        } catch (err) {
            console.error("S3 PUT Fetch Error:", err);
            throw err;
        }
    }
    throw new Error("Invalid presignedDoc: missing fields or url");
};

export const formatFileSizeNumber = (bytes) => {
    if (bytes === 0) return "0B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + sizes[i];
};