import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector, useDispatch } from 'react-redux';
import { Upload, Button, message } from 'antd';
import { fetchActivityThread, fetchWorkspaceDetails, uploadLocalKnowledgeBase } from '../../../redux/features/workspace/workspaceActions';
import { postService } from '../../../Services';
import { URL, resolveFileType, ALLOWED_FILE_MIME_TYPES, ALLOWED_FILE_ACCEPT } from '../../../utils/constants';

// Calculate SHA-256 hash of file content
const calculateFileHash = async (file) => {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
};

// Document Upload Helpers
const generatePresignedUrlsForUpload = async (files) => {
  const documentsToSend = files.map((file) => ({
    name: file.name,
    mimetype: resolveFileType(file),
    size: file.size
  }));

  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "upload",
      documents: documentsToSend
    });
    return response.data.data.documents;
  } catch (error) {
    throw new Error(`Failed to generate presigned URLs: ${error.message}`);
  }
};

const uploadToS3 = async (file, presignedData, onProgress) => {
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
        onProgress(percentComplete);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          uid: file.uid,
          s3_key: presignedData.key,
          file_name: file.name,
          file_type: resolveFileType(file),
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

// File icon component
const FileIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 20C1.45 20 0.979167 19.8042 0.5875 19.4125C0.195833 19.0208 0 18.55 0 18V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H9.175C9.44167 0 9.69583 0.05 9.9375 0.15C10.1792 0.25 10.3917 0.391667 10.575 0.575L15.425 5.425C15.6083 5.60833 15.75 5.82083 15.85 6.0625C15.95 6.30417 16 6.55833 16 6.825V18C16 18.55 15.8042 19.0208 15.4125 19.4125C15.0208 19.8042 14.55 20 14 20H2ZM9 6V2H2V18H14V7H10C9.71667 7 9.47917 6.90417 9.2875 6.7125C9.09583 6.52083 9 6.28333 9 6Z" fill="#5C53C0" />
  </svg>
);

// Success icon component
const SuccessIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8.6 11.8L6.45 9.65C6.26667 9.46667 6.03333 9.375 5.75 9.375C5.46667 9.375 5.23333 9.46667 5.05 9.65C4.86667 9.83333 4.775 10.0667 4.775 10.35C4.775 10.6333 4.86667 10.8667 5.05 11.05L7.9 13.9C8.1 14.1 8.33333 14.2 8.6 14.2C8.86667 14.2 9.1 14.1 9.3 13.9L14.95 8.25C15.1333 8.06667 15.225 7.83333 15.225 7.55C15.225 7.26667 15.1333 7.03333 14.95 6.85C14.7667 6.66667 14.5333 6.575 14.25 6.575C13.9667 6.575 13.7333 6.66667 13.55 6.85L8.6 11.8ZM10 20C8.61667 20 7.31667 19.7375 6.1 19.2125C4.88333 18.6875 3.825 17.975 2.925 17.075C2.025 16.175 1.3125 15.1167 0.7875 13.9C0.2625 12.6833 0 11.3833 0 10C0 8.61667 0.2625 7.31667 0.7875 6.1C1.3125 4.88333 2.025 3.825 2.925 2.925C3.825 2.025 4.88333 1.3125 6.1 0.7875C7.31667 0.2625 8.61667 0 10 0C11.3833 0 12.6833 0.2625 13.9 0.7875C15.1167 1.3125 16.175 2.025 17.075 2.925C17.975 3.825 18.6875 4.88333 19.2125 6.1C19.7375 7.31667 20 8.61667 20 10C20 11.3833 19.7375 12.6833 19.2125 13.9C18.6875 15.1167 17.975 16.175 17.075 17.075C16.175 17.975 15.1167 18.6875 13.9 19.2125C12.6833 19.7375 11.3833 20 10 20Z" fill="#129860" />
  </svg>
);

// S2004: Helper extracted above enclosing function — removes a file uid from fileList after duplicate detection
const removeFileFromListById = (uid, setFileListFn) => {
  setFileListFn(prev => prev.filter(f => f.uid !== uid));
};

