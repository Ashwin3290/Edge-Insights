import React, { useEffect, useState, useRef } from 'react';
import PropTypes from 'prop-types';
import { useSelector, useDispatch } from 'react-redux';
import { Eye, Upload, X, Download, Loader2, Trash2, RefreshCcw, ChevronUp, ChevronDown, RotateCcw } from 'lucide-react';
import { Table, Space, Button, Input, message, Tooltip, Popconfirm, Tabs, Spin, Modal } from 'antd';
import UploadKnowledgeBaseButton from './UploadKnowledgeBaseButton';
import CustomPagination from '../ui/CustomPagination';
import { fetchWorkspaceDocuments, deleteWorkspaceDocuments, embedDocumentByAttachments } from '../../../redux/features/workspace/workspaceActions';
import { restoreS3Attachments, restoreEmbeddingAttachments } from '../../../redux/features/chat/chatActions';
import { SearchOutlined } from '@ant-design/icons';
import { URL } from '../../../utils/constants';
import { postService } from '../../../Services';

// Utility to get presigned URL for viewing a document
const getPresignedUrl = async (key) => {
  if (!key || typeof key !== "string") {
    console.warn("Invalid key provided to getPresignedUrl:", key);
    return null;
  }
  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "view",
      documents: [{ key }],
    });

    const url = response?.data?.data?.documents?.[0]?.url;
    if (!url) {
      console.warn("No URL found in response:", response);
      return null;
    }
    return url;
  } catch (error) {
    console.error("Presigned URL error:", error);
    return null;
  }
};

// Utility to get presigned URL for downloading a document
const getPresignedDownloadUrl = async (key) => {
  if (!key || typeof key !== "string") {
    console.warn("Invalid key provided to getPresignedDownloadUrl:", key);
    return null;
  }
  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "download",
      documents: [{ key }],
    });

    const url = response?.data?.data?.documents?.[0]?.url;
    if (!url) {
      console.warn("No download URL found in response:", response);
      return null;
    }
    return url;
  } catch (error) {
    console.error("Presigned download URL error:", error);
    return null;
  }
};

const DocumentModal = ({
  visible,
  loading,
  doc,
  url,
  onClose,
  onOpenInNewTab
}) => (
  <Modal
    title={
      <div className="flex items-center justify-between w-full">
        <span className="text-lg font-semibold text-[#3E3696]">{doc ? doc.file_name : 'Document'}</span>
      </div>
    }
    open={visible}
    onCancel={onClose}
    footer={
      <div className="flex justify-end items-center gap-3 pt-2">
        {url && (
          <Button
            key="open"
            onClick={() => onOpenInNewTab(url)}
            className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0] transition-all duration-200 text-sm font-medium"
          >
            Open in new tab
          </Button>
        )}
        <Button
          key="close"
          onClick={onClose}
          className="p-3 bg-[#5C53C0] border-2 border-[#5C53C0] rounded-2xl text-sm text-white hover:!text-[#5C53C0] hover:!border-[#5C53C0] hover:!bg-white transition-all duration-200 font-medium min-w-[80px]"
        >
          Close
        </Button>
      </div>
    }
    width={800}
    styles={{ body: { padding: '16px', overflow: 'hidden' } }}
    destroyPopupOnHide
    centered
  >
    <div
      className="summary-modal-scroll"
      style={{ maxHeight: '70vh', overflowY: 'auto', overflowX: 'hidden' }}
    >
      {loading ? (
        <div className="flex justify-center py-10"><Spin size="large" /></div>
      ) : (
        (() => {
          if (!url) {
            return <div>No document to display.</div>;
          }
          const fileTypeLower = doc?.file_type?.toLowerCase() ?? '';
          const isPdf = fileTypeLower.includes('pdf');
          const isTextLike = fileTypeLower.includes('text') || fileTypeLower.includes('json') || fileTypeLower.includes('xml');
          if (isPdf || isTextLike) {
            return (
              <iframe
                title={doc.file_name}
                src={url}
                style={{ width: '100%', height: '60vh', border: 0, background: isPdf ? undefined : "#fff" }}
              />
            );
          }
          return (
            <div className="flex flex-col items-center justify-center py-10 text-gray-500">
              <p className="mb-4">Preview not available for this file type.</p>
              <Button type="primary" href={url} target="_blank">Download / View</Button>
            </div>
          );
        })()
      )}
    </div>
  </Modal>
);

DocumentModal.propTypes = {
  visible: PropTypes.bool,
  loading: PropTypes.bool,
  doc: PropTypes.shape({
    file_name: PropTypes.string,
    file_type: PropTypes.string,
  }),
  url: PropTypes.string,
  onClose: PropTypes.func,
  onOpenInNewTab: PropTypes.func,
};

// Handler to view document with loading
function useDocumentLoader() {
  const [loadingDocId, setLoadingDocId] = useState(null);
  const [downloadingDocId, setDownloadingDocId] = useState(null);

  const handleViewDocument = async (fileKey, docId) => {
    setLoadingDocId(docId);
    const url = await getPresignedUrl(fileKey);
    setLoadingDocId(null);
    if (url) {
      globalThis.open(url, '_blank');
    } else {
      message.error('Unable to generate view link for this document.');
    }
  };

  const handleDownloadDocument = async (fileKey, docId, fileName) => {
    setDownloadingDocId(docId);
    const url = await getPresignedDownloadUrl(fileKey);
    setDownloadingDocId(null);
    if (url) {
      // Create a temporary link element to trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName || 'download';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } else {
      message.error('Unable to generate download link for this document.');
    }
  };

  return { loadingDocId, downloadingDocId, handleViewDocument, handleDownloadDocument };
}

const TableHeaderCell = (props) => (
  <th
    {...props}
    style={{
      backgroundColor: '#EAE8FF',
      color: '#4A3B7A',
      fontWeight: 600,
      border: 'none',
      padding: '10px 16px',
      fontSize: '14px',
    }}
  />
);

const tableComponents = {
  header: {
    cell: TableHeaderCell,
  },
};

