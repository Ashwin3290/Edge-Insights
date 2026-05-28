import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import {
  Modal,
  Select,
  Upload,
  Button,
  message,
} from "antd";
import { CheckCircle, X, Check } from "lucide-react";
import {
  createSupportTicket,
  getListSupportSubject,
} from "../../../redux/features/chat/chatActions";
import { mimetypes, URL } from "../../../utils/constants";
import {
  setAllSupportListToNull,
} from "../../../redux/features/chat/chatSlice";
import TextArea from "antd/es/input/TextArea";
import { postService } from "../../../Services";

const { Option } = Select;

const allowedTypes = new Set(
  Object.values(mimetypes).flatMap(typesObj => Object.keys(typesObj))
);

const Feedback = ({ isOpen = false, onClose = null }) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [feedbackDescription, setFeedbackDescription] = useState("");
  const [selectedSupportSubject, setSelectedSupportSubject] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dispatch = useDispatch();
  const listSupportSubject = useSelector((state) => state.chat.listSupportSubject?.data) || [];
  const createSupportTicketLoading = useSelector((state) => state.chat.supportTicket?.loading) || false;
  const getListSupportSubjectLoading = useSelector((state) => state.chat.listSupportSubject?.loading) || false;

  // Initial load of "feedback" subjects
  useEffect(() => {
    dispatch(getListSupportSubject("feedback"));
  }, [dispatch]);

  // Handle external isOpen prop
  useEffect(() => {
    if (isOpen) {
      openModal();
    }
  }, [isOpen]);

  const openModal = () => {
    dispatch(getListSupportSubject("feedback"));
    setIsModalVisible(true);
    setIsSubmitted(false);
    setFeedbackDescription("");
    setSelectedSupportSubject("");
    setFileList([]);
  };

  const closeModal = () => {
    dispatch(setAllSupportListToNull(null));
    setIsModalVisible(false);
    setIsSubmitted(false);
    setFeedbackDescription("");
    setSelectedSupportSubject("");
    setFileList([]);
    if (onClose) onClose();
  };

  // Validate individual file before it enters the list
  const validateFileUpload = (file) => { // NOSONAR - intentional: Ant Design Upload.beforeUpload requires LIST_IGNORE or false
    const isLt10M = file.size / 1024 / 1024 < 10;
    let errorMsg = "";
    if (!isLt10M) {
      errorMsg = "File must be smaller than 10MB!";
    } else if (!allowedTypes.has(file.type)) {
      errorMsg = "File type not allowed!";
    }
    if (errorMsg) {
      message.error(errorMsg);
      setFileList(prev => prev.filter(f => f.uid !== file.uid));
      return Upload.LIST_IGNORE;
    }
    return false; // prevent auto upload
  };

  // Clean up invalid files in drag/drop or multiple selection
  const handleFileChange = ({ fileList: newFileList }) => {
    const valid = newFileList.filter(file => {
      const isLt10M = file.size / 1024 / 1024 < 10;
      const isAllowed = allowedTypes.has(file.type);
      if (!isLt10M) message.error(`"${file.name}" exceeds 10MB.`);
      if (!isAllowed) message.error(`"${file.name}" type not allowed.`);
      return isLt10M && isAllowed;
    });
    setFileList(valid);
  };

  // Request presigned URLs
  const generatePresignedUrlsForUpload = async (files) => {
    const documents = files.map((file) => ({
      name: file.name,
      mimetype: file.type,
      size: file.size,
    }));

    try {
      const response = await postService(`${URL}/generate-s3-presigned-urls`, {
        action: "upload",
        documents
      });
      return response?.data?.data?.documents || [];
    } catch (error) {
      console.error("Failed to generate presigned URLs", error);
      return [];
    }
  };

  // Upload using either POST (fields) or PUT (url)
  const uploadFileToS3 = async (file, presignedDoc) => {
    if (!presignedDoc?.url) {
      throw new Error(`No presigned URL received for file: ${file.name}`)
    }

    const formData = new FormData()
    Object.entries(presignedDoc.fields || {}).forEach(([key, value]) => formData.append(key, value))
    formData.append('file', file)

    const response = await fetch(presignedDoc.url, { method: 'POST', body: formData })
    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status} ${response.statusText}`)
    }

    return `${presignedDoc.url.split('?')[0]}${presignedDoc.fields.key}`
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + sizes[i];
  };

  const uploadFilesOnSubmit = async () => {
    if (!fileList.length) return [];
    const realFiles = fileList
      .filter(f => f.originFileObj)
      .map(f => f.originFileObj);
    if (!realFiles.length) return [];
    const presignedDocs = await generatePresignedUrlsForUpload(realFiles);

    return Promise.all(
      realFiles.map(async (file, idx) => {
        const doc = presignedDocs[idx];
        const url = await uploadFileToS3(file, doc);
        return {
          file_name: doc.name || file.name,
          file_type: doc.mimetype || file.type,
          file_url: url,
          file_size: formatFileSize(file.size),
        };
      })
    );
  };

  const submitFeedback = async () => {
    if (!feedbackDescription.trim()) return message.error("Please enter a description.");
    if (!selectedSupportSubject) return message.error("Please select a subject.");

    const userId = localStorage.getItem("user_id");
    if (!userId) return message.error("User ID not found.");

    setIsSubmitting(true);
    try {
      const supportDocuments = await uploadFilesOnSubmit();
      const payload = {
        user_id: userId,
        subject_id: Number.parseInt(selectedSupportSubject),
        description: feedbackDescription.trim(),
        status: "open",
        priority: "medium",
        assigned_to: null,
        type: "feedback",
        support_documents: supportDocuments,
      };
      await dispatch(createSupportTicket(payload)).unwrap();
      message.success("Feedback submitted!");
      setIsSubmitted(true);
    } catch (err) {
      message.error(err?.message || "Submission failed.");
      setIsSubmitted(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
        title={
          <div className="flex items-center justify-between w-full mb-2.5">
            <span className="text-lg font-semibold text-[#3E3696]">Share Feedback</span>
            <button
              type="button"
              onClick={closeModal}
              className="text-[#6F6D8A] font-semibold text-lg cursor-pointer rounded-lg transition-colors duration-200 bg-transparent border-none"
            >
              ✕
            </button>
          </div>
        }
        open={isModalVisible}
        onCancel={closeModal}
        centered
        width={480}
        maskClosable={false}
        closable={false}
        className="[&_.ant-modal-header]:!bg-white [&_.ant-modal-header]:!border-b-0"
        footer={
          <div className="flex justify-end items-center gap-3 pt-2">
            {isSubmitted ? (
              <Button
                key="close"
                onClick={closeModal}
                className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0] transition-all duration-200 text-sm font-medium"
              >
                Close
              </Button>
            ) : (
              <>
                <Button
                  key="cancel"
                  onClick={closeModal}
                  className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0]  transition-all duration-200 text-sm font-medium flex items-center justify-center"
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  key="submit"
                  type="primary"
                  loading={createSupportTicketLoading || isSubmitting}
                  disabled={
                    !feedbackDescription.trim() ||
                    !selectedSupportSubject ||
                    isSubmitting
                  }
                  onClick={submitFeedback}
                  className="p-3  bg-[#5C53C0] border-2 border-[#5C53C0] rounded-2xl text-sm font-medium min-w-[110px] flex items-center justify-center"
                >
                  {!isSubmitting && <Check className="w-4 h-4 mr-2" />}
                  {isSubmitting ? "Submitting..." : "Submit"}
                </Button>
              </>
            )}
          </div>
        }
      >
        {isSubmitted ? (
          <div className="py-10 text-center">
            <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-800 mb-1">
              Thank you!
            </h3>
            <p className="text-sm text-gray-600">
              Your feedback has been received. We appreciate your input.
            </p>
          </div>
        ) : (
          <div className="space-y-5   bg-[#F6F6FD] p-6 rounded-2xl">
            {/* Feedback Category */}
            <div className="space-y-2">
              <div className="custom-border-select">
                <Select
                  placeholder="Feedback Category"
                  value={selectedSupportSubject || undefined}
                  onChange={setSelectedSupportSubject}
                  size="large"
                  loading={getListSupportSubjectLoading}
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option) =>
                    typeof option?.children === 'string' && option.children.toLowerCase().includes(input.toLowerCase())
                  }
                  style={{
                    width: '100%',
                    borderRadius: '8px',
                  }}
                  className="gradient-border-select"
                >
                  {(listSupportSubject || []).map((subject) => (
                    <Option key={subject.id} value={subject.id}>
                      {subject.name}
                    </Option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <div className="custom-border-input-wrapper">
                <TextArea
                  rows={4}
                  maxLength={1000}
                  value={feedbackDescription}
                  onChange={(e) => setFeedbackDescription(e.target.value)}
                  placeholder="Please provide a detailed description of your feedback or request."
                  className="custom-border-input"
                  style={{
                    borderRadius: 8,
                    resize: 'none'
                  }}
                />
              </div>
              <div className="text-right text-xs text-gray-400">
                {feedbackDescription.length}/1000
              </div>
            </div>

            {/* Upload File */}
            <div>
              <Upload.Dragger
                multiple
                beforeUpload={validateFileUpload}
                onChange={handleFileChange}
                fileList={fileList}
                disabled={isSubmitting}
                maxCount={5}
                className="[&_.ant-upload-drag]:!border-2 [&_.ant-upload-drag]:!border-dashed [&_.ant-upload-drag]:!border-gray-300 [&_.ant-upload-drag]:!rounded-lg [&_.ant-upload-drag]:!bg-gray-50 hover:[&_.ant-upload-drag]:!border-blue-400 hover:[&_.ant-upload-drag]:!bg-blue-50 relative [&_.ant-upload-drag]:!h-[88px]"
              >
                <div className="absolute top-1 left-2 text-[10px] font-normal text-[#3C3B69]">
                  Upload File to Attach
                </div>
                <div className="py-6 pt-3 text-center">
                  <div className="text-[#717196] text-sm mb-1">
                    Drag & Drop File here or{" "}
                    <span className="text-blue-500 underline cursor-pointer">Browse</span>
                  </div>
                  <div className="text-xs text-gray-400">
                    (Max 5 Files, 10 mb each)
                  </div>
                </div>
              </Upload.Dragger>
            </div>
          </div>
        )}
        <style>{`
        /* Select Fields - Default state */
        .custom-border-select {
          background: linear-gradient(to bottom right, #DEE4EE, #DEE4EE) !important;
          padding: 2px !important;
          border-radius: 10px !important;
          border: none !important;
          transition: all 0.3s ease !important;
        }
        
        .custom-border-select .ant-select-selector {
          background: white !important;
          border: none !important;
          border-radius: 8px !important;
        }
        
        /* Select Fields - Focus/Active/Hover state */
        .custom-border-select.ant-select-focused,
        .custom-border-select:focus-within,
        .custom-border-select:hover {
          background: linear-gradient(to bottom right, #DC7CEF, #4495EB, #66CCE5) !important;
        }
        
        /* Input Fields - Default state */
        .custom-border-input-wrapper {
          background: linear-gradient(to bottom right, #DEE4EE, #DEE4EE) !important;
          padding: 2px !important;
          border-radius: 10px !important;
          transition: all 0.3s ease !important;
        }
        
        .custom-border-input {
          border: none !important;
          border-radius: 8px !important;
          transition: all 0.3s ease !important;
        }
        
        /* Input Fields - Focus/Hover state */
        .custom-border-input:focus {
          border: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        
        .custom-border-input-wrapper:focus-within,
        .custom-border-input-wrapper:hover {
          background: linear-gradient(to bottom right, #DC7CEF, #4495EB, #66CCE5) !important;
        }
      `}</style>
      </Modal>
  );
};

Feedback.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};

export default Feedback;