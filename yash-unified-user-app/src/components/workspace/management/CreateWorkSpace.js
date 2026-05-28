import React, { useState, useMemo, useEffect } from "react";
import PropTypes from "prop-types";
import {
  Modal,
  Input,
  Button,
  Tag,
  Upload,
  Select,
  message,
  DatePicker,
  Spin,
} from "antd";
import TextArea from "antd/es/input/TextArea";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { useDispatch, useSelector } from "react-redux";
import { URL, MAX_AGENTS_ALLOWED } from "../../../utils/constants";
import {
  createWorkspace,
  fetchDbUsers,
  fetchListOfWorkspaces,
  fetchUsersOfTeams,
  fetchPlanEndDate
} from "../../../redux/features/workspace/workspaceActions";
import { postService } from "../../../Services";

dayjs.extend(utc);

// Calculate SHA-256 hash of file content
const calculateFileHash = async (file) => {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};


const MemberTagRender = ({ label }) => (
  <span className="ant-select-selection-item">{label}</span>
);
MemberTagRender.propTypes = {
  label: PropTypes.node,
};

const removeDuplicateFile = (uid, setRawFileList) => {
  setRawFileList(prev => prev.filter(f => f.uid !== uid));
};

const makeRemoveFileHandler = (uid, setRawFileList, setDocuments) => () => {
  setRawFileList((prev) => prev.filter((f) => f.uid !== uid));
  setDocuments((prev) => prev.filter((d) => d.uid !== uid));
};

const makeFileCheckboxHandler = (uid, setSelectedFileUids) => (e) => {
  if (e.target.checked) {
    setSelectedFileUids(prev => [...prev, uid]);
  } else {
    setSelectedFileUids(prev => prev.filter(f => f !== uid));
  }
};

