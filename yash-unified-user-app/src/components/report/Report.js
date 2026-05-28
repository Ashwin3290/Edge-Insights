import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import {
  Button,
  Modal,
  Select,
  Upload,
  Input,
  message,
  Tabs,
} from "antd";
import { CheckCircle, X, Check } from "lucide-react";
import {
  createSupportTicket,
  getListPlatformSubject,
  getListSupportSubject,
  getUserProfile,
} from "../../redux/features/chat/chatActions";
import { setAllSupportListToNull } from "../../redux/features/chat/chatSlice";
import { unwrapResult } from "@reduxjs/toolkit";
import { mimetypes, URL } from "../../utils/constants";
import { postService } from "../../Services";

const { TextArea } = Input;
const { Option } = Select;

// Flatten allowed mimetypes from the master mimetypes object
const allowedTypes = new Set(
  Object.values(mimetypes).flatMap((typesObj) => Object.keys(typesObj))
);

const Report = ({ isOpen = false, onClose = null }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Handle external isOpen prop
  useEffect(() => {
    if (isOpen) {
      showReportModal();
    }
  }, [isOpen]);

  // Report tab states
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [selectedIssueSubject, setSelectedIssueSubject] = useState("");
  const [attachmentFiles, setAttachmentFiles] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState("");

  // Raise request tab states  
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [selectedRequestSubject, setSelectedRequestSubject] = useState("");
  const [requestAttachmentFiles, setRequestAttachmentFiles] = useState([]);
  const [selectedPlatform, setSelectedPlatform] = useState("Platform");

  // Common states
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("report");

  const dispatch = useDispatch();
  const listSupportSubject = useSelector((state) => state.chat.listSupportSubject?.data) || [];
  const createSupportTicketLoading = useSelector((state) => state.chat.supportTicket?.loading) || false;
  const getListSupportSubjectLoading = useSelector((state) => state.chat.listSupportSubject?.loading) || false;
  const userProfile = useSelector((state) => state.chat.userProfile?.data);
  const getUserProfileLoading = useSelector((state) => state.chat.userProfile?.loading) || false;
  const listPlateformSubject = useSelector((state) => state.chat.listPlatformSubject?.data) || [];
  const listPlateformSubjectLoading = useSelector((state) => state.chat.listPlatformSubject?.loading) || false;

  // Initial fetch
  useEffect(() => {
    dispatch(getListPlatformSubject("platform"));
    dispatch(getListSupportSubject("issue"));
    dispatch(getUserProfile())
      .then(unwrapResult)
      .catch((err) => console.error("Failed to fetch profile:", err));
  }, [dispatch]);

  // Default agent
  useEffect(() => {
    if (userProfile?.default_agent_id) {
      setSelectedAgent(userProfile.default_agent_id);
    }
  }, [userProfile]);

  // Reset issue subject when agent changes (keeping original logic)
  useEffect(() => {
    if (selectedAgent) {
      setSelectedIssueSubject("");
    }
  }, [selectedAgent]);

  // Clear form data when switching tabs
  const clearCurrentTabData = (tabKey) => {
    if (tabKey === "report") {
      setIssueTitle("");
      setIssueDescription("");
      setSelectedIssueSubject("");
      setAttachmentFiles([]);
      setSelectedAgent("");
    } else if (tabKey === "raise") {
      setRequestTitle("");
      setRequestDescription("");
      setSelectedRequestSubject("");
      setRequestAttachmentFiles([]);
      setSelectedPlatform("Platform");
    }
  };

  const handleTabChange = (newTab) => {
    // Clear current tab data before switching
    clearCurrentTabData(newTab);
    setActiveTab(newTab);
    setIsSubmitted(false);
  };

  const showReportModal = () => {
    dispatch(getListSupportSubject("issue"));
    dispatch(getListPlatformSubject("platform"));
    setIsModalOpen(true);
    setIsSubmitted(false);

    // Clear all form data
    setIssueTitle("");
    setIssueDescription("");
    setSelectedIssueSubject("");
    setAttachmentFiles([]);
    setSelectedAgent("");
    setRequestTitle("");
    setRequestDescription("");
    setSelectedRequestSubject("");
    setRequestAttachmentFiles([]);
    setSelectedPlatform("Platform");

    setActiveTab("report");
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsSubmitted(false);
    setIssueTitle("");
    setIssueDescription("");
    setSelectedIssueSubject("");
    setAttachmentFiles([]);
    setSelectedAgent("");
    setActiveTab("report");
    dispatch(setAllSupportListToNull(null));
    if (onClose) onClose();
  };

  // File validation
  const validateFileUpload = (file) => { // NOSONAR - intentional: Ant Design Upload.beforeUpload requires LIST_IGNORE or false
    const isLt100M = file.size / 1024 / 1024 < 100;
    let errorMsg = "";
    if (!isLt100M) {
      errorMsg = "File must be smaller than 100MB!";
    } else if (!allowedTypes.has(file.type)) {
      errorMsg = "File type not allowed!";
    }
    if (errorMsg) {
      message.error(errorMsg);
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const validateRequestFileUpload = validateFileUpload;

  const handleAttachmentChange = ({ fileList }) => {
    const validFiles = fileList.filter((file) => {
      const isLt10M = file.size / 1024 / 1024 < 100;
      const isAllowed = allowedTypes.has(file.type);
      if (!isLt10M) message.error(`"${file.name}" is too large (max 100MB)!`);
      if (!isAllowed) message.error(`"${file.name}" type is not allowed!`);
      return isLt10M && isAllowed;
    });
    setAttachmentFiles(validFiles);
  };

  const handleRequestAttachmentChange = ({ fileList }) => {
    const validFiles = fileList.filter((file) => {
      const isLt10M = file.size / 1024 / 1024 < 10;
      const isAllowed = allowedTypes.has(file.type);
      if (!isLt10M) message.error(`"${file.name}" is too large (max 100MB)!`);
      if (!isAllowed) message.error(`"${file.name}" type is not allowed!`);
      return isLt10M && isAllowed;
    });
    setRequestAttachmentFiles(validFiles);
  };

  // -------- S3 Helpers ----------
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
      console.error("Failed to generate presigned URLs:", error);
      return [];
    }
  };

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
    if (!attachmentFiles.length) return [];
    const filesToUpload = attachmentFiles
      .filter((f) => f.originFileObj)
      .map((f) => f.originFileObj);

    if (!filesToUpload.length) return [];

    const presignedDocs = await generatePresignedUrlsForUpload(filesToUpload);

    const uploads = filesToUpload.map(async (file, idx) => {
      const presignedDoc = presignedDocs[idx];
      const fileUrl = await uploadFileToS3(file, presignedDoc);
      return {
        file_name: presignedDoc.name || file.name,
        file_type: presignedDoc.mimetype || file.type,
        file_url: fileUrl,
        file_size: formatFileSize(file.size),
      };
    });

    return await Promise.all(uploads);
  };

  const uploadRequestFilesOnSubmit = async () => {
    if (!requestAttachmentFiles.length) return [];
    const filesToUpload = requestAttachmentFiles
      .filter((f) => f.originFileObj)
      .map((f) => f.originFileObj);

    if (!filesToUpload.length) return [];

    const presignedDocs = await generatePresignedUrlsForUpload(filesToUpload);

    const uploads = filesToUpload.map(async (file, idx) => {
      const presignedDoc = presignedDocs[idx];
      const fileUrl = await uploadFileToS3(file, presignedDoc);
      return {
        file_name: presignedDoc.name || file.name,
        file_type: presignedDoc.mimetype || file.type,
        file_url: fileUrl,
        file_size: formatFileSize(file.size),
      };
    });

    return await Promise.all(uploads);
  };

  const handleSubmit = async () => {
    if (!issueTitle.trim()) return message.error("Please enter a title.");
    if (!issueDescription.trim()) return message.error("Please enter a description.");
    if (!selectedIssueSubject) return message.error("Please select an issue type.");

    const userId = localStorage.getItem("user_id");
    if (!userId) return message.error("User ID not found.");

    setIsSubmitting(true);
    try {
      const supportDocuments = await uploadFilesOnSubmit();
      const payload = {
        user_id: userId,
        title: issueTitle.trim(),
        subject_id: Number.parseInt(selectedIssueSubject),
        description: issueDescription.trim(),
        status: "open",
        priority: "high",
        type: "issue",
        agent: selectedAgent || null,
        support_documents: supportDocuments,
      };

      await dispatch(createSupportTicket(payload)).unwrap();
      message.success("Issue reported successfully!");
      setIsSubmitted(true);
    } catch (error) {
      message.error(error?.message || "Submission failed.");
      setIsSubmitted(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestSubmit = async () => {
    if (!requestTitle.trim()) return message.error("Please enter a title.");
    if (!requestDescription.trim()) return message.error("Please enter a description.");
    if (!selectedRequestSubject) return message.error("Please select a subject.");

    const userId = localStorage.getItem("user_id");
    if (!userId) return message.error("User ID not found.");

    setIsSubmitting(true);
    try {
      const supportDocuments = await uploadRequestFilesOnSubmit();
      const payload = {
        user_id: userId,
        title: requestTitle.trim(),
        subject_id: Number.parseInt(selectedRequestSubject),
        description: requestDescription.trim(),
        status: "open",
        priority: "medium",
        type: "request",
        agent: "Platform",
        support_documents: supportDocuments,
      };

      await dispatch(createSupportTicket(payload)).unwrap();
      message.success("Request submitted successfully!");
      setIsSubmitted(true);
    } catch (error) {
      message.error(error?.message || "Submission failed.");
      setIsSubmitted(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
        title={
          <div className="flex items-center justify-between w-full mb-2.5">
            <span className="text-lg font-semibold text-[#3E3696]">Support</span>
            <button
              type="button"
              onClick={closeModal}
              className="text-[#6F6D8A] font-semibold text-lg cursor-pointer rounded-lg transition-colors duration-200 bg-transparent border-none"
            >
              ✕
            </button>
          </div>
        }
        open={isModalOpen}
        onCancel={closeModal}
        width={480}
        centered
        closable={false}
        footer={
          isSubmitted
            ? [
              <Button
                key="close"
                onClick={closeModal}
                className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0] transition-all duration-200 text-sm font-medium"
              >
                Close
              </Button>
            ]
            : [
              <div key="footer-buttons" className="flex justify-end items-center gap-3 pt-2">
                <Button
                  key="cancel"
                  onClick={closeModal}
                  className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0]  transition-all duration-200 text-sm font-medium"
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  key="submit"
                  type="primary"
                  loading={createSupportTicketLoading || isSubmitting}
                  disabled={
                    activeTab === "report"
                      ? (!issueTitle.trim() || !issueDescription.trim() || !selectedIssueSubject || isSubmitting)
                      : (!requestTitle.trim() || !requestDescription.trim() || !selectedRequestSubject || isSubmitting)
                  }
                  onClick={activeTab === "report" ? handleSubmit : handleRequestSubmit}
                  className="p-3 bg-[#5C53C0] border-2 border-[#5C53C0] rounded-2xl text-sm font-medium min-w-[110px] flex items-center justify-center"
                >
                  {!isSubmitting && <Check className="w-4 h-4 mr-2" />}
                  {isSubmitting ? "Submitting..." : "Submit"}
                </Button>
              </div>
            ]
        }
      >
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          className="mb-0 flex flex-col [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-4 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#26215B] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#5C53C0] [&_.ant-tabs-tab-btn]:!pb-2"
          items={[
            {
              key: 'report',
              label: 'Report an Issue',
              children: isSubmitted ? (
                <div className="py-10 text-center">
                  <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">
                    Issue Submitted
                  </h3>
                  <p className="text-sm text-gray-600">
                    Thank you. Our support team will review your report shortly.
                  </p>
                </div>
              ) : (
                <div className='[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent' style={{ backgroundColor: '#F6F6FD', borderRadius: '16px', padding: '16px', maxHeight: '55vh', overflowY: 'auto', overflowX: 'hidden' }}>
                  <div className="space-y-5 ">
                    {/* Agent Field */}
                    <div className="space-y-2">
                      <div className="relative">
                        <div className="custom-border-select">
                          <Select
                            placeholder="Agent"
                            value={selectedAgent || undefined}
                            onChange={setSelectedAgent}
                            size="large"
                            loading={getUserProfileLoading}
                            showSearch
                            optionFilterProp="children"
                            filterOption={(input, option) =>
                              typeof option?.children === 'string' && option.children.toLowerCase().includes(input.toLowerCase())
                            }
                            style={{
                              width: '100%',
                            }}
                            className="gradient-border-select"
                          >
                            {userProfile?.agents?.length ? (
                              <>
                                {userProfile.agents
                                  .slice()
                                  .sort((a, b) =>
                                    (a?.agent_name || "")
                                      .toLowerCase()
                                      .localeCompare((b?.agent_name || "").toLowerCase())
                                  )
                                  .map((agent) => (
                                    <Option key={agent.agent_id} value={agent.agent_name}>
                                      {agent.agent_name}
                                    </Option>
                                  ))}
                              </>
                            ) : (
                              <Option disabled>No agents</Option>
                            )}
                          </Select>
                        </div>
                      </div>
                    </div>

                    {/* Issue Type Field */}
                    <div className="space-y-2">
                      <div className="custom-border-select">
                        <Select
                          placeholder="Issue Type"
                          value={selectedIssueSubject || undefined}
                          onChange={setSelectedIssueSubject}
                          size="large"
                          loading={getListSupportSubjectLoading || listPlateformSubjectLoading}
                          showSearch
                          optionFilterProp="children"
                          filterOption={(input, option) =>
                            typeof option?.children === 'string' && option.children.toLowerCase().includes(input.toLowerCase())
                          }
                          style={{
                            width: '100%',
                            borderRadius: 8
                          }}
                          className="gradient-border-select"
                        >
                          {selectedAgent === "Platform"
                            ? null
                            : (listSupportSubject || [])
                              .slice()
                              .sort((a, b) =>
                                (a?.name || "")
                                  .toLowerCase()
                                  .localeCompare((b?.name || "").toLowerCase())
                              )
                              .map((subject) => (
                                <Option key={subject.id} value={subject.id}>
                                  {subject?.name || "Invalid"}
                                </Option>
                              ))
                          }
                        </Select>
                      </div>
                    </div>

                    {/* Title Field */}
                    <div className="space-y-2">
                      <div className="custom-border-input-wrapper">
                        <Input
                          size="large"
                          placeholder="Title"
                          value={issueTitle}
                          onChange={(e) => setIssueTitle(e.target.value)}
                          maxLength={150}
                          style={{
                            borderRadius: 8
                          }}
                          className="custom-border-input"
                        />
                      </div>
                    </div>

                    {/* Description Field */}
                    <div className="space-y-2">
                      <div className="custom-border-input-wrapper">
                        <TextArea
                          rows={4}
                          maxLength={1000}
                          value={issueDescription}
                          onChange={(e) => setIssueDescription(e.target.value)}
                          placeholder="Please provide a detailed description of your issue."
                          style={{
                            borderRadius: 8,
                            resize: 'none'
                          }}
                          className="custom-border-input"
                        />
                      </div>
                      <div className="text-right text-xs text-gray-400">
                        {issueDescription.length}/1000
                      </div>
                    </div>
                    {/* Upload File */}
                    <div>
                      <Upload.Dragger
                        multiple
                        beforeUpload={validateFileUpload}
                        onChange={handleAttachmentChange}
                        fileList={attachmentFiles}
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
                            (Max 5 Files, 100 mb each)
                          </div>
                        </div>
                      </Upload.Dragger>
                    </div>
                  </div>
                </div>
              )
            },
            {
              key: 'raise',
              label: 'Raise Request',
              children: isSubmitted ? (
                <div className="py-10 text-center">
                  <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">
                    Request Submitted
                  </h3>
                  <p className="text-sm text-gray-600">
                    Thank you. Our team will review your request shortly.
                  </p>
                </div>
              ) : (
                <div className='[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent' style={{ backgroundColor: '#F6F6FD', borderRadius: '16px', padding: '16px', maxHeight: '55vh', overflowY: 'auto', overflowX: 'hidden' }}>
                  <div className="space-y-5 ">
                    {/* Platform Selection */}
                    <div className="space-y-2">
                      <div className="relative">
                        <div className="custom-border-select">
                          <Select
                            placeholder="Platform"
                            value={selectedPlatform}
                            onChange={setSelectedPlatform}
                            size="large"
                            style={{
                              width: '100%',
                            }}
                            className="gradient-border-select"
                          >
                            <Option key="platform" value="Platform">
                              Platform
                            </Option>
                            <Option key="others" value="Others">
                              Others
                            </Option>
                          </Select>
                        </div>
                      </div>
                    </div>

                    {/* Platform Subject Field */}
                    <div className="space-y-2">
                      <div className="custom-border-select">
                        <Select
                          placeholder="Request Type"
                          value={selectedRequestSubject || undefined}
                          onChange={setSelectedRequestSubject}
                          size="large"
                          loading={listPlateformSubjectLoading}
                          showSearch
                          optionFilterProp="children"
                          filterOption={(input, option) =>
                            typeof option?.children === 'string' && option.children.toLowerCase().includes(input.toLowerCase())
                          }
                          style={{
                            width: '100%',
                            borderRadius: 8
                          }}
                          className="gradient-border-select"
                        >
                          {(listPlateformSubject || [])
                            .slice()
                            .sort((a, b) =>
                              (a?.description || "")
                                .toLowerCase()
                                .localeCompare((b?.description || "").toLowerCase())
                            )
                            .map((issue) => (
                              <Option key={issue.id} value={issue.id}>
                                {issue?.description || "Invalid"}
                              </Option>
                            ))
                          }
                        </Select>
                      </div>
                    </div>

                    {/* Title Field */}
                    <div className="space-y-2">
                      <div className="custom-border-select">
                        <Input
                          size="large"
                          placeholder="Title"
                          value={requestTitle}
                          onChange={(e) => setRequestTitle(e.target.value)}
                          maxLength={150}
                          style={{
                            borderRadius: 8
                          }}
                        />
                      </div>
                    </div>

                    {/* Description Field */}
                    <div className="space-y-2">
                      <div className="custom-border-select">
                        <TextArea
                          rows={4}
                          maxLength={1000}
                          value={requestDescription}
                          onChange={(e) => setRequestDescription(e.target.value)}
                          placeholder="Please provide a detailed description of your request."
                          style={{
                            borderRadius: 8,
                            resize: 'none'
                          }}
                        />
                      </div>
                      <div className="text-right text-xs text-gray-400">
                        {requestDescription.length}/1000
                      </div>
                    </div>

                    {/* Upload File */}
                    <div>
                      <Upload.Dragger
                        multiple
                        beforeUpload={validateRequestFileUpload}
                        onChange={handleRequestAttachmentChange}
                        fileList={requestAttachmentFiles}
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
                            (Max 5 Files, 100 mb each)
                          </div>
                        </div>
                      </Upload.Dragger>
                    </div>
                  </div>
                </div>
              )
            }
          ]}
        />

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
        
/* Scrollbar Track (the background) */

.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  background-color: #DEE4EE !important; 
}

/* Scrollbar Thumb (the moving part) */
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #DEE4EE !important; 
  border-radius: 10px;
}

/* Scrollbar Thumb on Hover */
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background-color: #DEE4EE !important; 
}

/* Ensure the scrollbar track is transparent or matches the background */
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
      `}</style>
      </Modal>
  );
};

Report.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};

export default Report;