const UploadKnowledgeBaseButton = ({ droppedFiles = [], onClose }) => {
  const [fileList, setFileList] = useState([]);
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [uploadProgress, setUploadProgress] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [fileHashes, setFileHashes] = useState({}); // Store file content hashes
  const dispatch = useDispatch();
  const { currentActiveWorkspace } = useSelector(state => state.workspace);
  const uploadLocalKnowledgeBaseLoading = useSelector(state => state.workspace.uploadLocalKnowledgeBase?.loading);
  const processedDroppedFiles = React.useRef(new Set());

  // Effect to handle dropped files
  React.useEffect(() => {
    if (droppedFiles?.length > 0) {
      const newFilesToProcess = droppedFiles.filter(file => !processedDroppedFiles.current.has(file.name + file.size));

      if (newFilesToProcess.length > 0) {
        // Mark as processed
        newFilesToProcess.forEach(file => processedDroppedFiles.current.add(file.name + file.size));

        // Create RcFile-like objects (Antd Upload expects uid)
        const filesWithUid = newFilesToProcess.map(file => {
          // If it doesn't have a uid, give it one
          if (!file.uid) {
            const newFile = new File([file], file.name, { type: file.type });
            newFile.uid = `rc-upload-${crypto.randomUUID()}`;
            return newFile;
          }
          return file;
        });

        // Update fileList
        setFileList(prev => [...prev, ...filesWithUid]);

        // Trigger upload for each
        filesWithUid.forEach(file => {
          if (beforeUpload(file)) {
            customUploadRequest({
              file,
              onSuccess: (_res, _file) => {
                // Antd Upload handles status updates internally usually, but since we are manual:
                // We rely on our internal state updates in customUploadRequest
              },
              onError: (err) => {
                console.error("Upload error for dropped file", err);
              }
            });
          }
        });
      }
    }
  }, [droppedFiles]);

  // File validation
  const beforeUpload = (file) => {
    const allowedTypes = ALLOWED_FILE_MIME_TYPES;

    const isTypeAllowed = allowedTypes.includes(file.type);
    const isExtensionAllowed = ALLOWED_FILE_ACCEPT.split(',').some(ext => file.name.toLowerCase().endsWith(ext.trim()));

    if (!isTypeAllowed && !isExtensionAllowed) {
      setFileErrors(prev => ({
        ...prev,
        [file.uid]: `File type not supported. Supported types: ${ALLOWED_FILE_ACCEPT}`
      }));
      return false;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setFileErrors(prev => ({
        ...prev,
        [file.uid]: 'File size exceeds 10MB limit'
      }));
      return false;
    }
    return true;
  };

  // Upload each file to S3
  const customUploadRequest = async ({ file, onSuccess, onError }) => {
    try {
      setFileErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[file.uid];
        return newErrors;
      });

      // Calculate file hash
      const fileHash = await calculateFileHash(file);

      // Check if this content hash already exists in the current batch
      const existingHashEntry = Object.entries(fileHashes).find(
        ([uid, hash]) => hash === fileHash && uid !== file.uid
      );

      if (existingHashEntry) {
        message.error('Duplicate file detected and removed');

        // Remove the file from the list with a small delay to ensure UI updates
        setTimeout(removeFileFromListById.bind(null, file.uid, setFileList), 100);

        onError?.(new Error('Duplicate file content'));
        return;
      }

      // Store the hash
      setFileHashes(prev => ({
        ...prev,
        [file.uid]: fileHash
      }));

      const presignedDataArray = await generatePresignedUrlsForUpload([file]);
      const presignedData = presignedDataArray[0];

      const uploadedDoc = await uploadToS3(file, presignedData, (progress) => {
        setUploadProgress(prev => ({
          ...prev,
          [file.uid]: Math.round(progress)
        }));
      });

      // Include file hash in the uploaded document
      const docWithHash = {
        ...uploadedDoc,
        file_hash: fileHash
      };

      setUploadedDocs(prev => [...prev, docWithHash]);
      setUploadProgress(prev => {
        const newProgress = { ...prev };
        delete newProgress[file.uid];
        return newProgress;
      });

      onSuccess?.("ok", file);
    } catch (error) {
      setFileErrors(prev => ({
        ...prev,
        [file.uid]: error.message
      }));
      setUploadProgress(prev => {
        const newProgress = { ...prev };
        delete newProgress[file.uid];
        return newProgress;
      });
      // Remove hash on error
      setFileHashes(prev => {
        const newHashes = { ...prev };
        delete newHashes[file.uid];
        return newHashes;
      });
      onError?.(error);
    }
  };

  // Handle file list changes
  const handleUploadChange = ({ fileList: newFileList }) => {
    setFileList(newFileList);
    // Remove docs and progress for deleted files
    const activeFileUids = new Set(newFileList.map(f => f.uid));
    const isDocInFileList = (doc) => newFileList.some(f => f.name === doc.file_name);
    setUploadedDocs(prevDocs => prevDocs.filter(isDocInFileList));
    setUploadProgress(prev => {
      const newProgress = { ...prev };
      Object.keys(newProgress).forEach(uid => {
        if (!activeFileUids.has(uid)) {
          delete newProgress[uid];
        }
      });
      return newProgress;
    });
    setFileErrors(prev => {
      const newErrors = { ...prev };
      Object.keys(newErrors).forEach(uid => {
        if (!activeFileUids.has(uid)) {
          delete newErrors[uid];
        }
      });
      return newErrors;
    });
    setFileHashes(prev => {
      const newHashes = { ...prev };
      Object.keys(newHashes).forEach(uid => {
        if (!activeFileUids.has(uid)) {
          delete newHashes[uid];
        }
      });
      return newHashes;
    });
  };

  // Remove a single file from all state maps
  const handleRemoveFile = (uid) => {
    setFileList((prev) => prev.filter((f) => f.uid !== uid));
    setUploadedDocs((prev) => prev.filter((d) => d.uid !== uid));
    setUploadProgress(prev => {
      const newProgress = { ...prev };
      delete newProgress[uid];
      return newProgress;
    });
    setFileErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[uid];
      return newErrors;
    });
    setFileHashes(prev => {
      const newHashes = { ...prev };
      delete newHashes[uid];
      return newHashes;
    });
  };

  // Submit all uploaded docs to backend
  const handleSubmitDocs = async () => {
    if (!uploadedDocs.length) {
      message.warning('Please upload at least one file before submitting.');
      return;
    }

    if (Object.keys(uploadProgress).length > 0) {
      message.warning('Please wait for all files to finish uploading.');
      return;
    }

    if (currentActiveWorkspace?.id) {
      try {
        const response = await Promise.resolve(dispatch(uploadLocalKnowledgeBase({
          workspaceId: currentActiveWorkspace.id,
          document: { documents: uploadedDocs.map(doc => ({ ...doc, doc_origin: 'workspace_upload' })) }
        })));

        // Check if response indicates success
        if (response?.payload?.data?.success === true && response?.payload?.data?.status === "Done") {
          message.success('Knowledge base documents submitted successfully.');
          setUploadedDocs([]);
          setFileList([]);
          setUploadProgress({});
          setFileErrors({});
          setFileHashes({});
          // Sync activity thread and workspace details after upload
          dispatch(fetchActivityThread({
            workspaceId: currentActiveWorkspace.id,
          }));
          dispatch(fetchWorkspaceDetails(currentActiveWorkspace.id));
          if (onClose) {
            onClose();
          }
        } else {
          message.error('Failed to submit knowledge base documents.');
        }
      } catch (err) {
        console.error('Failed to submit knowledge base documents:', err);
        message.error('Failed to submit knowledge base documents.');
      }
    } else {
      message.error('No active workspace or agent found.');
    }
  };

  return (
    <div className="flex flex-col max-h-[70vh]">
      <div className="overflow-y-auto flex-1 pr-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-thumb]:bg-gray-400 [&::-webkit-scrollbar-thumb]:rounded-full">
        <div className="space-y-4">
          {/* Upload Area */}

          <div className='bg-[#F6F6FD] border-none rounded-2xl p-4'>
            <div className="rounded-[11px] p-[2px] border-2 border-dashed border-gray-300 bg-white">
              <div className="bg-white rounded-[9px] p-2">
                <div className="text-[10px] font-normal text-[#3C3B69]">Upload File to Attach</div>
                <Upload.Dragger
                  multiple
                  maxCount={5}
                  fileList={fileList}
                  accept={ALLOWED_FILE_ACCEPT}
                  beforeUpload={beforeUpload}
                  onChange={handleUploadChange}
                  customRequest={customUploadRequest}
                  showUploadList={false}
                  className="
              [&_.ant-upload-drag]:!border-0
              [&_.ant-upload-drag]:!bg-white
              [&_.ant-upload-drag]:!h-[50px]
              [&_.ant-upload-drag]:!p-0
              [&_.ant-upload-drag]:!m-0
              hover:[&_.ant-upload-drag]:!bg-gray-50
            "
                >
                  <div className="text-center">
                    <div className="text-[#717196] text-sm mb-1">
                      Drag & Drop File here or <button type="button" tabIndex={0} className="text-blue-500 underline cursor-pointer bg-transparent border-none p-0 font-inherit" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.currentTarget.click(); } }}>Browse</button>
                    </div>
                    <div className="text-xs text-gray-400">(Max 5 Files, 10 MB each)</div>
                  </div>
                </Upload.Dragger>
              </div>
            </div>

            {/* File List with Progress */}
            {(fileList.length > 0 || uploadedDocs.length > 0) && (
              <div className="mt-4">
                <div className="text-xs font-normal text-[#3E3696] mb-3">
                  Selected Files <span className="text-gray-500 font-normal">{uploadedDocs.length} of {fileList.length} Files Uploaded...</span>
                </div>
                <div className="space-y-3 flex flex-col items-end">
                  {fileList.map((fileItem) => {
                    const uploadedDoc = uploadedDocs.find(d => d.uid === fileItem.uid);
                    const progress = uploadProgress[fileItem.uid];
                    const error = fileErrors[fileItem.uid];
                    const isUploading = progress !== undefined && progress < 100;
                    const isComplete = uploadedDoc && progress === undefined;
                    let currentProgress;
                    if (isUploading) {
                      currentProgress = progress;
                    } else {
                      currentProgress = isComplete ? 100 : 0;
                    }

                    return (
                      <div key={fileItem.uid} className="w-10/12 bg-[#EAE8FF] rounded-lg p-2 flex items-center gap-3">
                        {/* File icon */}
                        <div className="rounded bg-purple-100 flex items-center justify-center flex-shrink-0 w-8 h-8">
                          <FileIcon />
                        </div>

                        {/* File details and progress */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-gray-700 truncate flex-1">
                              {fileItem.name}
                            </span>
                            <div className="flex items-center gap-2 ml-3">
                              {isComplete && (
                                <span className="text-green-500 text-sm flex-shrink-0">
                                  <SuccessIcon />
                                </span>
                              )}
                              {error ? (
                                <span className="text-red-500 text-xs font-medium flex-shrink-0">Error</span>
                              ) : (
                                <span className="text-xs text-gray-600 font-medium flex-shrink-0">
                                  {currentProgress}%
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Progress bar or error message */}
                          {error ? (
                            <div className="text-xs text-red-500 truncate">{error}</div>
                          ) : (
                            <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                              <div
                                style={{
                                  width: `${currentProgress}%`,
                                  height: '100%',
                                  background: 'linear-gradient(90deg, #DC7CEF 0%, #4495EB 50%, #66CCE5 100%)',
                                  transition: 'width 0.3s ease'
                                }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Remove button */}
                        <button
                          onClick={() => handleRemoveFile(fileItem.uid)}
                          className="text-gray-400 hover:text-red-500 transition text-lg flex-shrink-0"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Submit button */}
      <div className="mt-4 pt-2 border-t border-gray-100 flex justify-center flex-shrink-0">
        <Button
          type="primary"
          loading={uploadLocalKnowledgeBaseLoading}
          className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#3E3696] !border-[#3E3696] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed"
          onClick={handleSubmitDocs}
          disabled={
            uploadLocalKnowledgeBaseLoading ||
            uploadedDocs.length === 0 ||
            Object.keys(uploadProgress).length !== 0
          }
        >
          {uploadLocalKnowledgeBaseLoading ? "Submitting..." : "Submit"}
        </Button>
      </div>

    </div>
  );
};

UploadKnowledgeBaseButton.propTypes = {
  droppedFiles: PropTypes.array,
  onClose: PropTypes.func,
};

export default UploadKnowledgeBaseButton;