const CreateWorkSpace = ({ isModalOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState("basic");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    agent_ids: [],
    expires_at: dayjs().add(30, 'day') // Default to 30 days from today
  });

  const [documents, setDocuments] = useState([]);
  const [rawFileList, setRawFileList] = useState([]);
  const [uploadProgress, setUploadProgress] = useState({});
  const [isUploading, setIsUploading] = useState(false);
  const [shakeDatePicker, setShakeDatePicker] = useState(false);
  const [fileHashes, setFileHashes] = useState({}); // Store file content hashes
  const [selectedFileUids, setSelectedFileUids] = useState([]); // For multi-select document deletion

  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [membersPermissions, setMembersPermissions] = useState({});


  const [errors, setErrors] = useState({});
  const [memberSearch, setMemberSearch] = useState("");

  const { currentActiveTeams } = useSelector(
    (state) => state.chat
  );
  const allAgentCards = useSelector((state) => state.chat.allAgentCards?.data) || [];

  // Power users still for members
  const powerUsers = useSelector((state) => state.workspace.powerUsers?.data) || [];
  const powerUsersLoading = useSelector((state) => state.workspace.powerUsers?.loading) || false;
  const powerUsersError = useSelector((state) => state.workspace.powerUsers?.error);
  const createWorkspaceLoading = useSelector((state) => state.workspace.createWorkspace?.loading) || false;
  const planEndDate = useSelector((state) => state.workspace.planEndDate?.data) || null;
  const isExternal = localStorage.getItem("organization_type")?.toLowerCase() === "external";

  const allUserOfTeamsLoading = useSelector((state) => state.workspace.allUserOfTeams?.loading) || false;

  // Get all workspaces to check for active ones
  const allListOfWorkspace = useSelector((state) => state.workspace.allListOfWorkspace?.data) || [];
  const allListOfWorkspaceLoading = useSelector((state) => state.workspace.allListOfWorkspace?.loading) || false;

  // Check if there's an active (non-expired) workspace
  const hasActiveWorkspace = useMemo(() => {
    return allListOfWorkspace.some(workspace => !workspace.is_expired);
  }, [allListOfWorkspace]);

  const dispatch = useDispatch();

  // Fetch workspace list when modal opens to check for active workspaces
  useEffect(() => {
    if (isModalOpen && currentActiveTeams?.team_id) {
      dispatch(fetchListOfWorkspaces({
        teamId: currentActiveTeams.team_id,
        userId: localStorage.getItem('user_id')
      }));
    }
  }, [isModalOpen, currentActiveTeams?.team_id, dispatch]);

  useEffect(() => {
    dispatch(fetchDbUsers());
    dispatch(fetchUsersOfTeams(currentActiveTeams?.team_id));
    if (localStorage.getItem("organization_type")?.toLowerCase() === "external") {
      dispatch(fetchPlanEndDate(localStorage.getItem("organization_id")));
    }
  }, [dispatch]);

  // Members options (still from powerUsers)
  const userOptions = useMemo(
    () =>
      powerUsers.map((u) => {
        const fullName = `${u.first_name} ${u.last_name}`.trim();
        const searchText = `${fullName} ${u.email || ""} ${u.id}`.toLowerCase();
        return {
          label: `${fullName} (${u.email || 'No email'})`,
          value: u.id,
          searchText
        };
      }),
    [powerUsers]
  );

  const filteredMemberOptions = useMemo(() => {
    if (!memberSearch) return userOptions;
    const lower = memberSearch.toLowerCase();
    return userOptions.filter((o) => o.searchText.includes(lower));
  }, [memberSearch, userOptions]);

  const generatePresignedUrlsForUpload = async (files) => {
    const documentsToSend = files.map((file) => ({
      name: file.name,
      mimetype: file.type,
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

  const uploadToS3 = async (file, presignedData) => {
    const formDataUpload = new FormData();
    Object.keys(presignedData.fields).forEach((key) => {
      formDataUpload.append(key, presignedData.fields[key]);
    });
    formDataUpload.append("file", file);

    const response = await fetch(presignedData.url, {
      method: "POST",
      body: formDataUpload
    });

    if (!response.ok) {
      throw new Error(`S3 upload failed: ${response.status}`);
    }

    return {
      uid: file.uid,
      s3_key: presignedData.key,
      file_name: file.name,
      file_type: file.type,
      file_url: presignedData.key,
      file_size: file.size
    };
  };

  const resetState = () => {
    setFormData({ name: "", description: "" });
    setDocuments([]);
    setRawFileList([]);
    setSelectedMemberIds([]);
    setMembersPermissions({});

    setErrors({});
    setActiveTab("basic");
    setUploadProgress({});
    setIsUploading(false);
    setMemberSearch("");
    setFileHashes({});
    setSelectedFileUids([]);
  };

  const handleCancel = () => {
    onClose();
    resetState();
  };

  const handleChangeBasic = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  // Agent options for dropdown (only assigned agents with workspace/hybrid scope)
  const agentOptions = useMemo(() =>
    allAgentCards
      .filter(agent => agent.is_assigned === true && ['workspace', 'hybrid'].includes(agent.agentScope))
      .map(agent => ({
        label: agent.agent_name,
        value: agent.agent_id
      })), [allAgentCards]
  );

  const customUploadRequest = async ({ file, onSuccess, onError }) => {
    try {
      setIsUploading(true);
      setUploadProgress((prev) => ({ ...prev, [file.uid]: 0 }));

      // Calculate file hash
      const fileHash = await calculateFileHash(file);

      // Check if this content hash already exists in the current batch
      const existingHashEntry = Object.entries(fileHashes).find(
        ([uid, hash]) => hash === fileHash && uid !== file.uid
      );

      if (existingHashEntry) {
        message.error('Duplicate file detected and removed');
        // Remove the file from the list with a small delay to ensure UI updates
        setTimeout(() => removeDuplicateFile(file.uid, setRawFileList), 100);
        setIsUploading(false);
        setUploadProgress((prev) => {
          const updated = { ...prev };
          delete updated[file.uid];
          return updated;
        });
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
      setUploadProgress((prev) => ({ ...prev, [file.uid]: 30 }));
      const uploadedDoc = await uploadToS3(file, presignedData);

      // Include file hash in the uploaded document
      const docWithHash = {
        ...uploadedDoc,
        file_hash: fileHash
      };

      setUploadProgress((prev) => ({ ...prev, [file.uid]: 100 }));
      setDocuments((prev) => [...prev, docWithHash]);
      onSuccess?.("ok", file);
      message.success(`${file.name} uploaded successfully`);
    } catch (error) {
      console.error("Upload error:", error);
      message.error(`Failed to upload ${file.name}: ${error.message}`);
      // Remove hash on error
      setFileHashes(prev => {
        const newHashes = { ...prev };
        delete newHashes[file.uid];
        return newHashes;
      });
      onError?.(error);
    } finally {
      setIsUploading(false);
      setUploadProgress((prev) => {
        const updated = { ...prev };
        delete updated[file.uid];
        return updated;
      });
    }
  };

  const handleUploadChange = ({ fileList }) => {
    setRawFileList(fileList);
    const currentFileUids = new Set(fileList.map((f) => f.uid));
    setDocuments((prev) =>
      prev.filter((doc) => currentFileUids.has(doc.uid))
    );
    // Clean up hashes for removed files
    setFileHashes(prev => {
      const newHashes = { ...prev };
      Object.keys(newHashes)
        .filter(uid => !currentFileUids.has(uid))
        .forEach(uid => { delete newHashes[uid]; });
      return newHashes;
    });
  };

  const beforeUpload = (file) => {
    // Allowed file types
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/csv'
    ];

    // Check file type first
    if (!allowedTypes.includes(file.type)) {
      message.error(`${file.name} - File type not supported. Only PDF, DOC, DOCX, TXT, and CSV files are allowed.`);
      return Upload.LIST_IGNORE;
    }

    // Check file size
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      message.error(`${file.name} exceeds maximum size of 50MB`);
      return Upload.LIST_IGNORE;
    }

    return true;
  };

  const handleMembersSelect = (ids) => {
    setSelectedMemberIds(ids);
    setMembersPermissions((prev) => {
      const updated = { ...prev };
      ids.forEach((id) => {
        if (!updated[id]) {
          updated[id] = {
            create_doc: false,
            update_doc: false,
            delete_doc: false,
            read_doc: false
          };
        }
      });
      Object.keys(updated).forEach((idKey) => {
        if (!ids.includes(idKey)) {
          delete updated[idKey];
        }
      });
      return updated;
    });
    // Remove error clearing logic
  };


  // validate function
  const tabs = ['basic', 'documents', 'members']; // 'admins' tab temporarily removed

  const getTabIndex = (tab) => {
    return tabs.indexOf(tab);
  };

  const handleNext = () => {
    const currentIndex = getTabIndex(activeTab);
    if (currentIndex < tabs.length - 1) {
      setActiveTab(tabs[currentIndex + 1]);
    } else {
      // If on last tab, submit
      handleSubmit();
    }
  };

  const handlePrevious = () => {
    const currentIndex = getTabIndex(activeTab);
    if (currentIndex > 0) {
      setActiveTab(tabs[currentIndex - 1]);
    }
  };

  const isLastTab = () => {
    return activeTab === tabs.at(-1);
  };


  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) {
      newErrors.name = "Workspace name is required";
    }
    if (!formData.expires_at) {
      newErrors.expires_at = "Expiration date is required";
    }
    if (formData.agent_ids.length === 0) {
      newErrors.agent_ids = "At least one agent must be assigned";
    }
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      setActiveTab("basic"); // Switch to basic tab if any basic field is missing
    }
    return Object.keys(newErrors).length === 0;
  };

  const buildPayload = () => {
    return {
      agent_ids: formData.agent_ids,
      team_id: currentActiveTeams?.team_id,
      name: formData.name,
      description: formData.description,
      documents: documents.map(({ uid: _uid, ...doc }) => doc),
      expires_at: formData.expires_at ? dayjs(formData.expires_at).utc().format() : null,
      members: selectedMemberIds.map((id) => ({
        user_id: id,
        ...membersPermissions[id]
      })),
    };
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    if (isUploading) {
      message.warning("Please wait for uploads to complete");
      return;
    }
    const payload = buildPayload();
    const response = await Promise.resolve(dispatch(createWorkspace(payload)));
    if (response.payload.data.success) {
      message.success(response.payload.message || "Workspace created successfully.");
      if (localStorage.getItem("organization_type")?.toLowerCase() === "external") {
        dispatch(fetchPlanEndDate(localStorage.getItem("organization_id")));
      }
      dispatch(
        fetchListOfWorkspaces({
          teamId: currentActiveTeams.team_id,
          userId: localStorage.getItem("user_id")
        })
      );
    } else {
      message.error(response.payload.data.message || "Failed to create workspace.");
    }
    handleCancel();
  };

  const basicTab = (
    <div className="space-y-5">
      {/* Choose Agents */}
      <div className="rounded-[11px] p-[2px] bg-gradient-to-br from-[#DC7CEF] via-[#4495EB] to-[#66CCE5]">
        <div className="bg-white rounded-[9px] px-3 py-1">
          <div className="text-[10px] font-medium text-gray-600 mb-0 ">

            Assign Agents <span className="text-red-500">*</span> <span className="text-[10px] text-gray-400 font-normal">(Max {MAX_AGENTS_ALLOWED})</span>
          </div>
          <Select
            mode="multiple"
            showSearch
            placeholder="Choose agents"
            options={agentOptions}
            value={formData.agent_ids}
            maxTagCount={MAX_AGENTS_ALLOWED}
            onChange={(val) => {
              // Allow removing agents even if total > MAX_AGENTS_ALLOWED
              // Only block if adding new agents beyond the limit
              if (val.length > MAX_AGENTS_ALLOWED && val.length > formData.agent_ids.length) {
                message.warning(`You can only select up to ${MAX_AGENTS_ALLOWED} agents.`);
                return;
              }
              handleChangeBasic("agent_ids", val);
              if (errors.agent_ids) {
                setErrors((prev) => ({ ...prev, agent_ids: "" }));
              }
            }}
            variant="borderless"
            className="pl-0 w-full"
            filterOption={(input, option) =>
              option?.label?.toLowerCase().includes(input.toLowerCase())
            }
          />
          {errors.agent_ids && (
            <div className="text-red-500 text-xs mt-1">
              {errors.agent_ids}
            </div>
          )}
        </div>
      </div>

      {/* Workspace Name */}
      <div>
        <div className="bg-white rounded-xl border border-[#DEE4EE] px-3 py-2">
          <div className="flex justify-between items-center mb-1">
            <div className="text-[10px] font-medium text-gray-600">
              Workspace Name <span className="text-red-500">*</span>
            </div>
            <div className="text-[10px] text-gray-400">
              {formData.name.length}/60
            </div>
          </div>
          <Input
            placeholder="Workspace Name"
            size="medium"
            maxLength={60}
            value={formData.name}
            onChange={(e) => handleChangeBasic("name", e.target.value)}
            status={errors.name ? "error" : ""}
            variant="borderless"
            className="!p-0"
          />
        </div>

        {errors.name && (
          <div className="text-red-500 text-xs mt-1">
            {errors.name}
          </div>
        )}
      </div>

      {/* Expiration Date & Time */}
      <div className="bg-white rounded-xl border border-[#DEE4EE] px-3 py-2">
        <div className="text-[10px] font-medium text-gray-600 mb-2">
          Expiration Date & Time <span className="text-red-500">*</span>
        </div>
        {isExternal && planEndDate && (
          <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5 mb-2">
            <svg className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <span className="text-[10px] text-blue-700">
              Expiration date cannot exceed your plan end date: <strong>{dayjs(planEndDate).format('MMM D, YYYY')}</strong>
            </span>
          </div>
        )}
        <div className={shakeDatePicker ? 'animate-shake' : ''} onAnimationEnd={() => setShakeDatePicker(false)}>
        <DatePicker
          showTime
          format="YYYY-MM-DD HH:mm"
          placeholder="Select expiration date and time"
          value={formData.expires_at ? dayjs(formData.expires_at) : null}
          onChange={(date) => {
            if (isExternal && planEndDate && date?.isAfter(dayjs(planEndDate))) {
              setErrors((prev) => ({ ...prev, expires_at: `Date cannot exceed plan end date (${dayjs(planEndDate).format('MMM D, YYYY')})` }));
              handleChangeBasic("expires_at", null);
              setShakeDatePicker(true);
              return;
            }
            handleChangeBasic("expires_at", date);
            if (errors.expires_at) {
              setErrors((prev) => ({ ...prev, expires_at: "" }));
            }
          }}
          disabledDate={(current) => {
            const today = dayjs().startOf('day');
            const maxDate = isExternal && planEndDate
              ? dayjs(planEndDate).endOf('day')
              : dayjs().add(180, 'day').endOf('day');
            return current && (current < today || current > maxDate);
          }}
          variant="borderless"
          className="!p-0 w-full"
          style={{ width: '100%' }}
        />
        {/* Quick Expiry Presets */}
        <div className="flex gap-2 mt-2 flex-wrap">
          {[
            { label: '30 Days', value: 30, unit: 'day' },
            { label: '2 Months', value: 2, unit: 'month' },
            { label: '3 Months', value: 3, unit: 'month' },
            { label: '6 Months', value: 6, unit: 'month' },
          ].map(({ label, value, unit }) => {
            const presetDate = dayjs().add(value, unit);
            const isSelected = formData.expires_at && dayjs(formData.expires_at).isSame(presetDate, 'day');
            const isDisabled = isExternal && planEndDate && presetDate.isAfter(dayjs(planEndDate));
            return (
              <button
                key={label}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  handleChangeBasic("expires_at", presetDate);
                  if (errors.expires_at) {
                    setErrors((prev) => ({ ...prev, expires_at: "" }));
                  }
                }}
                className={`px-3 py-1 text-xs rounded-full border transition-colors ${(() => {
                  if (isDisabled) return 'bg-gray-100 text-gray-300 border-gray-100 cursor-not-allowed';
                  if (isSelected) return 'bg-[#5C53C0] text-white border-[#5C53C0]';
                  return 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-[#EAE8FF] hover:border-[#5C53C0]';
                })()}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        </div>
        {errors.expires_at && (
          <div className="text-red-500 text-xs mt-1">
            {errors.expires_at}
          </div>
        )}
      </div>

      {/* Description */}
      <div className="bg-white rounded-xl border border-[#DEE4EE] px-3 py-1">
        <div className="text-[10px] font-medium text-gray-600 mb-2">
          Description
        </div>
        <TextArea
          rows={2}
          value={formData.description}
          onChange={(e) => handleChangeBasic("description", e.target.value)}
          placeholder="Description — Explain what this workspace is about"
          variant="borderless"
          className="!p-0 resize-none"
        />
      </div>
    </div>

  );

  const documentsTab = (
    <div className="space-y-4">
      <div className="rounded-[11px] p-[2px] border-2 border-dashed border-gray-300 bg-white">
        <div className="bg-white rounded-[9px] p-2">
          <div className="text-[10px] font-normal text-[#3C3B69]">Upload File to Attach</div>
          <Upload.Dragger
            multiple
            fileList={rawFileList}
            beforeUpload={beforeUpload}
            onChange={handleUploadChange}
            customRequest={customUploadRequest}
            accept=".pdf,.doc,.docx,.txt,.csv"
            disabled={isUploading}
            maxCount={5}
            showUploadList={false} // Hide upload list completely
            className="
              [&_.ant-upload-drag]:!border-0
              [&_.ant-upload-drag]:!bg-white
              [&_.ant-upload-drag]:!h-[50px]
              [&_.ant-upload-drag]:!p-0
              [&_.ant-upload-drag]:!m-0
              hover:[&_.ant-upload-drag]:!bg-gray-50
            "
          >
            <div className=" text-center">
              <div className="text-[#717196] text-sm mb-1">
                Drag & Drop File here or <span className="text-blue-500 underline cursor-pointer">Browse</span>
              </div>
              <div className="text-xs text-gray-400">(Max 5 Files, 10 mb each)</div>
            </div>
          </Upload.Dragger>
        </div>
      </div>

      {(documents.length > 0 || Object.keys(uploadProgress).length > 0) && (
        <div className="mt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-normal text-[#3E3696]">
              Selected Files <span className="text-gray-500 font-normal">{documents.length} of 5 Files Uploaded...</span>
            </div>
            {selectedFileUids.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRawFileList((prev) => prev.filter((f) => !selectedFileUids.includes(f.uid)));
                  setDocuments((prev) => prev.filter((d) => !selectedFileUids.includes(d.uid)));
                  setFileHashes((prev) => {
                    const newHashes = { ...prev };
                    selectedFileUids.forEach(uid => delete newHashes[uid]);
                    return newHashes;
                  });
                  setSelectedFileUids([]);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs text-red-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                Delete Selected ({selectedFileUids.length})
              </button>
            )}
          </div>
          <div className="space-y-3 flex flex-col items-end">
            {rawFileList.map((fileItem) => {
              const uploadedDoc = documents.find(d => d.uid === fileItem.uid);
              const progress = uploadProgress[fileItem.uid];
              const isUploading = progress !== undefined && progress < 100;
              const isComplete = uploadedDoc && progress === undefined;
              const completeProgress = isComplete ? 100 : 0;
              const currentProgress = isUploading ? progress : completeProgress;
              const isSelected = selectedFileUids.includes(fileItem.uid);

              return (
                <div key={fileItem.uid} className={`w-10/12 rounded-lg p-2 flex items-center gap-3 ${isSelected ? 'bg-red-50 border border-red-200' : 'bg-[#EAE8FF]'}`}>
                  {/* Checkbox for selection */}
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={makeFileCheckboxHandler(fileItem.uid, setSelectedFileUids)}
                    className="w-4 h-4 rounded border-gray-300 text-[#5C53C0] focus:ring-[#5C53C0] cursor-pointer flex-shrink-0"
                  />
                  {/* File icon */}
                  <div className=" rounded bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <svg width="16" height="16" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2 20C1.45 20 0.979167 19.8042 0.5875 19.4125C0.195833 19.0208 0 18.55 0 18V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H9.175C9.44167 0 9.69583 0.05 9.9375 0.15C10.1792 0.25 10.3917 0.391667 10.575 0.575L15.425 5.425C15.6083 5.60833 15.75 5.82083 15.85 6.0625C15.95 6.30417 16 6.55833 16 6.825V18C16 18.55 15.8042 19.0208 15.4125 19.4125C15.0208 19.8042 14.55 20 14 20H2ZM9 6V2H2V18H14V7H10C9.71667 7 9.47917 6.90417 9.2875 6.7125C9.09583 6.52083 9 6.28333 9 6Z" fill="#5C53C0" />
                    </svg>

                  </div>

                  {/* File details and progress */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700 truncate flex-1">
                        {fileItem.name}
                      </span>
                      <div className="flex items-center gap-2 ml-3">
                        {isComplete && (
                          <span className="text-green-500 text-sm"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8.6 11.8L6.45 9.65C6.26667 9.46667 6.03333 9.375 5.75 9.375C5.46667 9.375 5.23333 9.46667 5.05 9.65C4.86667 9.83333 4.775 10.0667 4.775 10.35C4.775 10.6333 4.86667 10.8667 5.05 11.05L7.9 13.9C8.1 14.1 8.33333 14.2 8.6 14.2C8.86667 14.2 9.1 14.1 9.3 13.9L14.95 8.25C15.1333 8.06667 15.225 7.83333 15.225 7.55C15.225 7.26667 15.1333 7.03333 14.95 6.85C14.7667 6.66667 14.5333 6.575 14.25 6.575C13.9667 6.575 13.7333 6.66667 13.55 6.85L8.6 11.8ZM10 20C8.61667 20 7.31667 19.7375 6.1 19.2125C4.88333 18.6875 3.825 17.975 2.925 17.075C2.025 16.175 1.3125 15.1167 0.7875 13.9C0.2625 12.6833 0 11.3833 0 10C0 8.61667 0.2625 7.31667 0.7875 6.1C1.3125 4.88333 2.025 3.825 2.925 2.925C3.825 2.025 4.88333 1.3125 6.1 0.7875C7.31667 0.2625 8.61667 0 10 0C11.3833 0 12.6833 0.2625 13.9 0.7875C15.1167 1.3125 16.175 2.025 17.075 2.925C17.975 3.825 18.6875 4.88333 19.2125 6.1C19.7375 7.31667 20 8.61667 20 10C20 11.3833 19.7375 12.6833 19.2125 13.9C18.6875 15.1167 17.975 16.175 17.075 17.075C16.175 17.975 15.1167 18.6875 13.9 19.2125C12.6833 19.7375 11.3833 20 10 20Z" fill="#129860" />
                          </svg>
                          </span>
                        )}
                        <span className="text-xs text-gray-600 font-medium">
                          {currentProgress}%
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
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
                  </div>

                  {/* Remove button */}
                  <button
                    onClick={makeRemoveFileHandler(fileItem.uid, setRawFileList, setDocuments)}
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
  );

  const membersTab = (
    <div className="space-y-4">
      {/* Add Users Section */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          {powerUsersLoading && (
            <span className="text-xs text-blue-600">Loading users...</span>
          )}
        </div>

        {powerUsersError && (
          <div className="text-xs text-red-500 mb-1">
            Failed to load users: {powerUsersError}
          </div>
        )}

        {!powerUsersLoading && !powerUsersError && powerUsers.length === 0 && (
          <div className="text-xs text-gray-500 mb-1">
            No users available to select.
          </div>
        )}

        <div className="bg-white rounded-lg border border-[#DEE4EE] p-2">
          <div className="text-[10px] font-medium text-gray-600 ">Add Users</div>
          <Select
            mode="multiple"
            size="medium"
            placeholder="Select"
            value={selectedMemberIds}
            onChange={handleMembersSelect}
            options={filteredMemberOptions}
            variant="borderless"
            style={{ width: "100%" }}
            loading={powerUsersLoading}
            disabled={powerUsersLoading || !!powerUsersError}
            showSearch
            onSearch={(v) => setMemberSearch(v)}
            filterOption={(input, option) =>
              option?.searchText?.includes(input.toLowerCase())
            }
            tagRender={MemberTagRender}
          />
        </div>
      </div>

      {/* Users Added Section */}
      {selectedMemberIds.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-[#3E3696] mb-2">Users Added</div>
          <div className="flex flex-wrap gap-2">
            {selectedMemberIds.map((id) => {
              const user = powerUsers.find((u) => u.id === id);
              const email = user?.email || id;
              return (
                <Tag
                  key={id}
                  closable
                  onClose={(e) => {
                    e.preventDefault();
                    handleMembersSelect(selectedMemberIds.filter((uid) => uid !== id));
                  }}
                  className="!m-0"
                  style={{
                    borderRadius: '6px',
                    border: '1px solid #E5E7EB',
                    fontSize: '12px',
                    color: '#374151',
                    padding: '4px 8px',
                    background: '#fff'
                  }}
                >
                  {email}
                </Tag>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const currentOwnerUser = powerUsers.find(u => u.id === localStorage.getItem("user_id"));
  const ownerLabel = currentOwnerUser
    ? `${currentOwnerUser.first_name} ${currentOwnerUser.last_name} - ${currentOwnerUser.email}`
    : "Current User";

  let modalContent = null;
  if (allListOfWorkspaceLoading) {
    modalContent = (
      <div className="p-8 text-center">
        <Spin size="large" />
        <p className="mt-4 text-gray-600">Checking workspace status...</p>
      </div>
    );
  } else if (hasActiveWorkspace) {
    modalContent = (
      <div className="p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-yellow-100 flex items-center justify-center">
          <svg className="w-8 h-8 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-[#3E3696] mb-3">Active Workspace Exists</h2>
        <p className="text-gray-600 mb-6">
          An active workspace is already in use, and only one workspace can be active at a time. You’ll be able to create a new workspace once the current one expires.
        </p>
        <Button
          onClick={handleCancel}
          size="large"
          className="min-w-[120px] h-[40px] !bg-[#3E3696] !border-[#3E3696] !text-white rounded-2xl font-medium hover:!bg-[#4a4299]"
        >
          Okay, Got it
        </Button>
      </div>
    );
  } else {
    modalContent = (
      <div className="h-[calc(100vh-120px)] flex overflow-hidden">
        {/* Sidebar */}
        <div
          className={`
            absolute md:relative z-20 h-full transition-all duration-300 ease-in-out
            ${isMobileMenuOpen ? 'left-0' : '-left-full md:left-0'}
            w-[180px] min-w-[180px] border-r border-gray-200 overflow-y-auto flex-shrink-0
            [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent
          `}
          style={{ background: '#EAE8FF' }}
        >
          {/* Mobile close button */}
          <div className="flex justify-end p-2 md:hidden">
            <Button
              type="text"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-center hover:bg-white/20"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3E3696" strokeWidth="2">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </Button>
          </div>
          <div className="py-4 px-3">
            <div className="w-full space-y-2">
              {[
                { key: 'basic', label: 'Basic' },
                { key: 'documents', label: 'Documents' },
                { key: 'members', label: 'Members' },
              ].map((item) => (
                <Button
                  key={item.key}
                  type="text"
                  block
                  onClick={() => {
                    setActiveTab(item.key);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`text-left justify-start items-center rounded-2xl font-semibold py-[20px] px-4 text-base ${activeTab === item.key
                    ? 'bg-white'
                    : 'bg-transparent hover:bg-white/10'
                    }`}
                  style={{ color: '#3E3696' }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Overlay Backdrop */}
        {isMobileMenuOpen && (
          <button
            type="button"
            className="absolute inset-0 bg-black/20 z-10 md:hidden border-none"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close mobile menu"
          />
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden w-full">
          {/* Header */}
          <div className="bg-white px-6 pt-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* Mobile Menu Toggle Button */}
                <Button
                  type="text"
                  className="md:hidden flex items-center justify-center p-0 h-8 w-8"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 12h18M3 6h18M3 18h18" />
                  </svg>
                </Button>
                <h1 className="m-0 text-xl font-semibold text-[#3E3696]">Create Workspace</h1>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                className="p-2 -mt-[13px] -ml-[8px] text-[#6F6D8A] font-semibold text-lg cursor-pointer rounded-lg transition-colors duration-200 hover:bg-gray-100 border-none bg-transparent"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div
            className="flex-1 p-4 bg-white overflow-hidden flex flex-col min-h-0"
          >
            <div className="w-full max-w-full flex-1 flex flex-col min-h-0 overflow-y-auto">
              {activeTab === 'basic' && (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <h1 className="m-0 text-[22px] font-semibold text-[#3E3696]">Basic</h1>
                  </div>
                  <div className="bg-[#F6F6FD] border-none rounded-2xl p-6">
                    {basicTab}
                  </div>
                </>
              )}
              {activeTab === 'documents' && (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <h1 className="m-0 text-[22px] font-semibold text-[#3E3696]">Documents</h1>
                  </div>
                  <div className="bg-[#F6F6FD] border-none rounded-2xl p-6">
                    {documentsTab}
                  </div>
                </>
              )}
              {activeTab === 'members' && (
                <>
                  <div className="flex items-center gap-3 mb-1">
                    <h1 className="m-0 text-[22px] font-semibold text-[#3E3696]">Members</h1>
                  </div>
                  {/* Workspace Owner Section */}
                  <div className="bg-[#E8E5FF] rounded-lg px-3 py-2 mb-4">
                    <span className="text-xs font-semibold text-[#3E3696] mb-2">Workspace Owner: </span>
                    <span className="text-xs text-[#3E3696] font-medium">{ownerLabel}</span>
                  </div>
                  <div className="bg-[#F6F6FD] border-none rounded-2xl p-6">

                    {membersTab}
                  </div>
                </>
              )}
            </div>

            {/* Footer with Buttons */}
            <div className="flex justify-between gap-3 mt-1 pt-1">
              {/* Left side - Previous button */}
              <Button
                onClick={handlePrevious}
                disabled={activeTab === 'basic'}
                size="large"
                icon={<ArrowLeft size={12} />}
                className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#3E3696] !border-[#3E3696] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed"
              >
                Previous
              </Button>

              {/* Right side - Cancel and Next/Submit */}
              <div className="flex gap-3 items-center">
                {/* Cancel */}
                <Button
                  key="cancel"
                  onClick={handleCancel}
                  size="large"
                  icon={<X size={12} />}
                  className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 border-xl border-[#3E3696] text-[#3E3696] rounded-2xl transition-all duration-200 font-medium text-sm hover:bg-[#3E3696]/5"
                >
                  Cancel
                </Button>

                {isLastTab() ? (
                  /* Submit */
                  <Button
                    key="submit"
                    type="primary"
                    onClick={handleSubmit}
                    size="large"
                    icon={<Check size={12} />}
                    loading={isUploading || createWorkspaceLoading}
                    disabled={powerUsersLoading || allUserOfTeamsLoading || !formData.name.trim() || !formData.expires_at || formData.agent_ids.length === 0}
                    className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#3E3696] !border-[#3E3696] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed"
                  >
                    Submit
                  </Button>
                ) : (
                  /* Next with Tick */
                  <Button
                    onClick={handleNext}
                    disabled={activeTab === 'basic' && (!formData.name.trim() || !formData.expires_at || formData.agent_ids.length === 0)}
                    size="large"
                    type="primary"
                    icon={<ArrowRight size={12} />}
                    className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#3E3696] !border-[#3E3696] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed"
                  >
                    Next
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal
      open={isModalOpen}
      onCancel={handleCancel}
      footer={null}
      closable={false}
      destroyOnHidden={true}
      centered
      width={hasActiveWorkspace ? 500 : 800}
      styles={{
        content: {
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 20px 60px -10px rgba(0, 0, 0, 0.15)',
          padding: 0
        }
      }}
    >
      {modalContent}
    </Modal>
  );
};

CreateWorkSpace.propTypes = {
  isModalOpen: PropTypes.bool,
  onClose: PropTypes.func,
};

export default CreateWorkSpace;