const CurrentWorkspaceKnowledgeList = ({ onAddReference }) => {
  const dispatch = useDispatch();
  const { currentActiveWorkspace } = useSelector((state) => state.workspace);
  const documentEmbedding = useSelector((state) => state.notifications.documentEmbedding?.data) || [];
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState(null);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [isDeletingMultiple, setIsDeletingMultiple] = useState(false);
  const [selectedGeneratedAgent, setSelectedGeneratedAgent] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [showGeneratedDeleted, setShowGeneratedDeleted] = useState(false);
  const [restoringDocId, setRestoringDocId] = useState(null);
  const [restoringEmbeddingDocId, setRestoringEmbeddingDocId] = useState(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalDoc, setModalDoc] = useState(null);
  const [modalUrl, setModalUrl] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  const handleOpenModal = async (document) => {
    // Check if supported
    const type = (document.file_type || '').toLowerCase();
    const isSupported = type.includes('pdf');

    if (!isSupported) {
      handleViewDocument(document.file_url, document.id);
      return;
    }

    setModalDoc(document);
    setModalVisible(true);
    setModalLoading(true);
    try {
      const url = await getPresignedUrl(document.file_url);
      setModalUrl(url);
    } catch (error) {
      console.error("Failed to load document:", error);
      message.error("Failed to load document");
      setModalUrl(null);
    } finally {
      setModalLoading(false);
    }
  };

  const handleModalClose = () => {
    setModalVisible(false);
    setModalDoc(null);
    setModalUrl(null);
  };

  const handleModalOpenInNewTab = (url) => {
    globalThis.open(url, '_blank');
  };

  const { loadingDocId, downloadingDocId, handleViewDocument, handleDownloadDocument } = useDocumentLoader();

  // Drag and drop state
  const dragCounter = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState([]);

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only allow drag if workspace is active/not expired (optional check, but good UX)
    if (currentActiveWorkspace?.is_expired) return;

    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      setIsDragging(false);
      dragCounter.current = 0;
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    if (currentActiveWorkspace?.is_expired) {
      message.warning("Cannot upload files to an expired workspace.");
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      setDroppedFiles(files);
      setShowUploadModal(true);
      e.dataTransfer.clearData();
    }
  };

  const handleRestoreS3 = async (docId) => {
    setRestoringDocId(docId)
    try {
      await dispatch(restoreS3Attachments({ attachmentIds: [docId] })).unwrap()
      message.success('File restored successfully')
      dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id }))
    } catch {
      message.error('Failed to restore file')
    } finally {
      setRestoringDocId(null)
    }
  }

  const handleRestoreEmbedding = async (docId) => {
    setRestoringEmbeddingDocId(docId)
    try {
      await dispatch(restoreEmbeddingAttachments({ attachmentIds: [docId] })).unwrap()
      message.success('Embedding restored successfully')
      dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id }))
    } catch {
      message.error('Failed to restore embedding')
    } finally {
      setRestoringEmbeddingDocId(null)
    }
  }

  // Handle retry embedding for a document
  const handleRetryEmbedding = async (attachmentId) => {
    if (!currentActiveWorkspace?.id || !attachmentId) return;
    try {
      await dispatch(embedDocumentByAttachments({
        workspaceId: currentActiveWorkspace.id,
        attachmentIds: [attachmentId]
      })).unwrap();
      message.success('Embedding started');
    } catch (error) {
      console.error('Failed to start embedding:', error);
      message.error('Failed to start embedding');
    }
  };

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  // Handle single document deletion
  const handleDeleteDocument = async (docId) => {
    if (!currentActiveWorkspace?.id || !docId) return;

    setDeletingDocId(docId);
    try {
      const result = await dispatch(deleteWorkspaceDocuments({
        workspaceId: currentActiveWorkspace.id,
        attachmentIds: [docId]
      })).unwrap();

      if (result?.status === 200 || result?.status_code === 200) {
        message.success('Document deleted successfully');
        await Promise.resolve(dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id })));
        // Remove from selected if it was selected
        setSelectedDocIds(prev => prev.filter(id => id !== docId));
      } else {
        message.error('Failed to delete document');
      }
    } catch (error) {
      console.error('Failed to delete document:', error);
      message.error('Failed to delete document');
    } finally {
      setDeletingDocId(null);
    }
  };

  // Handle multiple documents deletion
  const handleDeleteMultipleDocuments = async () => {
    if (!currentActiveWorkspace?.id || selectedDocIds.length === 0) return;

    setIsDeletingMultiple(true);
    try {
      const result = await dispatch(deleteWorkspaceDocuments({
        workspaceId: currentActiveWorkspace.id,
        attachmentIds: selectedDocIds
      })).unwrap();

      if (result?.status === 200 || result?.status_code === 200) {
        message.success(`${selectedDocIds.length} document(s) deleted successfully`);
        await Promise.resolve(dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id })));
        setSelectedDocIds([]);
      } else {
        message.error('Failed to delete documents');
      }
    } catch (error) {
      console.error('Failed to delete documents:', error);
      message.error('Failed to delete documents');
    } finally {
      setIsDeletingMultiple(false);
    }
  };



  // Table row selection config (single table - uploaded docs)
  const rowSelection = {
    selectedRowKeys: selectedDocIds,
    onChange: (selectedRowKeys) => {
      setSelectedDocIds(selectedRowKeys);
    },
  };

  // Row selection for generated docs (multiple tables across folders - merge selections)
  const rowSelectionGenerated = {
    selectedRowKeys: selectedDocIds,
    onSelect: (record, selected) => {
      setSelectedDocIds(prev =>
        selected ? [...prev, record.key] : prev.filter(id => id !== record.key)
      );
    },
    onSelectAll: (selected, _selectedRows, changeRows) => {
      const changeKeys = changeRows.map(r => r.key);
      setSelectedDocIds(prev =>
        selected ? [...new Set([...prev, ...changeKeys])] : prev.filter(id => !changeKeys.includes(id))
      );
    },
  };

  // Refer all selected uploaded docs to chat input
  const handleReferAllSelectedUploaded = () => {
    const docsToRefer = filteredDocuments.filter(doc =>
      selectedDocIds.includes(doc.id) && doc.embedding_completed
    );
    if (docsToRefer.length > 0) {
      onAddReference?.(docsToRefer);
    }
    setSelectedDocIds([]);
  };

  // Refer all selected generated docs to chat input
  const handleReferAllSelected = () => {
    const allDocs = Object.values(
      (showGeneratedDeleted ? selectedGeneratedAgentData?.attachments?.deleted : selectedGeneratedAgentData?.attachments?.active) || {}
    ).flatMap(folder => (Array.isArray(folder._files) ? folder._files : []));

    const docsToRefer = [];
    selectedDocIds.forEach(id => {
      const doc = allDocs.find(d => d.id === id && d.embedding_completed);
      if (doc) docsToRefer.push(doc);
    });

    if (docsToRefer.length > 0) {
      onAddReference?.(docsToRefer);
    }
    setSelectedDocIds([]);
  };

  // Helper function to get embedding status for a document by matching s3_key with file_url
  const getEmbeddingStatus = (fileUrl) => {
    if (!fileUrl || !documentEmbedding?.length) return null;

    // Find all matching notifications for this document
    const matchingNotifications = documentEmbedding.filter(e =>
      e.s3_key && fileUrl?.includes(e.s3_key)
    );

    // Return the latest one (last in array since new ones are pushed)
    if (matchingNotifications.length > 0) {
      return matchingNotifications[matchingNotifications.length - 1];
    }

    return null;
  };

  useEffect(() => {
    if (currentActiveWorkspace?.id) {
      dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id }));
    }
  }, [dispatch, currentActiveWorkspace?.id, showUploadModal]);

  // Get documents data and current active agent
  const workspaceDocuments = useSelector((state) => state.workspace.workspaceDocuments) || {};
  const documentsData = workspaceDocuments?.data || {};
  // Tab state
  const [activeTab, setActiveTab] = useState('global');
  // Toggle for showing active, deleted, embedding_archived, or s3_archived documents
  const [docView, setDocView] = useState('active');

  // Get agents array from the new data structure
  const agentsArray = documentsData.agents || [];

  // Get global agent data
  const globalAgentData = React.useMemo(() => {
    return agentsArray.find(item => item.agent?.is_global === true || item.agent?.id === null);
  }, [agentsArray]);

  // Compute global documents — API returns { "_files": [...] }
  const globalActiveDocuments = React.useMemo(() => {
    const active = globalAgentData?.attachments?.active;
    if (!active) return [];
    if (Array.isArray(active)) return active;
    return active._files || [];
  }, [globalAgentData]);

  const globalDeletedDocuments = React.useMemo(() => {
    const deleted = globalAgentData?.attachments?.deleted;
    if (!deleted) return [];
    if (Array.isArray(deleted)) return deleted;
    return deleted._files || [];
  }, [globalAgentData]);

  const globalEmbeddingArchivedDocuments = React.useMemo(() => {
    const ea = globalAgentData?.attachments?.embedding_archived;
    if (!ea) return [];
    if (Array.isArray(ea)) return ea;
    return ea._files || [];
  }, [globalAgentData]);

  const globalS3ArchivedDocuments = React.useMemo(() => {
    const sa = globalAgentData?.attachments?.s3_archived;
    if (!sa) return [];
    if (Array.isArray(sa)) return sa;
    return sa._files || [];
  }, [globalAgentData]);

  // Non-global agents (for Generated Documents tab)
  const nonGlobalAgents = React.useMemo(() => {
    return agentsArray.filter(item => item.agent?.id !== null && item.agent?.is_global !== true);
  }, [agentsArray]);

  const selectedGeneratedAgentData = React.useMemo(() => {
    const effectiveId = selectedGeneratedAgent || nonGlobalAgents[0]?.agent?.id;
    return nonGlobalAgents.find(item => item.agent?.id === effectiveId) || null;
  }, [selectedGeneratedAgent, nonGlobalAgents]);

  // Auto-expand all groups when the selected generated agent changes
  useEffect(() => {
    if (selectedGeneratedAgentData) {
      const groups = Object.keys(selectedGeneratedAgentData.attachments?.active || {});
      const initialExpanded = {};
      groups.forEach(g => { initialExpanded[g] = false; });
      setExpandedGroups(initialExpanded);
    }
  }, [selectedGeneratedAgentData]);

  // Get documents for the current active tab
  const documents = React.useMemo(() => {
    const toArray = (val) => (Array.isArray(val) ? val : []);
    if (activeTab === 'global') {
      if (docView === 'deleted') return toArray(globalDeletedDocuments);
      if (docView === 'embedding_archived') return toArray(globalEmbeddingArchivedDocuments);
      if (docView === 's3_archived') return toArray(globalS3ArchivedDocuments);
      return toArray(globalActiveDocuments);
    }
    if (activeTab === 'generated') {
      return [];
    }
    const selectedAgent = agentsArray.find(item => item.agent?.id === activeTab);
    if (docView === 'deleted') return toArray(selectedAgent?.attachments?.deleted);
    if (docView === 'embedding_archived') return toArray(selectedAgent?.attachments?.embedding_archived?._files);
    if (docView === 's3_archived') return toArray(selectedAgent?.attachments?.s3_archived?._files);
    return toArray(selectedAgent?.attachments?.active);
  }, [activeTab, globalActiveDocuments, globalDeletedDocuments, globalEmbeddingArchivedDocuments, globalS3ArchivedDocuments, agentsArray, docView]);

  // Get counts for the current tab
  const currentTabCounts = React.useMemo(() => {
    if (activeTab === 'global') {
      return {
        active: globalActiveDocuments.length,
        deleted: globalDeletedDocuments.length,
        embedding_archived: globalEmbeddingArchivedDocuments.length,
        s3_archived: globalS3ArchivedDocuments.length,
      };
    }
    const selectedAgent = agentsArray.find(item => item.agent?.id === activeTab);
    return {
      active: selectedAgent?.attachments?.active?.length || 0,
      deleted: selectedAgent?.attachments?.deleted?.length || 0,
      embedding_archived: selectedAgent?.attachments?.embedding_archived?._files?.length || 0,
      s3_archived: selectedAgent?.attachments?.s3_archived?._files?.length || 0,
    };
  }, [activeTab, globalActiveDocuments, globalDeletedDocuments, globalEmbeddingArchivedDocuments, globalS3ArchivedDocuments, agentsArray]);

  // Get counts for generated tab (active and deleted across all folders)
  const generatedTabCounts = React.useMemo(() => {
    const countFolders = (attachments) =>
      Object.values(attachments || {}).reduce((sum, folder) => sum + (folder._files?.length || 0), 0);
    return {
      active: countFolders(selectedGeneratedAgentData?.attachments?.active),
      deleted: countFolders(selectedGeneratedAgentData?.attachments?.deleted),
    };
  }, [selectedGeneratedAgentData]);

  const truncateMiddle = (str, maxLen = 18) => {
    if (!str || str.length <= maxLen) return str;
    const keep = Math.floor((maxLen - 3) / 2);
    return `${str.slice(0, keep)}...${str.slice(str.length - keep)}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // Filter documents based on search query (File Name, Shared By, Date & Time Shared)
  const filteredDocuments = documents.filter(doc => {
    const query = searchQuery.toLowerCase();
    const formattedDate = formatDate(doc.created_at || doc.updated_at).toLowerCase();
    return (
      doc.file_name?.toLowerCase().includes(query) ||
      (doc.shared_by || doc.created_by || 'System').toLowerCase().includes(query) ||
      formattedDate.includes(query)
    );
  });

  // Pagination
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedDocuments = filteredDocuments.slice(startIndex, startIndex + itemsPerPage);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (newPageSize) => {
    setItemsPerPage(newPageSize);
    setCurrentPage(1); // Reset to first page when page size changes
  };

  return (
    <section
      aria-label="Knowledge base documents — drag and drop files to upload"
      className="bg-white max-h-[calc(100vh-100px)] flex flex-col mt-2.5 mx-2.5 rounded-2xl relative"
      style={{ boxShadow: '0px 0px 3px -1px var(--IconIcon-Display)' }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <DocumentModal
        visible={modalVisible}
        loading={modalLoading}
        doc={modalDoc}
        url={modalUrl}
        onClose={handleModalClose}
        onOpenInNewTab={handleModalOpenInNewTab}
      />
      {isDragging && !currentActiveWorkspace?.is_expired && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-blue-50/90 rounded-2xl backdrop-blur-[1px] border-2 border-dashed border-blue-500 m-0 pointer-events-none">
          <div className="flex flex-col items-center animate-bounce text-blue-500">
            <Upload className="w-12 h-12 mb-4" />
            <span className="font-semibold text-xl">Drop files to upload</span>
          </div>
        </div>
      )}


      {/* Header */}
      <div className="px-6 pt-3 pb-0">
        <h1 className="text-lg font-semibold text-[#10101D]">Files</h1>
      </div>

      {/* Tabs for Global and Agent Documents */}
      <div className="px-6 pt-2">
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            setActiveTab(key);
            setCurrentPage(1);
            setSelectedDocIds([]);
            setDocView('active');
          }}
          tabBarExtraContent={
            <div className="flex items-center gap-2 pb-1">
              <Tooltip title="Refresh Files">
                <button
                  onClick={() => dispatch(fetchWorkspaceDocuments({ workspaceId: currentActiveWorkspace.id }))}
                  disabled={workspaceDocuments?.loading}
                  className={`p-2 rounded-full text-gray-500 hover:text-[#5C53C0] hover:bg-gray-100 ${workspaceDocuments?.loading ? 'cursor-not-allowed' : ''}`}
                >
                  <RefreshCcw className={`h-4 w-4 ${workspaceDocuments?.loading ? 'animate-spin text-[#5C53C0]' : ''}`} />
                </button>
              </Tooltip>
              <div className='w-64 rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
                <Input
                  placeholder="Search by File name, Shared by..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  allowClear
                  prefix={<SearchOutlined className='text-[#585880] text-lg font-semibold mr-2 ml-2' />}
                  className='w-full h-8 !border-0 !shadow-none rounded-[11px] [&_input::placeholder]:text-[#A4A3BE] [&.ant-input-affix-wrapper-focused]:!bg-[#EAE8FF] [&.ant-input-affix-wrapper-focused_input]:!bg-[#EAE8FF]'
                />
              </div>
              {activeTab !== 'generated' && (
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="flex items-center gap-2 bg-[#5C53C0] text-white px-3 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  Upload Files
                </button>
              )}
            </div>
          }
          className="[&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-nav::before]:!hidden [&_.ant-tabs-nav-list]:!border-b [&_.ant-tabs-nav-list]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-4 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[14px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#3C3394] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#2E2E49] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-tab-btn]:!pb-2 [&_.ant-tabs-tab-btn]:!px-3"
          items={[
            {
              key: 'global',
              label: (
                <span className="flex items-center gap-2">
                  Uploaded Files
                </span>
              ),
            },
            {
              key: 'generated',
              label: (
                <span className="flex items-center gap-2">
                  Generated Documents
                </span>
              ),
            },
          ]}
        />

        {/* Active / Deleted / Archived Toggles - only for Uploaded Files tab */}
        {activeTab !== 'generated' && currentActiveWorkspace?.owner === localStorage.getItem('user_id') && (
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <button
              onClick={() => { setDocView('active'); setCurrentPage(1); setSelectedDocIds([]); }}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${docView === 'active' ? 'bg-[#5C53C0] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              Active ({currentTabCounts.active})
            </button>
            <button
              onClick={() => { setDocView('deleted'); setCurrentPage(1); setSelectedDocIds([]); }}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${docView === 'deleted' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              Deleted ({currentTabCounts.deleted})
            </button>
            <button
              onClick={() => { setDocView('embedding_archived'); setCurrentPage(1); setSelectedDocIds([]); }}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${docView === 'embedding_archived' ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              Embedding Archived ({currentTabCounts.embedding_archived})
            </button>
            <button
              onClick={() => { setDocView('s3_archived'); setCurrentPage(1); setSelectedDocIds([]); }}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${docView === 's3_archived' ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              S3 Archived ({currentTabCounts.s3_archived})
            </button>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="flex-1 min-h-0 overflow-hidden p-6">
        <div className="h-full overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">

          {/* Generated Documents */}
          {activeTab === 'generated' && (
            <div className="flex flex-col gap-3">
              {nonGlobalAgents.length === 0 ? (
                <div className="py-12 text-center text-gray-500">No generated documents found in this workspace</div>
              ) : (
                <>
                  {/* Agent selector chips */}
                  <div className="flex gap-2 flex-wrap">
                    {nonGlobalAgents.map(item => (
                      <button
                        key={item.agent.id}
                        onClick={() => { setSelectedGeneratedAgent(item.agent.id); setShowGeneratedDeleted(false); setSelectedDocIds([]); }}
                        className={`px-4 py-1 rounded-lg text-[#2E2E49] text-xs font-medium border broder-[#DEE4EE] transition-colors ${selectedGeneratedAgentData?.agent?.id === item.agent.id
                          ? 'bg-[#EAE8FF]'
                          : 'bg-white '
                          }`}
                      >
                        {item.agent.name}
                      </button>
                    ))}
                  </div>

                  {/* Per-agent Active/Deleted toggle */}
                  {currentActiveWorkspace?.owner === localStorage.getItem('user_id') && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setShowGeneratedDeleted(false); setSelectedDocIds([]); }}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${showGeneratedDeleted ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-[#5C53C0] text-white'}`}
                      >
                        Active ({generatedTabCounts.active})
                      </button>
                      <button
                        onClick={() => { setShowGeneratedDeleted(true); setSelectedDocIds([]); }}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${showGeneratedDeleted ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                      >
                        Deleted ({generatedTabCounts.deleted})
                      </button>
                    </div>
                  )}

                  <p className="text-sm text-[#717196]">
                    Access all your saved documents in one place. Organize, review, download, or delete files across project folders
                  </p>

                  {/* Folder groups */}
                  {Object.entries((showGeneratedDeleted ? selectedGeneratedAgentData?.attachments?.deleted : selectedGeneratedAgentData?.attachments?.active) || {}).map(([groupName, docs]) => {
                    const docsArray = Array.isArray(docs?._files) ? docs._files : [];
                    const query = searchQuery.toLowerCase().trim();
                    const filteredDocs = docsArray.filter(doc => {
                      if (!query) return true;
                      const formattedDate = formatDate(doc.created_at || doc.updated_at).toLowerCase();
                      return (
                        doc.file_name?.toLowerCase().includes(query) ||
                        (doc.shared_by || doc.created_by || 'System').toLowerCase().includes(query) ||
                        formattedDate.includes(query)
                      );
                    });

                    if (query && filteredDocs.length === 0) return null;

                    const isExpanded = expandedGroups[groupName] === true;
                    return (
                      <div key={groupName} className="overflow-hidden">
                        {/* Folder header */}
                        <button
                          type="button"
                          className={`w-full flex items-center justify-between px-2.5 py-2.5 cursor-pointer select-none ${isExpanded ? 'rounded-t-xl bg-[#EAE8FF]' : 'rounded-xl bg-[#F6F6FD]'}`}
                          onClick={() => toggleGroup(groupName)}
                        >
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <svg width="18" height="18" viewBox="0 0 22 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M5 12.0001L6.5 9.1001C6.66307 8.77624 6.91112 8.5028 7.21761 8.30904C7.5241 8.11529 7.8775 8.0085 8.24 8.0001H19M19 8.0001C19.3055 7.99956 19.6071 8.06903 19.8816 8.20318C20.1561 8.33733 20.3963 8.53258 20.5836 8.77396C20.7709 9.01534 20.9004 9.29643 20.9622 9.59565C21.024 9.89487 21.0164 10.2043 20.94 10.5001L19.4 16.5001C19.2886 16.9317 19.0362 17.3136 18.6829 17.5854C18.3296 17.8571 17.8957 18.0031 17.45 18.0001H3C2.46957 18.0001 1.96086 17.7894 1.58579 17.4143C1.21071 17.0392 1 16.5305 1 16.0001V3.0001C1 2.46966 1.21071 1.96096 1.58579 1.58588C1.96086 1.21081 2.46957 1.0001 3 1.0001H6.9C7.23449 0.996817 7.56445 1.07748 7.8597 1.23472C8.15495 1.39195 8.40604 1.62072 8.59 1.9001L9.4 3.1001C9.58211 3.37663 9.83003 3.60362 10.1215 3.7607C10.413 3.91778 10.7389 4.00004 11.07 4.0001H17C17.5304 4.0001 18.0391 4.21081 18.4142 4.58588C18.7893 4.96096 19 5.46966 19 6.0001V8.0001Z" stroke="#585880" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              <span className="font-semibold text-[#10101D] text-sm">{groupName}</span>
                            </div>
                            <div className="text-[10px] text-[#717196] ml-6">{filteredDocs.length} {query ? 'Matching ' : ''}Documents</div>
                          </div>
                          <div className="flex items-center gap-2">
                            {isExpanded
                              ? <ChevronUp className="w-4 h-4 text-[#3C3394]" />
                              : <ChevronDown className="w-4 h-4 text-[#3C3394]" />}
                          </div>
                        </button>

                        {/* Documents table */}
                        {isExpanded && (
                          <Table
                            dataSource={filteredDocs.map((doc, index) => ({
                              key: doc.id || index,
                              sno: index + 1,
                              fileName: doc.file_name,
                              generatedBy: doc.created_by || 'System',
                              dateGenerated: formatDate(doc.created_at || doc.updated_at),
                              embeddingCompleted: doc.embedding_completed,
                              document: doc,
                            }))}
                            rowSelection={showGeneratedDeleted ? undefined : rowSelectionGenerated}
                            pagination={false}
                            size="small"
                            className="[&_.ant-table-tbody>tr>td]:border-[#DEE4EE] [&_.ant-table-thead>tr>th]:border-none [&_.ant-table-thead>tr>th]:border-r-0 [&_.ant-table-thead>tr>th]:border-l-0 [&_.ant-table]:!border-0 [&_.ant-table-container]:!border-0 [&_.ant-table-container]:!shadow-none [&_.ant-table-thead>tr>th]:!rounded-none [&_.ant-table-container>div>table>thead>tr>th:first-child]:!rounded-tl-none [&_.ant-table-container>div>table>thead>tr>th:last-child]:!rounded-tr-none overflow-hidden"
                            components={tableComponents}
                            scroll={{ x: 800 }}
                          >
                            <Table.Column title="S.No" dataIndex="sno" key="sno" width={70}
                              render={(sno) => (
                                <div style={{ fontWeight: 500, color: "#3C3B69", padding: "8px 16px", textAlign: "center" }}>
                                  {sno}.
                                </div>
                              )}
                            />
                            <Table.Column title="File Name" dataIndex="fileName" key="fileName" width={160}
                              render={(val) => (
                                <Tooltip title={val} placement="topLeft">
                                  <div style={{ fontWeight: 500, color: "#3C3B69", padding: "8px 16px", cursor: "default" }}>
                                    {truncateMiddle(val)}
                                  </div>
                                </Tooltip>
                              )}
                            />
                            <Table.Column title="Generated by" dataIndex="generatedBy" key="generatedBy" width={180}
                              render={(val) => (
                                <div style={{ fontWeight: 500, color: "#2E2E49", padding: "8px 16px" }}>
                                  {val}
                                </div>
                              )}
                            />
                            <Table.Column title="Date & Time Generated" dataIndex="dateGenerated" key="dateGenerated" width={200}
                              render={(val) => (
                                <div style={{ fontWeight: 500, color: "#26215B", padding: "8px 16px" }}>
                                  {val}
                                </div>
                              )}
                            />
                            <Table.Column title="Status" key="status" width={150}
                              render={(_, record) => (
                                <div style={{ padding: "8px 16px" }}>
                                  {record.embeddingCompleted ? (
                                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                                      Processed
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                                      Not Processed
                                    </span>
                                  )}
                                </div>
                              )}
                            />
                            {!showGeneratedDeleted && <Table.Column
                              title={
                                selectedDocIds.length > 0 && !showGeneratedDeleted ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={handleReferAllSelected}
                                      className="flex items-center gap-1.5 px-3 py-1 bg-[#5C53C0] text-white rounded-full text-xs font-medium whitespace-nowrap hover:bg-[#4a42a8] transition-colors"
                                    >
                                      <svg width="14" height="14" viewBox="0 0 15 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M1.5 1.5V6.01875V6V13.5V1.5ZM3.75 9H5.25C5.4625 9 5.64062 8.92813 5.78438 8.78438C5.92813 8.64062 6 8.4625 6 8.25C6 8.0375 5.92813 7.85938 5.78438 7.71563C5.64062 7.57188 5.4625 7.5 5.25 7.5H3.75C3.5375 7.5 3.35938 7.57188 3.21563 7.71563C3.07188 7.85938 3 8.0375 3 8.25C3 8.4625 3.07188 8.64062 3.21563 8.78438C3.35938 8.92813 3.5375 9 3.75 9ZM3.75 12H4.5C4.7125 12 4.89062 11.9281 5.03438 11.7844C5.17813 11.6406 5.25 11.4625 5.25 11.25C5.25 11.0375 5.17813 10.8594 5.03438 10.7156C4.89062 10.5719 4.7125 10.5 4.5 10.5H3.75C3.5375 10.5 3.35938 10.5719 3.21563 10.7156C3.07188 10.8594 3 11.0375 3 11.25C3 11.4625 3.07188 11.6406 3.21563 11.7844C3.35938 11.9281 3.5375 12 3.75 12ZM1.5 15C1.0875 15 0.734375 14.8531 0.440625 14.5594C0.146875 14.2656 0 13.9125 0 13.5V1.5C0 1.0875 0.146875 0.734375 0.440625 0.440625C0.734375 0.146875 1.0875 0 1.5 0H6.88125C7.08125 0 7.27188 0.0375 7.45313 0.1125C7.63438 0.1875 7.79375 0.29375 7.93125 0.43125L11.5688 4.06875C11.7063 4.20625 11.8125 4.36563 11.8875 4.54688C11.9625 4.72813 12 4.91875 12 5.11875V5.64375C12 5.85625 11.9281 6.03125 11.7844 6.16875C11.6406 6.30625 11.4625 6.375 11.25 6.375C11.0375 6.375 10.8594 6.30313 10.7156 6.15938C10.5719 6.01563 10.5 5.8375 10.5 5.625V5.25H7.5C7.2875 5.25 7.10938 5.17813 6.96563 5.03438C6.82188 4.89062 6.75 4.7125 6.75 4.5V1.5H1.5V13.5H5.625C5.8375 13.5 6.01563 13.5719 6.15938 13.7156C6.30313 13.8594 6.375 14.0375 6.375 14.25C6.375 14.4625 6.30313 14.6406 6.15938 14.7844C6.01563 14.9281 5.8375 15 5.625 15H1.5ZM10.125 12.75C10.65 12.75 11.0938 12.5688 11.4563 12.2063C11.8188 11.8438 12 11.4 12 10.875C12 10.35 11.8188 9.90625 11.4563 9.54375C11.0938 9.18125 10.65 9 10.125 9C9.6 9 9.15625 9.18125 8.79375 9.54375C8.43125 9.90625 8.25 10.35 8.25 10.875C8.25 11.4 8.43125 11.8438 8.79375 12.2063C9.15625 12.5688 9.6 12.75 10.125 12.75ZM14.475 15.225C14.3375 15.3625 14.1625 15.4313 13.95 15.4313C13.7375 15.4313 13.5625 15.3625 13.425 15.225L11.925 13.725C11.6625 13.9 11.3781 14.0313 11.0719 14.1188C10.7656 14.2063 10.45 14.25 10.125 14.25C9.1875 14.25 8.39062 13.9219 7.73438 13.2656C7.07813 12.6094 6.75 11.8125 6.75 10.875C6.75 9.9375 7.07813 9.14062 7.73438 8.48438C8.39062 7.82813 9.1875 7.5 10.125 7.5C11.0625 7.5 11.8594 7.82813 12.5156 8.48438C13.1719 9.14062 13.5 9.9375 13.5 10.875C13.5 11.2 13.4563 11.5156 13.3688 11.8219C13.2813 12.1281 13.15 12.4125 12.975 12.675L14.475 14.175C14.6125 14.3125 14.6813 14.4875 14.6813 14.7C14.6813 14.9125 14.6125 15.0875 14.475 15.225Z" fill="white" />
                                      </svg>
                                      Refer all Selected
                                    </button>
                                    {(currentActiveWorkspace?.owner === localStorage.getItem('user_id')) && (
                                      <Popconfirm
                                        title="Delete Selected Documents"
                                        description="Are you sure you want to delete these documents? Once deleted, they will be permanently removed from the knowledge base, and you will no longer be able to use them for RAG or as a reference."
                                        onConfirm={handleDeleteMultipleDocuments}
                                        okText="Yes"
                                        cancelText="No"
                                        styles={{ root: { width: 350 } }}
                                        okButtonProps={{ danger: true, loading: isDeletingMultiple }}
                                      >
                                        <button className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-full transition-colors text-xs font-medium whitespace-nowrap">
                                          <Trash2 className="h-3.5 w-3.5" />
                                          Delete
                                        </button>
                                      </Popconfirm>
                                    )}
                                  </div>
                                ) : 'Actions'
                              }
                              key="actions" width={240}
                              render={(_, record) => {
                                const isSelected = selectedDocIds.includes(record.key);
                                const genEmbeddingInfo = getEmbeddingStatus(record.document.file_url);
                                const genIsProcessing = genEmbeddingInfo && ['started', 'in_progress', 'processing'].includes(genEmbeddingInfo.status);
                                let genActionBtn;
                                if (genIsProcessing) {
                                  genActionBtn = (
                                    <span className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-[#DEE4EE] bg-[#F1F0FF] text-[#3C3B69] text-[10px] font-medium whitespace-nowrap">
                                      <Loader2 size={12} className="animate-spin text-[#3C3B69]" />
                                      Processing...
                                    </span>
                                  );
                                } else if (record.embeddingCompleted) {
                                  genActionBtn = (
                                    <button onClick={() => !isSelected && onAddReference?.(record.document)} disabled={isSelected} className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-medium whitespace-nowrap transition-colors ${isSelected ? 'border-gray-200 text-gray-300 cursor-not-allowed opacity-60' : 'border-[#DEE4EE] text-[#414167] hover:bg-[#EAE8FF] cursor-pointer'}`}>
                                      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M6.75 12C8.2 12 9.4375 11.4906 10.4625 10.4719C11.4875 9.45312 12 8.2125 12 6.75C12 5.3 11.4875 4.0625 10.4625 3.0375C9.4375 2.0125 8.2 1.5 6.75 1.5C5.2875 1.5 4.04688 2.0125 3.02813 3.0375C2.00938 4.0625 1.5 5.3 1.5 6.75C1.5 8.2125 2.00938 9.45312 3.02813 10.4719C4.04688 11.4906 5.2875 12 6.75 12ZM6.75 9.75C5.85 9.75 5.01562 9.50938 4.24688 9.02813C3.47813 8.54688 2.875 7.90625 2.4375 7.10625C2.375 6.99375 2.34375 6.875 2.34375 6.75C2.34375 6.625 2.375 6.50625 2.4375 6.39375C2.875 5.59375 3.47813 4.95312 4.24688 4.47188C5.01562 3.99063 5.85 3.75 6.75 3.75C7.65 3.75 8.48125 3.99375 9.24375 4.48125C10.0063 4.96875 10.6063 5.60625 11.0438 6.39375C11.1063 6.50625 11.1375 6.625 11.1375 6.75C11.1375 6.875 11.1063 6.99375 11.0438 7.10625C10.6063 7.90625 10.0063 8.54688 9.24375 9.02813C8.48125 9.50938 7.65 9.75 6.75 9.75ZM6.75 8.625C7.4375 8.625 8.06875 8.45938 8.64375 8.12813C9.21875 7.79688 9.66875 7.3375 9.99375 6.75C9.66875 6.175 9.21875 5.71875 8.64375 5.38125C8.06875 5.04375 7.4375 4.875 6.75 4.875C6.05 4.875 5.4125 5.04375 4.8375 5.38125C4.2625 5.71875 3.8125 6.175 3.4875 6.75C3.8125 7.3375 4.2625 7.79688 4.8375 8.12813C5.4125 8.45938 6.05 8.625 6.75 8.625ZM6.75 7.875C7.0625 7.875 7.32813 7.76875 7.54688 7.55625C7.76563 7.34375 7.875 7.075 7.875 6.75C7.875 6.4375 7.76563 6.17188 7.54688 5.95312C7.32813 5.73438 7.0625 5.625 6.75 5.625C6.425 5.625 6.15625 5.73438 5.94375 5.95312C5.73125 6.17188 5.625 6.4375 5.625 6.75C5.625 7.075 5.73125 7.34375 5.94375 7.55625C6.15625 7.76875 6.425 7.875 6.75 7.875ZM6.75 13.5C5.8125 13.5 4.93438 13.3219 4.11563 12.9656C3.29688 12.6094 2.58438 12.1281 1.97813 11.5219C1.37188 10.9156 0.890625 10.2031 0.534375 9.38438C0.178125 8.56563 0 7.6875 0 6.75C0 5.825 0.178125 4.95312 0.534375 4.13438C0.890625 3.31563 1.37188 2.6 1.97813 1.9875C2.58438 1.375 3.29688 0.890625 4.11563 0.534375C4.93438 0.178125 5.8125 0 6.75 0C7.675 0 8.54688 0.178125 9.36563 0.534375C10.1844 0.890625 10.9 1.375 11.5125 1.9875C12.125 2.6 12.6094 3.31563 12.9656 4.13438C13.3219 4.95312 13.5 5.825 13.5 6.75C13.5 7.55 13.3688 8.30625 13.1063 9.01875C12.8438 9.73125 12.4813 10.3813 12.0188 10.9688L14.475 13.425C14.625 13.575 14.6969 13.75 14.6906 13.95C14.6844 14.15 14.6063 14.325 14.4563 14.475C14.3063 14.6125 14.1313 14.6813 13.9313 14.6813C13.7313 14.6813 13.5563 14.6125 13.4063 14.475L10.95 12.0375C10.3625 12.5 9.7125 12.8594 9 13.1156C8.2875 13.3719 7.5375 13.5 6.75 13.5Z" fill="#414167" />
                                      </svg>
                                      Refer this Document
                                    </button>
                                  );
                                } else {
                                  genActionBtn = (
                                    <button onClick={() => !isSelected && handleRetryEmbedding(record.document.id)} disabled={isSelected} className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-medium whitespace-nowrap transition-colors ${isSelected ? 'border-gray-200 text-gray-300 cursor-not-allowed opacity-60' : 'border-[#DEE4EE] text-[#414167] hover:bg-[#EAE8FF] cursor-pointer'}`}>
                                      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M6.75 12C8.2 12 9.4375 11.4906 10.4625 10.4719C11.4875 9.45312 12 8.2125 12 6.75C12 5.3 11.4875 4.0625 10.4625 3.0375C9.4375 2.0125 8.2 1.5 6.75 1.5C5.2875 1.5 4.04688 2.0125 3.02813 3.0375C2.00938 4.0625 1.5 5.3 1.5 6.75C1.5 8.2125 2.00938 9.45312 3.02813 10.4719C4.04688 11.4906 5.2875 12 6.75 12ZM6.75 9.75C5.85 9.75 5.01562 9.50938 4.24688 9.02813C3.47813 8.54688 2.875 7.90625 2.4375 7.10625C2.375 6.99375 2.34375 6.875 2.34375 6.75C2.34375 6.625 2.375 6.50625 2.4375 6.39375C2.875 5.59375 3.47813 4.95312 4.24688 4.47188C5.01562 3.99063 5.85 3.75 6.75 3.75C7.65 3.75 8.48125 3.99375 9.24375 4.48125C10.0063 4.96875 10.6063 5.60625 11.0438 6.39375C11.1063 6.50625 11.1375 6.625 11.1375 6.75C11.1375 6.875 11.1063 6.99375 11.0438 7.10625C10.6063 7.90625 10.0063 8.54688 9.24375 9.02813C8.48125 9.50938 7.65 9.75 6.75 9.75ZM6.75 8.625C7.4375 8.625 8.06875 8.45938 8.64375 8.12813C9.21875 7.79688 9.66875 7.3375 9.99375 6.75C9.66875 6.175 9.21875 5.71875 8.64375 5.38125C8.06875 5.04375 7.4375 4.875 6.75 4.875C6.05 4.875 5.4125 5.04375 4.8375 5.38125C4.2625 5.71875 3.8125 6.175 3.4875 6.75C3.8125 7.3375 4.2625 7.79688 4.8375 8.12813C5.4125 8.45938 6.05 8.625 6.75 8.625ZM6.75 7.875C7.0625 7.875 7.32813 7.76875 7.54688 7.55625C7.76563 7.34375 7.875 7.075 7.875 6.75C7.875 6.4375 7.76563 6.17188 7.54688 5.95312C7.32813 5.73438 7.0625 5.625 6.75 5.625C6.425 5.625 6.15625 5.73438 5.94375 5.95312C5.73125 6.17188 5.625 6.4375 5.625 6.75C5.625 7.075 5.73125 7.34375 5.94375 7.55625C6.15625 7.76875 6.425 7.875 6.75 7.875ZM6.75 13.5C5.8125 13.5 4.93438 13.3219 4.11563 12.9656C3.29688 12.6094 2.58438 12.1281 1.97813 11.5219C1.37188 10.9156 0.890625 10.2031 0.534375 9.38438C0.178125 8.56563 0 7.6875 0 6.75C0 5.825 0.178125 4.95312 0.534375 4.13438C0.890625 3.31563 1.37188 2.6 1.97813 1.9875C2.58438 1.375 3.29688 0.890625 4.11563 0.534375C4.93438 0.178125 5.8125 0 6.75 0C7.675 0 8.54688 0.178125 9.36563 0.534375C10.1844 0.890625 10.9 1.375 11.5125 1.9875C12.125 2.6 12.6094 3.31563 12.9656 4.13438C13.3219 4.95312 13.5 5.825 13.5 6.75C13.5 7.55 13.3688 8.30625 13.1063 9.01875C12.8438 9.73125 12.4813 10.3813 12.0188 10.9688L14.475 13.425C14.625 13.575 14.6969 13.75 14.6906 13.95C14.6844 14.15 14.6063 14.325 14.4563 14.475C14.3063 14.6125 14.1313 14.6813 13.9313 14.6813C13.7313 14.6813 13.5563 14.6125 13.4063 14.475L10.95 12.0375C10.3625 12.5 9.7125 12.8594 9 13.1156C8.2875 13.3719 7.5375 13.5 6.75 13.5Z" fill="#414167" />
                                      </svg>
                                      Process this Doc
                                    </button>
                                  );
                                }
                                return (
                                  <Space size="middle" style={{ padding: "4px 8px" }}>
                                    {genActionBtn}
                                    <button
                                      onClick={() => !isSelected && handleOpenModal(record.document)}
                                      className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected ? 'text-gray-300 cursor-not-allowed opacity-60' : 'text-gray-500 hover:text-[#5C53C0] cursor-pointer'}`}
                                      title="View"
                                      disabled={isSelected}
                                    >
                                      <Eye color="#3C3394" width={16} height={16} />
                                    </button>
                                    <button
                                      onClick={() => !isSelected && handleDownloadDocument(record.document.file_url, record.document.id, record.document.file_name)}
                                      className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected || downloadingDocId === record.document.id ? 'text-gray-300 cursor-not-allowed opacity-60' : 'text-gray-500 hover:text-[#5C53C0] cursor-pointer'}`}
                                      title="Download"
                                      disabled={isSelected || downloadingDocId === record.document.id}
                                    >
                                      <Download color='#3C3394' width={16} height={16} />
                                    </button>
                                    {currentActiveWorkspace?.owner === localStorage.getItem('user_id') && !showGeneratedDeleted && (
                                      <Popconfirm
                                        title="Are you sure you want to delete this document?"
                                        description="Once deleted, it will be permanently removed from the knowledge base and cannot be referenced afterwards."
                                        onConfirm={() => handleDeleteDocument(record.document.id)}
                                        okText="Yes"
                                        cancelText="No"
                                        okButtonProps={{ danger: true }}
                                        placement="left"
                                        styles={{ root: { width: 350 } }}
                                        disabled={isSelected}
                                      >
                                        <button
                                          className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected || deletingDocId === record.document.id ? 'text-gray-300 cursor-not-allowed opacity-60 pointer-events-none' : 'text-gray-500 hover:text-red-500 cursor-pointer'}`}
                                          title="Delete"
                                          disabled={isSelected || deletingDocId === record.document.id}
                                        >
                                          <Trash2 color='#3C3394' width={16} height={16} />
                                        </button>
                                      </Popconfirm>
                                    )}
                                  </Space>
                                );
                              }}
                            />}
                          </Table>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Uploaded Documents Table */}
          {activeTab !== 'generated' && (
            <Table
              loading={workspaceDocuments?.loading}
              rowSelection={docView !== 'active' ? undefined : rowSelection}
              dataSource={paginatedDocuments.map((document, index) => ({
                key: document.id || index,
                sno: startIndex + index + 1,
                fileName: document.file_name,
                sharedBy: document.created_by || 'System',
                dateShared: formatDate(document.created_at || document.updated_at),
                archiveIn: document.archive_in?.label || '—',
                deletedBy: document.deleted_by || 'N/A',
                deletedAt: formatDate(document.deleted_at),
                document: document
              }))}
              pagination={false}
              size="small"
              locale={{
                emptyText: (
                  <div className="py-12 text-center text-gray-500">
                    {searchQuery ? 'No files match your search criteria' : 'No documents found in this workspace'}
                  </div>
                )
              }}
              className="
              [&_.ant-table-tbody>tr>td]:border-[#DEE4EE]
              [&_.ant-table-thead>tr>th]:border-none
              [&_.ant-table-thead>tr>th]:border-r-0
              [&_.ant-table-thead>tr>th]:border-l-0
              [&_.ant-table-tbody>tr:last-child>td]:border-b-0
              [&_.ant-table-tbody>tr:last-child>td:first-child]:rounded-bl-2xl
              [&_.ant-table-tbody>tr:last-child>td:last-child]:rounded-br-2xl
              [&_.ant-table-tbody>tr:last-child]:rounded-b-2xl
              [&_.ant-table-tbody]:rounded-b-2xl
              overflow-hidden
              [&_.ant-table-body::-webkit-scrollbar]:h-1.5
              [&_.ant-table-body::-webkit-scrollbar-thumb]:bg-gray-300
              [&_.ant-table-body::-webkit-scrollbar-thumb]:rounded-full
              [&_.ant-table-body::-webkit-scrollbar-track]:bg-transparent
            "
              scroll={{ x: 800 }}
              components={tableComponents}
            >

              <Table.Column
                title="S.No"
                dataIndex="sno"
                key="sno"
                width={70}
                render={(sno) => (
                  <div style={{ fontWeight: 500, color: "#3C3B69", padding: "8px 16px", textAlign: "center" }}>
                    {sno}
                  </div>
                )}
              />
              <Table.Column
                title="File Name"
                dataIndex="fileName"
                key="fileName"
                width={160}
                render={(fileName) => (
                  <Tooltip title={fileName} placement="topLeft">
                    <div style={{ fontWeight: 500, color: "#3C3B69", padding: "8px 16px", cursor: "default" }}>
                      {truncateMiddle(fileName)}
                    </div>
                  </Tooltip>
                )}
              />
              <Table.Column
                title="Shared by"
                dataIndex="sharedBy"
                key="sharedBy"
                width={180}
                render={(sharedBy) => (
                  <div style={{ fontWeight: 500, color: "#2E2E49", padding: "8px 16px" }}>
                    {sharedBy}
                  </div>
                )}
              />
              <Table.Column
                title="Date & Time Shared"
                dataIndex="dateShared"
                key="dateShared"
                width={200}
                render={(dateShared) => (
                  <div style={{ fontWeight: 500, color: "#26215B", padding: "8px 16px" }}>
                    {dateShared}
                  </div>
                )}
              />
              {docView === 'active' && (
                <Table.Column
                  title="Days remaining to Archive"
                  dataIndex="archiveIn"
                  key="archiveIn"
                  width={220}
                  render={(val) => (
                    <div style={{ fontWeight: 500, color: "#26215B", padding: "8px 16px" }}>
                      {val}
                    </div>
                  )}
                />
              )}
              {docView === 'deleted' && (
                <>
                  <Table.Column
                    title="Deleted By"
                    dataIndex="deletedBy"
                    key="deletedBy"
                    width={180}
                    render={(text) => (
                      <div style={{ fontWeight: 500, color: "#2E2E49", padding: "8px 16px" }}>
                        {text}
                      </div>
                    )}
                  />
                  <Table.Column
                    title="Deleted At"
                    dataIndex="deletedAt"
                    key="deletedAt"
                    width={200}
                    render={(text) => (
                      <div style={{ fontWeight: 500, color: "#26215B", padding: "8px 16px" }}>
                        {text}
                      </div>
                    )}
                  />
                </>
              )}
              {docView === 'active' && (
                <Table.Column
                  title="Status"
                  key="embeddingStatus"
                  width={160}
                  render={(_, record) => (
                    <div style={{ padding: "8px 16px" }}>
                      {record.document.embedding_completed ? (
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                          Processed
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                          Not Processed
                        </span>
                      )}
                    </div>
                  )}
                />
              )}
              {docView === 'embedding_archived' && (
                <Table.Column
                  title='Actions'
                  key='embeddingArchivedActions'
                  width={120}
                  render={(_, record) => (
                    <Space size='middle' style={{ padding: '8px 16px' }}>
                      <Tooltip title='View'>
                        <button
                          onClick={() => handleOpenModal(record.document)}
                          disabled={loadingDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {loadingDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <Eye size={16} />}
                        </button>
                      </Tooltip>
                      <Tooltip title='Download'>
                        <button
                          onClick={() => handleDownloadDocument(record.document.file_url, record.document.id, record.document.file_name)}
                          disabled={downloadingDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {downloadingDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <Download size={16} />}
                        </button>
                      </Tooltip>
                      <Tooltip title='Restore Embedding'>
                        <button
                          onClick={() => handleRestoreEmbedding(record.document.id)}
                          disabled={restoringEmbeddingDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {restoringEmbeddingDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <RotateCcw size={16} />}
                        </button>
                      </Tooltip>
                    </Space>
                  )}
                />
              )}
              {docView === 's3_archived' && (
                <Table.Column
                  title='Actions'
                  key='s3ArchivedActions'
                  width={120}
                  render={(_, record) => (
                    <Space size='middle' style={{ padding: '8px 16px' }}>
                      <Tooltip title='View'>
                        <button
                          onClick={() => handleOpenModal(record.document)}
                          disabled={loadingDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {loadingDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <Eye size={16} />}
                        </button>
                      </Tooltip>
                      <Tooltip title='Download'>
                        <button
                          onClick={() => handleDownloadDocument(record.document.file_url, record.document.id, record.document.file_name)}
                          disabled={downloadingDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {downloadingDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <Download size={16} />}
                        </button>
                      </Tooltip>
                      <Tooltip title='Restore'>
                        <button
                          onClick={() => handleRestoreS3(record.document.id)}
                          disabled={restoringDocId === record.document.id}
                          className='p-0 h-auto border-none shadow-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                          {restoringDocId === record.document.id
                            ? <Loader2 size={16} className='animate-spin' />
                            : <RotateCcw size={16} />}
                        </button>
                      </Tooltip>
                    </Space>
                  )}
                />
              )}
              {docView === 'active' && (
                <Table.Column
                  title={
                    selectedDocIds.length > 0 ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleReferAllSelectedUploaded}
                          className="flex items-center gap-1.5 px-3 py-1 bg-[#5C53C0] text-white rounded-full text-xs font-medium whitespace-nowrap hover:bg-[#4a42a8] transition-colors"
                        >
                          <svg width="14" height="14" viewBox="0 0 15 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1.5 1.5V6.01875V6V13.5V1.5ZM3.75 9H5.25C5.4625 9 5.64062 8.92813 5.78438 8.78438C5.92813 8.64062 6 8.4625 6 8.25C6 8.0375 5.92813 7.85938 5.78438 7.71563C5.64062 7.57188 5.4625 7.5 5.25 7.5H3.75C3.5375 7.5 3.35938 7.57188 3.21563 7.71563C3.07188 7.85938 3 8.0375 3 8.25C3 8.4625 3.07188 8.64062 3.21563 8.78438C3.35938 8.92813 3.5375 9 3.75 9ZM3.75 12H4.5C4.7125 12 4.89062 11.9281 5.03438 11.7844C5.17813 11.6406 5.25 11.4625 5.25 11.25C5.25 11.0375 5.17813 10.8594 5.03438 10.7156C4.89062 10.5719 4.7125 10.5 4.5 10.5H3.75C3.5375 10.5 3.35938 10.5719 3.21563 10.7156C3.07188 10.8594 3 11.0375 3 11.25C3 11.4625 3.07188 11.6406 3.21563 11.7844C3.35938 11.9281 3.5375 12 3.75 12ZM1.5 15C1.0875 15 0.734375 14.8531 0.440625 14.5594C0.146875 14.2656 0 13.9125 0 13.5V1.5C0 1.0875 0.146875 0.734375 0.440625 0.440625C0.734375 0.146875 1.0875 0 1.5 0H6.88125C7.08125 0 7.27188 0.0375 7.45313 0.1125C7.63438 0.1875 7.79375 0.29375 7.93125 0.43125L11.5688 4.06875C11.7063 4.20625 11.8125 4.36563 11.8875 4.54688C11.9625 4.72813 12 4.91875 12 5.11875V5.64375C12 5.85625 11.9281 6.03125 11.7844 6.16875C11.6406 6.30625 11.4625 6.375 11.25 6.375C11.0375 6.375 10.8594 6.30313 10.7156 6.15938C10.5719 6.01563 10.5 5.8375 10.5 5.625V5.25H7.5C7.2875 5.25 7.10938 5.17813 6.96563 5.03438C6.82188 4.89062 6.75 4.7125 6.75 4.5V1.5H1.5V13.5H5.625C5.8375 13.5 6.01563 13.5719 6.15938 13.7156C6.30313 13.8594 6.375 14.0375 6.375 14.25C6.375 14.4625 6.30313 14.6406 6.15938 14.7844C6.01563 14.9281 5.8375 15 5.625 15H1.5ZM10.125 12.75C10.65 12.75 11.0938 12.5688 11.4563 12.2063C11.8188 11.8438 12 11.4 12 10.875C12 10.35 11.8188 9.90625 11.4563 9.54375C11.0938 9.18125 10.65 9 10.125 9C9.6 9 9.15625 9.18125 8.79375 9.54375C8.43125 9.90625 8.25 10.35 8.25 10.875C8.25 11.4 8.43125 11.8438 8.79375 12.2063C9.15625 12.5688 9.6 12.75 10.125 12.75ZM14.475 15.225C14.3375 15.3625 14.1625 15.4313 13.95 15.4313C13.7375 15.4313 13.5625 15.3625 13.425 15.225L11.925 13.725C11.6625 13.9 11.3781 14.0313 11.0719 14.1188C10.7656 14.2063 10.45 14.25 10.125 14.25C9.1875 14.25 8.39062 13.9219 7.73438 13.2656C7.07813 12.6094 6.75 11.8125 6.75 10.875C6.75 9.9375 7.07813 9.14062 7.73438 8.48438C8.39062 7.82813 9.1875 7.5 10.125 7.5C11.0625 7.5 11.8594 7.82813 12.5156 8.48438C13.1719 9.14062 13.5 9.9375 13.5 10.875C13.5 11.2 13.4563 11.5156 13.3688 11.8219C13.2813 12.1281 13.15 12.4125 12.975 12.675L14.475 14.175C14.6125 14.3125 14.6813 14.4875 14.6813 14.7C14.6813 14.9125 14.6125 15.0875 14.475 15.225Z" fill="white" />
                          </svg>
                          Refer all Selected
                        </button>
                        {currentActiveWorkspace?.owner === localStorage.getItem('user_id') && (
                          <Popconfirm
                            title="Delete Selected Documents"
                            description="Are you sure you want to delete these documents? Once deleted, they will be permanently removed from the knowledge base, and you will no longer be able to use them for RAG or as a reference."
                            onConfirm={handleDeleteMultipleDocuments}
                            okText="Yes"
                            cancelText="No"
                            styles={{ root: { width: 350 } }}
                            okButtonProps={{ danger: true, loading: isDeletingMultiple }}
                          >
                            <button className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-full transition-colors text-xs font-medium whitespace-nowrap">
                              <Trash2
                                className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </Popconfirm>
                        )}
                      </div>
                    ) : 'Actions'
                  }
                  key="actions"
                  width={280}
                  render={(_, record) => {
                    const isSelected = selectedDocIds.includes(record.key);
                    const embeddingInfo = getEmbeddingStatus(record.document.file_url);
                    const isProcessing = embeddingInfo && ['started', 'in_progress', 'processing'].includes(embeddingInfo.status);
                    let uploadedActionBtn;
                    if (isProcessing) {
                      uploadedActionBtn = (
                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-[#DEE4EE] bg-[#F1F0FF] text-[#3C3B69] text-[10px] font-medium whitespace-nowrap">
                          <Loader2 size={12} className="animate-spin text-[#3C3B69]" />
                          Processing...
                        </span>
                      );
                    } else if (record.document.embedding_completed) {
                      uploadedActionBtn = (
                        <button
                          onClick={() => !isSelected && deletingDocId !== record.document.id && onAddReference?.(record.document)}
                          disabled={isSelected || deletingDocId === record.document.id}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-medium whitespace-nowrap transition-colors ${isSelected || deletingDocId === record.document.id ? 'border-gray-200 text-gray-300 cursor-not-allowed opacity-60' : 'border-[#DEE4EE] text-[#414167] hover:bg-[#EAE8FF] cursor-pointer'}`}
                        >
                                <svg width="15" height="16" viewBox="0 0 15 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                  <path d="M1.5 1.5V6.01875V6V13.5V1.5ZM3.75 9H5.25C5.4625 9 5.64062 8.92813 5.78438 8.78438C5.92813 8.64062 6 8.4625 6 8.25C6 8.0375 5.92813 7.85938 5.78438 7.71563C5.64062 7.57188 5.4625 7.5 5.25 7.5H3.75C3.5375 7.5 3.35938 7.57188 3.21563 7.71563C3.07188 7.85938 3 8.0375 3 8.25C3 8.4625 3.07188 8.64062 3.21563 8.78438C3.35938 8.92813 3.5375 9 3.75 9ZM3.75 12H4.5C4.7125 12 4.89062 11.9281 5.03438 11.7844C5.17813 11.6406 5.25 11.4625 5.25 11.25C5.25 11.0375 5.17813 10.8594 5.03438 10.7156C4.89062 10.5719 4.7125 10.5 4.5 10.5H3.75C3.5375 10.5 3.35938 10.5719 3.21563 10.7156C3.07188 10.8594 3 11.0375 3 11.25C3 11.4625 3.07188 11.6406 3.21563 11.7844C3.35938 11.9281 3.5375 12 3.75 12ZM1.5 15C1.0875 15 0.734375 14.8531 0.440625 14.5594C0.146875 14.2656 0 13.9125 0 13.5V1.5C0 1.0875 0.146875 0.734375 0.440625 0.440625C0.734375 0.146875 1.0875 0 1.5 0H6.88125C7.08125 0 7.27188 0.0375 7.45313 0.1125C7.63438 0.1875 7.79375 0.29375 7.93125 0.43125L11.5688 4.06875C11.7063 4.20625 11.8125 4.36563 11.8875 4.54688C11.9625 4.72813 12 4.91875 12 5.11875V5.64375C12 5.85625 11.9281 6.03125 11.7844 6.16875C11.6406 6.30625 11.4625 6.375 11.25 6.375C11.0375 6.375 10.8594 6.30313 10.7156 6.15938C10.5719 6.01563 10.5 5.8375 10.5 5.625V5.25H7.5C7.2875 5.25 7.10938 5.17813 6.96563 5.03438C6.82188 4.89062 6.75 4.7125 6.75 4.5V1.5H1.5V13.5H5.625C5.8375 13.5 6.01563 13.5719 6.15938 13.7156C6.30313 13.8594 6.375 14.0375 6.375 14.25C6.375 14.4625 6.30313 14.6406 6.15938 14.7844C6.01563 14.9281 5.8375 15 5.625 15H1.5ZM10.125 12.75C10.65 12.75 11.0938 12.5688 11.4563 12.2063C11.8188 11.8438 12 11.4 12 10.875C12 10.35 11.8188 9.90625 11.4563 9.54375C11.0938 9.18125 10.65 9 10.125 9C9.6 9 9.15625 9.18125 8.79375 9.54375C8.43125 9.90625 8.25 10.35 8.25 10.875C8.25 11.4 8.43125 11.8438 8.79375 12.2063C9.15625 12.5688 9.6 12.75 10.125 12.75ZM14.475 15.225C14.3375 15.3625 14.1625 15.4313 13.95 15.4313C13.7375 15.4313 13.5625 15.3625 13.425 15.225L11.925 13.725C11.6625 13.9 11.3781 14.0313 11.0719 14.1188C10.7656 14.2063 10.45 14.25 10.125 14.25C9.1875 14.25 8.39062 13.9219 7.73438 13.2656C7.07813 12.6094 6.75 11.8125 6.75 10.875C6.75 9.9375 7.07813 9.14062 7.73438 8.48438C8.39062 7.82813 9.1875 7.5 10.125 7.5C11.0625 7.5 11.8594 7.82813 12.5156 8.48438C13.1719 9.14062 13.5 9.9375 13.5 10.875C13.5 11.2 13.4563 11.5156 13.3688 11.8219C13.2813 12.1281 13.15 12.4125 12.975 12.675L14.475 14.175C14.6125 14.3125 14.6813 14.4875 14.6813 14.7C14.6813 14.9125 14.6125 15.0875 14.475 15.225Z" fill="currentColor" />
                                </svg>
                                Refer this Document
                              </button>
                      );
                    } else {
                      uploadedActionBtn = (
                        <button
                          onClick={() => !isSelected && handleRetryEmbedding(record.document.id)}
                          disabled={isSelected}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-medium whitespace-nowrap transition-colors ${isSelected ? 'border-gray-200 text-gray-300 cursor-not-allowed opacity-60' : 'border-[#DEE4EE] text-[#414167] hover:bg-[#EAE8FF] cursor-pointer'}`}
                        >
                          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M6.75 12C8.2 12 9.4375 11.4906 10.4625 10.4719C11.4875 9.45312 12 8.2125 12 6.75C12 5.3 11.4875 4.0625 10.4625 3.0375C9.4375 2.0125 8.2 1.5 6.75 1.5C5.2875 1.5 4.04688 2.0125 3.02813 3.0375C2.00938 4.0625 1.5 5.3 1.5 6.75C1.5 8.2125 2.00938 9.45312 3.02813 10.4719C4.04688 11.4906 5.2875 12 6.75 12ZM6.75 9.75C5.85 9.75 5.01562 9.50938 4.24688 9.02813C3.47813 8.54688 2.875 7.90625 2.4375 7.10625C2.375 6.99375 2.34375 6.875 2.34375 6.75C2.34375 6.625 2.375 6.50625 2.4375 6.39375C2.875 5.59375 3.47813 4.95312 4.24688 4.47188C5.01562 3.99063 5.85 3.75 6.75 3.75C7.65 3.75 8.48125 3.99375 9.24375 4.48125C10.0063 4.96875 10.6063 5.60625 11.0438 6.39375C11.1063 6.50625 11.1375 6.625 11.1375 6.75C11.1375 6.875 11.1063 6.99375 11.0438 7.10625C10.6063 7.90625 10.0063 8.54688 9.24375 9.02813C8.48125 9.50938 7.65 9.75 6.75 9.75ZM6.75 8.625C7.4375 8.625 8.06875 8.45938 8.64375 8.12813C9.21875 7.79688 9.66875 7.3375 9.99375 6.75C9.66875 6.175 9.21875 5.71875 8.64375 5.38125C8.06875 5.04375 7.4375 4.875 6.75 4.875C6.05 4.875 5.4125 5.04375 4.8375 5.38125C4.2625 5.71875 3.8125 6.175 3.4875 6.75C3.8125 7.3375 4.2625 7.79688 4.8375 8.12813C5.4125 8.45938 6.05 8.625 6.75 8.625ZM6.75 7.875C7.0625 7.875 7.32813 7.76875 7.54688 7.55625C7.76563 7.34375 7.875 7.075 7.875 6.75C7.875 6.4375 7.76563 6.17188 7.54688 5.95312C7.32813 5.73438 7.0625 5.625 6.75 5.625C6.425 5.625 6.15625 5.73438 5.94375 5.95312C5.73125 6.17188 5.625 6.4375 5.625 6.75C5.625 7.075 5.73125 7.34375 5.94375 7.55625C6.15625 7.76875 6.425 7.875 6.75 7.875ZM6.75 13.5C5.8125 13.5 4.93438 13.3219 4.11563 12.9656C3.29688 12.6094 2.58438 12.1281 1.97813 11.5219C1.37188 10.9156 0.890625 10.2031 0.534375 9.38438C0.178125 8.56563 0 7.6875 0 6.75C0 5.825 0.178125 4.95312 0.534375 4.13438C0.890625 3.31563 1.37188 2.6 1.97813 1.9875C2.58438 1.375 3.29688 0.890625 4.11563 0.534375C4.93438 0.178125 5.8125 0 6.75 0C7.675 0 8.54688 0.178125 9.36563 0.534375C10.1844 0.890625 10.9 1.375 11.5125 1.9875C12.125 2.6 12.6094 3.31563 12.9656 4.13438C13.3219 4.95312 13.5 5.825 13.5 6.75C13.5 7.55 13.3688 8.30625 13.1063 9.01875C12.8438 9.73125 12.4813 10.3813 12.0188 10.9688L14.475 13.425C14.625 13.575 14.6969 13.75 14.6906 13.95C14.6844 14.15 14.6063 14.325 14.4563 14.475C14.3063 14.6125 14.1313 14.6813 13.9313 14.6813C13.7313 14.6813 13.5563 14.6125 13.4063 14.475L10.95 12.0375C10.3625 12.5 9.7125 12.8594 9 13.1156C8.2875 13.3719 7.5375 13.5 6.75 13.5Z" fill="#414167" />
                          </svg>
                          Process this Doc
                        </button>
                      );
                    }
                    return (
                      <Space size="middle" style={{ padding: "8px 16px" }}>
                        {uploadedActionBtn}
                        <button
                          onClick={() => !isSelected && handleOpenModal(record.document)}
                          className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected || loadingDocId === record.document.id ? 'text-gray-300 cursor-not-allowed opacity-60' : 'text-gray-500 hover:text-[#5C53C0] cursor-pointer'}`}
                          title="View"
                          disabled={isSelected || loadingDocId === record.document.id}
                        >
                          {loadingDocId === record.document.id ? (
                            <Loader2 className="animate-spin text-[#5C53C0]" width={16} height={16} />
                          ) : (
                            <Eye color='#3C3394' width={16} height={16} />
                          )}
                        </button>
                        <button
                          onClick={() => !isSelected && handleDownloadDocument(record.document.file_url, record.document.id, record.document.file_name)}
                          className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected || downloadingDocId === record.document.id ? 'text-gray-300 cursor-not-allowed opacity-60' : 'text-gray-500 hover:text-[#5C53C0] cursor-pointer'}`}
                          title="Download"
                          disabled={isSelected || downloadingDocId === record.document.id}
                        >
                          <Download color='#3C3394' width={16} height={16} />
                        </button>
                        {currentActiveWorkspace?.owner === localStorage.getItem('user_id') && (
                          <Popconfirm
                            title="Are you sure you want to delete this document?"
                            description="Once deleted, it will be permanently removed from the knowledge base and cannot be referenced afterwards."
                            onConfirm={() => handleDeleteDocument(record.document.id)}
                            okText="Yes"
                            cancelText="No"
                            okButtonProps={{ danger: true }}
                            placement="left"
                            styles={{ root: { width: 350 } }}
                            disabled={isSelected}
                          >
                            <button
                              className={`p-0 h-auto border-none shadow-none bg-transparent ${isSelected || deletingDocId === record.document.id ? 'text-gray-300 cursor-not-allowed opacity-60 pointer-events-none' : 'text-gray-500 hover:text-red-500 cursor-pointer'}`}
                              title="Delete"
                              disabled={isSelected || deletingDocId === record.document.id}
                            >
                              <Trash2 color='#3C3394' width={16} height={16} />
                            </button>
                          </Popconfirm>
                        )}
                      </Space>
                    );
                  }}
                />
              )}
            </Table>
          )}

        </div>
      </div>

      {/* Pagination */}
      <CustomPagination
        current={currentPage}
        total={filteredDocuments.length}
        pageSize={itemsPerPage}
        onChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        showSizeChanger={true}
        pageSizeOptions={['5', '10', '15', '20']}
        loading={loadingDocId || downloadingDocId}
      />



      {/* Upload Modal */}
      {
        showUploadModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-3 pb-0 ">
                <h3 className="text-lg font-semibold text-gray-900">Upload Files</h3>
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setDroppedFiles([]); // Clear dropped files on close
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="px-3 py-2">
                <UploadKnowledgeBaseButton
                  droppedFiles={droppedFiles}
                  onClose={() => {
                    setShowUploadModal(false);
                    setDroppedFiles([]);
                  }}
                />
              </div>

            </div>
          </div>
        )
      }
    </section>
  );
};

CurrentWorkspaceKnowledgeList.propTypes = {
  onAddReference: PropTypes.func,
};

export default CurrentWorkspaceKnowledgeList;