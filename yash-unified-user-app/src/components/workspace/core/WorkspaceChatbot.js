import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { v4 as uuidv4 } from 'uuid'
import { message as antdMessage, Tooltip, Input, Tabs } from 'antd'
import {
  SendHorizonal,
  Bot,
  Loader2,
  Copy,
  PanelRightOpen,
  AlertCircle,
  Sparkle
} from 'lucide-react'
import { toBlob } from 'html-to-image'

import {
  CloseOutlined,
  CheckCircleFilled,
  WarningFilled,
  PaperClipOutlined
} from "@ant-design/icons";
import { SkeletonUtility } from '../../../utils/skeleton/SkeletonUtility'
import {
  getWorkspaceConverstionsBySessionId,
  fetchListOfSessionByWorkspace,
  uploadLocalKnowledgeBase,
  fetchActivityThread
} from '../../../redux/features/workspace/workspaceActions'
import {
  setCurrentActiveWorkspaceSession,
  setWorkspaceNewConversations,
  setNewWorkspaceConversation,
  setLoadingForWorkspaceSession,
  updateWorkspaceSessionPendingState
} from '../../../redux/features/workspace/workspaceSlice'
import { unwrapResult } from '@reduxjs/toolkit'
import { getTokenUsageByTeam, createSupportTicket, promptEnhancer } from '../../../redux/features/chat/chatActions'
import {
  clearAgentResponsesNotificationsForSession,
  clearAgentEventsNotificationsForSession,
  fetchAgentNotifications
} from '../../../redux/features/notifications/notificationsSlice'
import { dispatchMaintenanceEvent } from '../../../utils/maintenanceHelper'
import { URL, SHOW_RESPONSE_METRICS, resolveFileType, ALLOWED_FILE_ACCEPT, ALLOWED_FILE_MIME_TYPES } from '../../../utils/constants'
import ActivityThread from '../panels/ActivityThread'
import LiveMode from '../panels/LiveMode'
import WorkspaceLoadingIndicator from '../ui/WorkspaceLoadingIndicator'
import WorkspaceMessageItem from '../ui/WorkspaceMessageItem'

import websocketService from '../../../utils/websocketService'
import ThinkingIndicator from '../../chats/components/message/ThinkingIndicator'
import ReportIssueButton from '../../chats/components/utility/ReportIssueButton';
import {
  calculateFileHash,
  generatePresignedUrlsForUpload,
  uploadFileToS3
} from '../../../utils/fileUploadHelper'
import {
  safeCopyToClipboard,
  formatFileSize,
  formatResponseTime,
  formatTimestamp,
  safeFormatTimestamp
} from '../../../utils/chatUtils'
import { postService, putService } from '../../../Services'
import PropTypes from 'prop-types'
import LiveCounter from '../../chats/components/message/LiveCounter'
import { mascotFaceUrl, logoAnimatedUrl } from '../../../utils/brandAssets'

const ENABLE_DOWNVOTE_SCREENSHOT = false

const NiaMascot_face = globalThis.location.origin + mascotFaceUrl
const nia_logo_animated = globalThis.location.origin + logoAnimatedUrl

const { TextArea } = Input;



const useWorkspaceFeedback = (messages, currentActiveWorkspaceAgent, currentActiveTeams, currentActiveWorkspace, dispatch) => {
  const [localVotes, setLocalVotes] = useState({});
  const [feedbackState, setFeedbackState] = useState({});
  const [isFeedbackSubmitting, setIsFeedbackSubmitting] = useState({})

  const handleVote = async (messageId, vote, feedback = '', selectedOptions = []) => {
    setLocalVotes(prev => ({ ...prev, [messageId]: vote }));
    try {
      const finalFeedback = [...selectedOptions, ...(feedback.trim() ? [feedback.trim()] : [])].join(', ');
      await putService(`${URL}/messages/${messageId}/feedback`, {
        vote,
        feedback: finalFeedback,
        updated_by: 'user'
      });
      antdMessage.success('Thank you for your feedback!');
    } catch (error) {
      console.error('Feedback submission error:', error);
      antdMessage.error('Error submitting feedback');
    }
  };

  const handleThumbsDown = async (messageId) => {
    setLocalVotes(prev => ({ ...prev, [messageId]: 'down' }))

    // --- Screenshot Logic (controlled by ENABLE_DOWNVOTE_SCREENSHOT flag) ---
    if (ENABLE_DOWNVOTE_SCREENSHOT) {
      try {
        const elementToCapture = document.body;
        if (elementToCapture) {
          const fetchWithRetry = async (retries = 3) => {
            for (let i = 0; i < retries; i++) {
              try {
                const b = await toBlob(elementToCapture, {
                  backgroundColor: '#ffffff',
                  pixelRatio: 1,
                  skipFonts: true,
                  cacheBust: true,
                  width: document.documentElement.clientWidth,
                  height: document.documentElement.clientHeight,
                  canvasWidth: document.documentElement.clientWidth,
                  canvasHeight: document.documentElement.clientHeight,
                  filter: (node) => {
                    const tag = node.tagName;
                    if (tag === 'IFRAME' || tag === 'SCRIPT') return false;
                    if (tag === 'IMG' && (node.classList?.contains('w-3') || !node.src)) return false;
                    return true;
                  }
                });
                if (b) return b;
              } catch (err) {
                console.warn(`[Workspace Feedback] Capture attempt ${i + 1} failed:`, err);
                if (i === retries - 1) throw err;
                await new Promise(res => setTimeout(res, 500));
              }
            }
          };

          const blob = await fetchWithRetry();

          if (blob) {
            const userName = localStorage.getItem('user_name') || 'User';
            const agentName = currentActiveWorkspaceAgent?.agent_name || 'Agent';
            const timestamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
            const safeName = `screenshot_workspace_downvote_${userName}_${agentName}_${timestamp}.png`.replaceAll(/[^a-zA-Z0-9._-]/g, '_');
            const file = new File([blob], safeName, { type: 'image/png' });

            setFeedbackState(prev => ({
              ...prev,
              [messageId]: {
                ...prev[messageId],
                showForm: true,
                feedback: '',
                selectedOptions: [],
                screenshot: file
              }
            }))
            return;
          }
        }
      } catch (err) {
        console.error("Workspace thumbs down screenshot failed:", err);
      }
    }

    setFeedbackState(prev => ({
      ...prev,
      [messageId]: { ...prev[messageId], showForm: true, feedback: '', selectedOptions: [] }
    }))

    // Scroll the feedback form into view
    setTimeout(() => {
      const feedbackForm = document.querySelector(`[data-feedback-form="${messageId}"]`)
      if (feedbackForm) {
        feedbackForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }, 100)
  }

  const handleFeedbackSubmit = async messageId => {
    const { feedback, selectedOptions, screenshot } = feedbackState[messageId] || { feedback: '', selectedOptions: [] }

    if (!feedback.trim() && selectedOptions.length === 0) {
      antdMessage.warning('Please select an option or provide feedback')
      return
    }
    setIsFeedbackSubmitting(prev => ({ ...prev, [messageId]: true }))

    try {
      // --- Process Support Ticket with stored Screenshot ---
      const userId = localStorage.getItem("user_id") || localStorage.getItem("user_email");
      if (screenshot && userId) {
        let supportDocuments = [];
        try {
          const presignedDocs = await generatePresignedUrlsForUpload([screenshot]);
          if (presignedDocs?.length > 0) {
            const fileUrl = await uploadFileToS3(screenshot, presignedDocs[0]);
            supportDocuments.push({
              file_name: screenshot.name,
              file_type: screenshot.type,
              file_url: fileUrl,
              file_size: formatFileSizeNumber(screenshot.size),
            });
          }

          const msg = messages.find(m => m.id === messageId);
          const text = msg?.text || '';

          const payload = {
            user_id: userId,
            title: `Bot Response Issue - Workspace Downvote - ${currentActiveWorkspaceAgent?.agent_name || 'N/A'}`,
            subject_id: 10,
            description: `Reported Message ID: ${messageId}\n\nMessage Content:\n${text ? text.substring(0, 2000) : 'No content'}\n\nAgent: ${currentActiveWorkspaceAgent?.agent_name || 'N/A'}\nTeam: ${currentActiveTeams?.team_name || 'N/A'}\nWorkspace: ${currentActiveWorkspace?.name || 'N/A'}\nCategory: Bot Downvote`,
            status: "open",
            priority: "medium",
            type: "issue",
            agent: currentActiveWorkspaceAgent?.agent_name || "N/A",
            support_documents: supportDocuments,
          };
          await dispatch(createSupportTicket(payload)).unwrap();
          console.log("Support ticket created on feedback submission (workspace)");
        } catch (err) {
          console.error("Failed to process workspace ticket on submission:", err);
        }
      }

      // --- Submit Vote & Feedback ---
      await handleVote(messageId, 'down', feedback, selectedOptions)

      setFeedbackState(prev => {
        const updated = { ...prev }
        delete updated[messageId]
        return updated
      })
    } catch (err) {
      console.error("Workspace feedback submission failed:", err);
    } finally {
      setIsFeedbackSubmitting(prev => {
        const updated = { ...prev }
        delete updated[messageId]
        return updated
      })
    }
  }

  const handleFeedbackCancel = (messageId) => {
    setLocalVotes(prev => { const updated = { ...prev }; delete updated[messageId]; return updated; });
    setFeedbackState(prev => { const updated = { ...prev }; delete updated[messageId]; return updated; });
  };

  const updateFeedbackText = (messageId, text) => {
    setFeedbackState(prev => ({ ...prev, [messageId]: { ...prev[messageId], feedback: text } }));
  };

  const handleOptionChange = (messageId, option, checked) => {
    setFeedbackState(prev => ({
      ...prev,
      [messageId]: {
        ...prev[messageId],
        selectedOptions: checked
          ? [...(prev[messageId]?.selectedOptions || []), option]
          : (prev[messageId]?.selectedOptions || []).filter(opt => opt !== option)
      }
    }));
  };

  return {
    localVotes,
    feedbackState,
    handleVote,
    handleThumbsDown,
    handleFeedbackSubmit,
    handleFeedbackCancel,
    updateFeedbackText,
    handleOptionChange,
    isFeedbackSubmitting
  };
};

const generatePresignedUrlsForSupport = async (files) => {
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

const uploadSupportFileToS3 = async (file, presignedDoc) => {
  if (presignedDoc.fields) {
    const formData = new FormData();
    Object.entries(presignedDoc.fields).forEach(([key, value]) => {
      formData.append(key, value);
    });
    formData.append("file", file);

    const response = await fetch(presignedDoc.url, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) throw new Error("S3 POST upload failed");
    return presignedDoc.url.replace(/\/$/, "") + "/" + presignedDoc.fields.key;
  } else if (presignedDoc.url) {
    const response = await fetch(presignedDoc.url, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
    if (!response.ok) throw new Error("S3 PUT upload failed");
    return presignedDoc.url.split("?")[0];
  }
  throw new Error("Invalid presignedDoc format");
};

const formatFileSizeNumber = (bytes) => {
  if (bytes === 0) return "0B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + sizes[i];
};

function processDocumentData(documentData, currentAttached) {
  const document = documentData.entity || documentData;
  const documentEntityId = document.id;
  const documentS3Key = document.s3_key || document.file_url || documentData.file_url;

  const isAlreadyAttached = currentAttached.some(doc => {
    if (documentEntityId && doc.entityId === documentEntityId) return true;
    if (!documentEntityId && documentS3Key && (doc.fileKey === documentS3Key || doc.fileUrl === documentS3Key)) return true;
    return false;
  });

  if (isAlreadyAttached) {
    const docId = documentEntityId || documentS3Key;
    const fileName = document.file_name || documentData.file_name || document.fileName;
    return { alreadyAttached: true, docId, fileName };
  }

  const isActivityReference = !!(documentData.entity || documentData._isAttachment === false || (documentEntityId && !documentData._isAttachment));
  let source;
  if (documentData._isAttachment === true) {
    source = 'attachment';
  } else {
    source = isActivityReference ? 'activity' : 'attachment';
  }

  return {
    alreadyAttached: false,
    docReference: {
      id: documentData.id || crypto.randomUUID(),
      fileName: document.file_name || documentData.file_name || document.fileName,
      fileKey: document.s3_key || document.file_url || documentData.file_url || document.fileKey,
      fileType: document.file_type || documentData.file_type,
      fileSize: document.file_size || documentData.file_size,
      fileUrl: document.file_url || documentData.file_url,
      entityId: documentEntityId,
      entity: document,
      fullActivityData: documentData,
      source
    }
  };
}

function buildUserMessage(actualInput, currentAttachedDocs, unique_id) {
  return {
    id: `user_${Date.now()}`,
    sender: 'user',
    text: actualInput.trim(),
    timestamp: new Date().toISOString(),
    unique_id,
    files: currentAttachedDocs?.length > 0 ? currentAttachedDocs.map(doc => ({
      file_name: doc.fileName,
      file_type: doc.fileType,
      file_url: doc.fileUrl || doc.fileKey,
      file_size: doc.fileSize,
      attachment_id: doc.entityId,
      doc_origin: doc.source === 'activity' ? 'ref' : 'upload'
    })) : null
  };
}

function buildChatFormData(currentInput, userId, currentActiveTeams, currentActiveWorkspace, currentActiveWorkspaceSession, currentAttachedDocs) {
  const formData = new FormData();
  formData.append('query', currentInput);
  formData.append('team_id', currentActiveTeams?.team_id || '');
  formData.append('user_id', userId || '');
  formData.append('workspace_id', currentActiveWorkspace?.id || '');
  if (currentActiveWorkspaceSession?.session_id) {
    formData.append('session_id', currentActiveWorkspaceSession.session_id);
  }
  if (currentAttachedDocs?.length > 0) {
    const fileMetadata = currentAttachedDocs.map(doc => ({
      url: doc.fileUrl || doc.fileKey,
      type: doc.fileType,
      filename: doc.fileName,
      size: doc.fileSize,
      attachment_id: doc.entityId,
      doc_origin: doc.source === 'activity' ? 'ref' : 'upload'
    }));
    formData.append('file_metadata', JSON.stringify(fileMetadata));
  }
  return formData;
}

const WorkspaceChatbot = ({
  onAddDocumentReference,
  pendingDocReference,
  onPendingDocReferenceConsumed,
  sidebarMode = 'live',
  setSidebarMode,
  isSidebarOpen = true,
  setIsSidebarOpen,
  onCloseSidebar
}) => { // NOSONAR - large component with inherent complexity that cannot be split without major restructuring
  const dispatch = useDispatch()

  const {
    currentActiveWorkspaceSession,
    workspaceNewConversations,
    newWorkspaceConversation,
    currentActiveWorkspaceAgent,
    currentActiveWorkspace
  } = useSelector(state => state.workspace)
  const workspaceConversations = useSelector(state => state.workspace.workspaceConversations?.data) || []
  const getWorkspaceConverstionsBySessionIdLoading = useSelector(state => state.workspace.workspaceConversations?.loading) || false
  const allListOfWorkspace = useSelector(state => state.workspace.allListOfWorkspace?.data) || []
  const { currentActiveTeams } = useSelector(state => state.chat)
  const agentResponseNotifications = useSelector(state => state.notifications.agentResponses?.data) || []
  const agentEventsNotifications = useSelector(state => state.notifications.agentEvents?.data) || []

  useEffect(() => {
    dispatch(fetchAgentNotifications())
    // Saga handles cleanup and cancellation
  }, [dispatch])

  // Handle resuming pending sessions (page reload or switching sessions)


  // Local state for messages (following chatbot pattern)
  // *** NEW: Use Redux for loading ***
  const loadingBySession = useSelector(
    (state) => state.workspace.loadingBySession || {}
  );

  const loading = (currentActiveWorkspaceSession?.session_id)
    ? loadingBySession[currentActiveWorkspaceSession.session_id]
    : loadingBySession["__new__"] || false;

  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')

  const {
    localVotes,
    feedbackState,
    handleVote,
    handleThumbsDown,
    handleFeedbackSubmit,
    handleFeedbackCancel,
    updateFeedbackText,
    handleOptionChange,
    isFeedbackSubmitting
  } = useWorkspaceFeedback(messages, currentActiveWorkspaceAgent, currentActiveTeams, currentActiveWorkspace, dispatch);

  const [error, setError] = useState(null)
  // ...existing code...
  const [pendingRequestMessageId, setPendingRequestMessageId] = useState(null)
  const [pendingRequestUniqueId, setPendingRequestUniqueId] = useState(null)

  // State for live counter
  const [requestStartTime, setRequestStartTime] = useState(null)

  const extractTimestamp = useCallback((ts) => {
    let date = new Date(ts)
    if (Number.isNaN(date.getTime()) && typeof ts === 'string') {
      try {
        const cleaned = ts.replace(/\.\d+(\+\d{2}:\d{2})?$/, '').replace(' ', 'T')
        const iso = cleaned.includes('Z') || cleaned.includes('+') ? cleaned : cleaned + 'Z'
        date = new Date(iso)
      } catch (e) {
        console.error(e)
        console.warn('Failed to parse (workspace) timestamp:', ts)
      }
    }
    return Number.isNaN(date.getTime()) ? null : date.getTime()
  }, [])

  // Calculate start time based on pending request or last user message
  useEffect(() => {
    if (!loading) {
      setRequestStartTime(null)
      return
    }

    if (!Array.isArray(messages) || messages.length === 0) return

    let targetMessage = pendingRequestMessageId
      ? messages.find(m => m.id === pendingRequestMessageId)
      : null

    if (!targetMessage) {
      targetMessage = [...messages].reverse().find(m => m.sender === 'user')
    }

    if (!targetMessage?.timestamp) return

    const startTime = extractTimestamp(targetMessage.timestamp)
    if (startTime) {
      setRequestStartTime(Math.min(startTime, Date.now()))
    }
  }, [loading, messages, pendingRequestMessageId, extractTimestamp])



  // Handle resuming pending sessions (page reload or switching sessions)
  useEffect(() => {
    if (currentActiveWorkspaceSession?.has_pending_request) {
      const pRequest = currentActiveWorkspaceSession.pending_request || {};

      // 1. Restore IDs so WebSocket reference logic works
      if (pRequest.unique_id) {
        setPendingRequestUniqueId(pRequest.unique_id);
      }
      if (pRequest.message_id) {
        setPendingRequestMessageId(pRequest.message_id);
      }

      // 2. Force loading state
      dispatch(setLoadingForWorkspaceSession({
        sessionId: currentActiveWorkspaceSession.session_id,
        loading: true
      }));

    } else if (currentActiveWorkspaceSession?.session_id && !currentActiveWorkspaceSession.has_pending_request) {
      // If we switched to a session and it's NOT pending, ensure loading is off 
      // (unless we just sent a message, in which case local 'pendingRequestUniqueId' might still be valid)
      // We only clear if we are NOT currently waiting for a locally-initiated request.
      if (!pendingRequestUniqueId) {
        dispatch(setLoadingForWorkspaceSession({
          sessionId: currentActiveWorkspaceSession.session_id,
          loading: false
        }));
        setError(null);
      }
    }
  }, [currentActiveWorkspaceSession, pendingRequestUniqueId, dispatch]);
  const [showErrorDetails, setShowErrorDetails] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        setShowErrorDetails(prev => !prev)
      }
    }
    globalThis.addEventListener('keydown', handleKeyDown)
    return () => globalThis.removeEventListener('keydown', handleKeyDown)
  }, [])

  // ...existing code...
  const [attachedDocuments, setAttachedDocuments] = useState([])
  const [warnedDocuments, setWarnedDocuments] = useState(new Set())
  const [isFocused, setIsFocused] = useState(false);
  const [sparkleLoading, setSparkleLoading] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(300); // Default sidebar width
  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Stats for file embedding
  const [embeddingFiles, setEmbeddingFiles] = useState([]);


  const documentEmbedding = useSelector(state => state.notifications.documentEmbedding?.data) || [];

  // Feedback and Speech State
  // ...existing code...
  const [speech, setSpeech] = useState({
    isSupported: 'speechSynthesis' in globalThis,
    isSpeaking: false,
    currentSpeakingId: null,
    toggle: null, // Will be set in useEffect
    stop: null    // Will be set in useEffect
  })




  // Function to add document reference to chat input
  const addDocumentReference = useCallback((documentDataOrArray) => {
    const documentsToAdd = Array.isArray(documentDataOrArray) ? documentDataOrArray : [documentDataOrArray];
    let toWarn = [];

    setAttachedDocuments(prev => {
      toWarn = [];
      const currentAttached = Array.isArray(prev) ? [...prev] : [];
      let changed = false;

      documentsToAdd.forEach(documentData => {
        const result = processDocumentData(documentData, currentAttached);
        if (result.alreadyAttached) {
          if (!warnedDocuments.has(result.docId)) {
            toWarn.push({ docId: result.docId, fileName: result.fileName });
          }
          return;
        }
        currentAttached.push(result.docReference);
        changed = true;
      });

      return changed ? currentAttached : prev;
    });

    if (toWarn.length > 0) {
      toWarn.forEach(({ fileName }) => antdMessage.warning(`${fileName} is already referenced in the chat`));
      setWarnedDocuments(prev => {
        const newSet = new Set(prev);
        toWarn.forEach(({ docId }) => newSet.add(docId));
        return newSet;
      });
    }
  }, [warnedDocuments])

  // Remove document reference — always just remove from UI (no backend deletion)
  const removeDocumentReference = useCallback((docId) => {
    setAttachedDocuments(prev => prev.filter(doc => doc.id !== docId))
  }, [])

  // Expose the addDocumentReference function via callback
  useEffect(() => {
    if (onAddDocumentReference) {
      onAddDocumentReference(addDocumentReference)
    }
  }, [addDocumentReference, onAddDocumentReference])

  // Consume any pending document reference passed from the knowledge base
  useEffect(() => {
    if (Array.isArray(pendingDocReference) && pendingDocReference.length > 0) {
      addDocumentReference(pendingDocReference);
      onPendingDocReferenceConsumed?.();
    }
  }, [pendingDocReference, addDocumentReference, onPendingDocReferenceConsumed])

  // Helper: Validate files
  const validateFiles = (files) => {
    const validTypes = new Set(ALLOWED_FILE_MIME_TYPES);
    const maxSize = 10 * 1024 * 1024; // 10MB
    return files.filter(file => {
      const isTypeAllowed = validTypes.has(file.type);
      const isExtensionAllowed = ALLOWED_FILE_ACCEPT.split(',').some(ext => file.name.toLowerCase().endsWith(ext.trim()));

      if (!isTypeAllowed && !isExtensionAllowed) {
        antdMessage.error(`${file.name}: Invalid file type`);
        return false;
      }
      if (file.size > maxSize) {
        antdMessage.error(`${file.name}: File too large (max 10MB)`);
        return false;
      }
      return true;
    });
  };

  // Helper: Build document object for API
  const buildUploadedDoc = (embFile, fileHash, presignedDoc) => ({
    file_name: embFile.name,
    file_size: embFile.size,
    file_type: resolveFileType(embFile.file),
    file_hash: fileHash,
    file_url: presignedDoc.key,
    s3_key: presignedDoc.key
  });

  // Helper: Process a single file
  const processSingleFile = async (embFile) => {
    try {
      const fileHash = await calculateFileHash(embFile.file);
      const presignedDocs = await generatePresignedUrlsForUpload([embFile.file]);
      if (!presignedDocs || presignedDocs.length === 0) throw new Error("Failed to get upload URL");

      const onProgress = (progress) => {
        updateFileProgress(embFile.uid, progress);
      };

      await uploadFileToS3(embFile.file, presignedDocs[0], onProgress);
      setEmbeddingFiles(prev => prev.map(f => f.uid === embFile.uid ? { ...f, status: 'embedding', progress: 50, s3_key: presignedDocs[0].key, file_hash: fileHash, file_url: presignedDocs[0].key } : f));
      const uploadedDoc = buildUploadedDoc(embFile, fileHash, presignedDocs[0]);
      if (!currentActiveWorkspace?.id) return;
      const response = await Promise.resolve(dispatch(uploadLocalKnowledgeBase({
        workspaceId: currentActiveWorkspace.id,
        document: { documents: [{ ...uploadedDoc, doc_origin: 'workspace_chat' }] }
      })));
      if (!response.payload?.data?.success) {
        throw new Error("API submission failed");
      }
      const responseDocId = response.payload.data.data?.document_ids?.[0];
      if (responseDocId) {
        setEmbeddingFiles(prev => prev.map(f => f.uid === embFile.uid ? { ...f, document_id: responseDocId } : f));
      }
      if (response.payload.data.status === 'Done') {
        const documentId = responseDocId || uuidv4();
        addDocumentReference({ ...uploadedDoc, id: documentId, _isAttachment: true });
        antdMessage.success(`${embFile.name} processed successfully`);
        setEmbeddingFiles(prev => prev.filter(f => f.uid !== embFile.uid));
        dispatch(fetchActivityThread({ workspaceId: currentActiveWorkspace.id }));
      }
    } catch (error) {
      console.error("File processing error:", error);
      setEmbeddingFiles(prev => prev.map(f => f.uid === embFile.uid ? { ...f, status: 'error', error: error.message } : f));
      antdMessage.error(`Failed to process ${embFile.name}`);
    }
  };

  // Main handler
  const handleProcessFiles = async (files) => {
    const isUploadDisabled = Number(currentActiveWorkspaceAgent?.agent_constraints?.max_files) === 0;
    if (isUploadDisabled) {
      antdMessage.warning("File uploads are disabled for this agent");
      return;
    }
    const validFiles = validateFiles(files);
    if (validFiles.length === 0) return;
    const newEmbeddingFiles = validFiles.map(file => ({
      uid: `emb_${crypto.randomUUID()}`,
      name: file.name,
      size: file.size,
      status: 'uploading',
      progress: 0,
      file: file
    }));
    setEmbeddingFiles(prev => [...prev, ...newEmbeddingFiles]);
    for (const embFile of newEmbeddingFiles) {
      await processSingleFile(embFile);
    }
  };

  const handleFileUpload = (callback) => {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.multiple = true;
    fileInput.accept = ALLOWED_FILE_ACCEPT;
    fileInput.onchange = async (e) => {
      const files = Array.from(e.target.files);
      if (files.length > 0) handleProcessFiles(files);
      if (callback) callback(files);
    }
    fileInput.click();
  }

  const handleDragEnter = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()

    const isUploadDisabled = Number(currentActiveWorkspaceAgent?.agent_constraints?.max_files) === 0;

    if (loading || isUploadDisabled) return
    if (currentActiveWorkspace?.is_expired === true || currentActiveWorkspaceSession?.is_expired === true) return

    dragCounter.current += 1
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true)
    }
  }, [loading, currentActiveWorkspaceSession, currentActiveWorkspace, currentActiveWorkspaceAgent])

  const updateFileProgress = useCallback((uid, progress) => {
    setEmbeddingFiles(prev => prev.map(f => f.uid === uid ? { ...f, progress: Math.floor(progress * 0.5) } : f));
  }, []);

  const handleRemoveEmbeddingFile = useCallback((e, uid) => {
    e.stopPropagation();
    setEmbeddingFiles(prev => prev.filter(f => f.uid !== uid));
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current -= 1
    if (dragCounter.current <= 0) {
      setIsDragging(false)
      dragCounter.current = 0
    }
  }, [])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'copy';
  }, [])

  const handleFilesDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    dragCounter.current = 0

    const isUploadDisabled = Number(currentActiveWorkspaceAgent?.agent_constraints?.max_files) === 0;
    if (loading || isUploadDisabled) return
    if (currentActiveWorkspace?.is_expired === true || currentActiveWorkspaceSession?.is_expired === true) return

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleProcessFiles(files)
    }
  }, [loading, currentActiveWorkspaceSession, currentActiveWorkspace, currentActiveWorkspaceAgent, handleProcessFiles])

  const updateEmbeddingFileStatus = useCallback((pFile, match, isCompleted, isFailed) => {
    if (isCompleted) {
      if (pFile.status !== 'completed') {
        addDocumentReference({
          id: pFile.document_id,
          file_name: pFile.name,
          file_url: pFile.file_url,
          file_type: resolveFileType(pFile.file),
          file_size: pFile.size,
          s3_key: pFile.s3_key,
          _isAttachment: true // Freshly uploaded via attachment – allow S3 deletion
        });
        antdMessage.success(`${pFile.name} embedding completed`);
        dispatch(fetchActivityThread({
          workspaceId: currentActiveWorkspace.id,
        }));
        setEmbeddingFiles(prev => prev.filter(x => x.uid !== pFile.uid));
      }
      return;
    }

    setEmbeddingFiles(prev => prev.map(f => {
      if (f.uid !== pFile.uid) return f;

      let newStatus = f.status;
      if (isFailed) newStatus = 'error';

      const embedProgress = match.progress || 0;
      const totalProgress = 50 + Math.floor(embedProgress * 0.5);

      return {
        ...f,
        status: newStatus,
        progress: isFailed ? f.progress : totalProgress,
        error: isFailed ? (match.message || 'Embedding failed') : f.error
      };
    }));
  }, [addDocumentReference, currentActiveWorkspace?.id, dispatch]);

  // Monitor embedding status
  useEffect(() => {
    if (!documentEmbedding?.length || !embeddingFiles.length) return;

    const processingFiles = embeddingFiles.filter(f => f.status === 'embedding');
    if (!processingFiles.length) return;

    processingFiles.forEach(pFile => {
      const matches = documentEmbedding.filter(n => n.s3_key === pFile.s3_key || (pFile.file_url && n.s3_key && pFile.file_url.includes(n.s3_key)));
      if (!matches.length) return;

      const match = matches[matches.length - 1];
      const isCompleted = match.status === 'completed' || (match.progress === 100 && match.message?.toLowerCase().includes('completed'));
      const isFailed = match.status === 'failed' || match.status === 'error';

      updateEmbeddingFileStatus(pFile, match, isCompleted, isFailed);
    });
  }, [documentEmbedding, embeddingFiles, updateEmbeddingFileStatus]);

  // Refs
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const chatContainerRef = useRef(null)
  const containerRef = useRef(null)
  const typingTimeoutRef = useRef(null) // For debouncing typing indicator
  const isTypingIndicatorSentRef = useRef(false) // Track if typing indicator was sent
  const dragCounter = useRef(0) // Drag counter for better drag/drop experience
  const prevLoading = useRef(loading);

  // Focus textarea when loading completes
  useEffect(() => {
    if (prevLoading.current && !loading && !currentActiveWorkspace?.is_expired && !currentActiveWorkspaceSession?.is_expired) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
    prevLoading.current = loading;
  }, [loading, currentActiveWorkspace, currentActiveWorkspaceSession]);


  // Resize handlers for draggable divider
  const handleMouseDown = useCallback((e) => {
    e.preventDefault()
    setIsResizing(true)
  }, [])

  const handleMouseMove = useCallback((e) => {
    if (!isResizing || !containerRef.current) return

    const containerRect = containerRef.current.getBoundingClientRect()
    const newWidth = containerRect.right - e.clientX

    // Constrain width between min and max
    const minWidth = 200
    const maxWidth = 500
    const clampedWidth = Math.min(maxWidth, Math.max(minWidth, newWidth))

    setSidebarWidth(clampedWidth)
  }, [isResizing])

  const handleMouseUp = useCallback(() => {
    setIsResizing(false)
  }, [])

  // Add/remove mouse event listeners for resizing
  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    } else {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, handleMouseMove, handleMouseUp])



  // Initialize agent notifications (matching Chatbot.js pattern)
  useEffect(() => {
    dispatch(fetchAgentNotifications())
    // Saga handles cleanup and cancellation
  }, [dispatch])

  const processAgentResponseNotification = useCallback(async (notif) => {
    if (notif.session_id !== currentActiveWorkspaceSession?.session_id) return;
    if (notif?.data?.messages[0]?.id !== pendingRequestMessageId) return;

    const allMessages = Array.isArray(notif.data?.messages)
      ? notif.data.messages.map((msg) => ({
        id: msg.id,
        sender: msg.sender,
        text: msg.content,
        files: msg.attachments?.length ? msg.attachments : null,
        vote: msg.vote,
        timestamp: msg.timestamp
      }))
      : [];

    if (allMessages.length > 0) {
      if (workspaceNewConversations) {
        setMessages(allMessages);
      } else {
        setMessages(prev => {
          const withoutLastUserMsg = prev.slice(0, -1);
          return [...withoutLastUserMsg, ...allMessages];
        });
      }
    }

    setPendingRequestMessageId(null);
    setPendingRequestUniqueId(null);
    dispatch(setLoadingForWorkspaceSession({
      sessionId: currentActiveWorkspaceSession?.session_id,
      loading: false
    }));

    if (currentActiveTeams?.team_id) {
      dispatch(getTokenUsageByTeam(currentActiveTeams.team_id));
    }

    dispatch(clearAgentResponsesNotificationsForSession(notif.session_id));
    dispatch(clearAgentEventsNotificationsForSession(notif.session_id));
  }, [currentActiveWorkspaceSession?.session_id, pendingRequestMessageId, workspaceNewConversations, dispatch, currentActiveTeams?.team_id]);

  // Always update when agentResponseNotifications arrives via websocket
  useEffect(() => {
    if (
      agentResponseNotifications &&
      agentResponseNotifications.length > 0 &&
      (pendingRequestMessageId || pendingRequestUniqueId)
    ) {
      agentResponseNotifications.forEach(processAgentResponseNotification);
    }
  }, [
    agentResponseNotifications,
    pendingRequestMessageId,
    pendingRequestUniqueId,
    processAgentResponseNotification
  ]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }


  // Load workspace conversations into local messages state
  useEffect(() => {
    if (workspaceConversations?.length > 0) {
      // Transform API format to component format
      const transformedMessages = workspaceConversations.map(msg => ({
        id: msg.id,
        sender: msg.sender,
        text: msg.content || msg.text, // Handle both API format (content) and component format (text)
        timestamp: msg.timestamp,
        vote: msg.vote,
        files: msg.attachments && msg.attachments.length > 0 ? msg.attachments : null,
        response_status: msg.response_status,
        followUpQuestions: msg.follow_up_questions,
        reasonings: msg.reasonings
      }))
      setMessages(transformedMessages)
    } else {
      // Clear messages when workspaceConversations is empty or null
      setMessages([])
    }
  }, [workspaceConversations, workspaceNewConversations])

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Handle scroll for navigation arrows
  const handleScroll = useCallback(() => { }, [])

  // If backend creates a new session, move loading state "__new__" -> new id
  const handlePendingSession = newSessionId => {
    dispatch(setCurrentActiveWorkspaceSession({
      session_id: newSessionId,
      workspace: {
        workspace_id: currentActiveWorkspace?.id,
        name: currentActiveWorkspace?.name
      },
      agent_enabled_in_workspace: true,
      has_pending_request: true
    }))
  }

  // Send typing indicator via WebSocket
  const sendTypingIndicator = useCallback((isTyping) => {
    if (currentActiveWorkspace?.id) {
      websocketService.sendTypingIndicator(
        currentActiveWorkspace.id,
        isTyping
      )
    }
  }, [currentActiveWorkspace?.id])

  // Handle input change with typing indicator
  const handleInputChange = useCallback((e) => {
    const value = e.target.value
    setInput(value)

    // Send typing indicator if user started typing
    if (value.trim() && !isTypingIndicatorSentRef.current) {
      sendTypingIndicator(true)
      isTypingIndicatorSentRef.current = true
    }

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Set timeout to send "stopped typing" after 3 seconds of inactivity
    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        sendTypingIndicator(false)
        isTypingIndicatorSentRef.current = false
      }, 3000)
    } else if (isTypingIndicatorSentRef.current) {
      // If input is empty, immediately stop typing indicator
      sendTypingIndicator(false)
      isTypingIndicatorSentRef.current = false
    }
  }, [sendTypingIndicator])

  // Auto-resize textarea logic
  useEffect(() => {
    const textarea = inputRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${textarea.scrollHeight}px`
    }
  }, [input])

  // Cleanup typing indicator on unmount or workspace change
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
      if (isTypingIndicatorSentRef.current) {
        sendTypingIndicator(false)
        isTypingIndicatorSentRef.current = false
      }
    }
  }, [sendTypingIndicator])

  // Load conversations when workspace session changes
  useEffect(() => {
    if (currentActiveWorkspaceSession?.session_id) {
      dispatch(getWorkspaceConverstionsBySessionId(currentActiveWorkspaceSession.session_id))
      // Set newConversations to false when loading existing conversations
      if (workspaceNewConversations) {
        dispatch(setWorkspaceNewConversations(false))
      }
    }
    // Clear stale document references when switching sessions
    setAttachedDocuments([])
    setWarnedDocuments(new Set())
  }, [dispatch, currentActiveWorkspaceSession?.session_id])

  const handleChatbotResponseSuccess = (responseData, unique_id) => {
    // For sync agents, update session but don't rely on finally to clear loading
    const newSessionId = responseData.data?.session_id
    if (newSessionId && !currentActiveWorkspaceSession?.session_id) {
      dispatch(setCurrentActiveWorkspaceSession({
        session_id: newSessionId,
        workspace: {
          workspace_id: currentActiveWorkspace?.id,
          name: currentActiveWorkspace?.name
        },
        agent_enabled_in_workspace: true
      }))

      dispatch(setWorkspaceNewConversations(false))
      dispatch(setNewWorkspaceConversation(false))
    }

    // Refresh the session list to show the new session or update timestamp
    if (currentActiveWorkspace?.id && currentActiveTeams?.team_id) {
      dispatch(fetchListOfSessionByWorkspace({
        teamId: currentActiveTeams.team_id,
        workspaceId: currentActiveWorkspace.id
      }))
    }

    const allMessages = Array.isArray(responseData.data?.messages)
      ? responseData.data.messages.map((msg) => ({
        id: msg.id,
        sender: msg.sender,
        text: msg.content,
        files: msg.attachments?.length ? msg.attachments : null,
        timestamp: msg.timestamp,
        vote: msg.vote,
        followUpQuestions: msg.follow_up_questions,
        reasonings: msg.reasonings,
      }))
      : []

    // Replace the temporary user message with full conversation from API (chatbot pattern)
    if (allMessages.length > 0) {
      setMessages(prev => {
        const withoutLastUserMsg = prev.slice(0, -1)
        return [...withoutLastUserMsg, ...allMessages]
      })
    }

    // Update token usage after successful response
    if (currentActiveTeams?.team_id) {
      dispatch(getTokenUsageByTeam(currentActiveTeams.team_id))
    }

    // Sync agent: Clear loading immediately when status is 'Done'
    dispatch(setLoadingForWorkspaceSession({
      sessionId: currentActiveWorkspaceSession?.session_id || '__new__',
      loading: false
    }))
  }

  const handleChatbotResponsePending = (responseData, unique_id) => {
    // Handle pending response (keep user message visible, wait for websocket)
    setPendingRequestMessageId(responseData.data.messages[0]?.id)  // Response message ID
    setPendingRequestUniqueId(unique_id)  // Request unique identifier

    // Set current session if new
    if (responseData.data?.session_id && !currentActiveWorkspaceSession?.session_id) {
      handlePendingSession(responseData.data.session_id)

      dispatch(setWorkspaceNewConversations(false))
      dispatch(setNewWorkspaceConversation(false))
    }

    // Keep loading state for websocket response
    const sessId = responseData.data?.session_id || currentActiveWorkspaceSession?.session_id;

    if (sessId) {
      dispatch(updateWorkspaceSessionPendingState({
        sessionId: sessId,
        has_pending_request: true
      }))
      dispatch(setLoadingForWorkspaceSession({
        sessionId: sessId,
        loading: true
      }))
    }
  }

  const handleSparkle = async () => {
    if (!input.trim() || sparkleLoading) return
    setSparkleLoading(true)
    try {
      const actionResult = await Promise.resolve(dispatch(
        promptEnhancer({
          prompt: input,
          teamId: currentActiveTeams?.team_id
        })
      ))
      const payload = unwrapResult(actionResult)
      const enhanced = payload?.data?.data?.task_result
      if (enhanced) setInput(enhanced)
    } catch (err) {
      antdMessage.error(err.message || 'Failed to enhance prompt')
    } finally {
      setSparkleLoading(false)
    }
  }

  // Send message function (following chatbot pattern)
  const handleSendMessage = async (textOverride) => {
    // Check if textOverride is a string (passed programmatically) or event object (click/key)
    const actualInput = (typeof textOverride === 'string') ? textOverride : input;

    if ((!actualInput?.trim() && attachedDocuments.length === 0) || loading) return

    const userId = localStorage.getItem('user_id')
    const unique_id = uuidv4()

    // Capture current state before clearing
    const currentInput = actualInput
    const currentAttachedDocs = attachedDocuments

    const userMessage = buildUserMessage(actualInput, currentAttachedDocs, unique_id);

    setInput('')
    setAttachedDocuments([]) // Clear attached documents after sending
    dispatch(setLoadingForWorkspaceSession({
      sessionId: currentActiveWorkspaceSession?.session_id || '__new__',
      loading: true
    }))
    setError(null)

    // Clear typing indicator when message is sent
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }
    if (isTypingIndicatorSentRef.current) {
      sendTypingIndicator(false)
      isTypingIndicatorSentRef.current = false
    }

    let pending = false // Track if status is pending

    // Immediately show user message in UI (chatbot pattern)
    if (workspaceNewConversations || newWorkspaceConversation) {
      setMessages([userMessage])
    } else {
      setMessages(prev => [...prev, userMessage])
    }

    // Update token usage
    if (currentActiveTeams?.team_id) {
      dispatch(getTokenUsageByTeam(currentActiveTeams.team_id))
    }

    try {
      const formData = buildChatFormData(currentInput, userId, currentActiveTeams, currentActiveWorkspace, currentActiveWorkspaceSession, currentAttachedDocs);
      setPendingRequestUniqueId(unique_id) // store unique_id for this request

      const response = await postService(
        `${URL}/messages/chat/${userId}?unique_id=${unique_id}`,
        formData,
        {
          headers: {
            // Unset Content-Type to let browser/axios set it with boundary for FormData
            "Content-Type": undefined,
            Accept: 'application/json'
          }
        }
      )

      const responseData = response.data

      if (response.status === 403) {
        dispatchMaintenanceEvent({ response: { data: responseData } })
      }

      if (!responseData.success) {
        const error = new Error(responseData.message || 'Failed to send message')
        error.data = responseData
        throw error
      }

      // Handle successful response (chatbot pattern)
      if (responseData.status === 'Done' || (!responseData.status && responseData.success)) {
        handleChatbotResponseSuccess(responseData, unique_id)
      } else if (responseData.status === 'Pending') {
        handleChatbotResponsePending(responseData, unique_id)
        pending = true
      }
    } catch (error) {
      console.error('Error sending message:', error)

      // Extract detailed error info if available
      const errorData = error.response?.data || error.data || {};
      const errorMessage = errorData.message || error.message || 'Failed to send message';

      // Construct a rich error object for the UI
      const richError = {
        message: errorMessage,
        details: errorData.details || errorData.detail,
        trace_id: errorData.trace_id || errorData.traceId
      };

      setError(richError)
      setInput(currentInput) // Restore input on error
      setAttachedDocuments(currentAttachedDocs) // Restore attached documents on error
      antdMessage.error(errorMessage)
    } finally {
      // Only stop loading if not pending (waiting for websocket)
      if (!pending) {
        dispatch(setLoadingForWorkspaceSession({
          sessionId: currentActiveWorkspaceSession?.session_id || '__new__',
          loading: false
        }))
      }
    }
  }

  // --- Feedback & Speech Handlers ---

  // Initialize Speech
  useEffect(() => {
    if (!('speechSynthesis' in globalThis)) return;

    const stopSpeech = () => {
      if (globalThis.speechSynthesis.speaking) {
        globalThis.speechSynthesis.cancel();
      }
      setSpeech(prev => ({ ...prev, isSpeaking: false, currentSpeakingId: null }));
    };

    const handleSpeechEnd = () => {
      setSpeech(prev => ({ ...prev, isSpeaking: false, currentSpeakingId: null }));
    };

    const toggleSpeech = (text, id) => {
      if (globalThis.speechSynthesis.speaking) {
        globalThis.speechSynthesis.cancel();
        if (speech.currentSpeakingId === id) {
          setSpeech(prev => ({ ...prev, isSpeaking: false, currentSpeakingId: null }));
          return;
        }
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = handleSpeechEnd;
      globalThis.speechSynthesis.speak(utterance);
      setSpeech(prev => ({ ...prev, isSpeaking: true, currentSpeakingId: id }));
    };

    setSpeech(prev => ({ ...prev, toggle: toggleSpeech, stop: stopSpeech }));

    return () => {
      if (globalThis.speechSynthesis.speaking) {
        globalThis.speechSynthesis.cancel();
      }
    };
  }, [speech.currentSpeakingId]);

  const copyToClipboard = async (text) => {
    try {
      const cleanText = text
        .replaceAll(/[#*_`~[\]()]/g, '')
        .replaceAll(/\n+/g, ' ')
        .replaceAll(/\s+/g, ' ')
        .trim()
      await navigator.clipboard.writeText(cleanText)
      antdMessage.success('Text copied to clipboard')
    } catch (err) {
      console.error('Failed to copy text:', err)
      antdMessage.error('Failed to copy text')
    }
  }

  const handleFileDownload = async (file) => {
    try {
      const key = file?.file_url || file?.url || file?.fileKey;
      if (!key) {
        antdMessage.error('Invalid file reference');
        return;
      }

      const response = await postService(`${URL}/generate-s3-presigned-urls`, {
        action: 'download',
        documents: [{ key }]
      })

      const url = response?.data?.data?.documents?.[0]?.url
      if (url && /^https?:\/\//i.test(url)) {
        globalThis.open(url, '_blank')
      } else {
        antdMessage.error('Unable to generate download link')
      }
    } catch (error) {
      console.error('File download error:', error)
      antdMessage.error('Error downloading file')
    }
  }


  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }
  const isWorkspaceExpired = currentActiveWorkspace?.is_expired || currentActiveWorkspaceSession?.is_expired;
  const isEmbeddingInProgress = embeddingFiles.some(f => f.status === 'uploading' || f.status === 'embedding');
  console.log('[SendBtn]', { input, embeddingFiles: embeddingFiles.length, attachedDocuments: attachedDocuments.length, loading, isWorkspaceExpired, isEmbeddingInProgress });
  const isUploadDisabled = Number(currentActiveWorkspaceAgent?.agent_constraints?.max_files) === 0;
  const getSendTooltip = () => {
    if (isWorkspaceExpired) return "Workspace has expired";
    if (loading) return "Sending message...";
    if (isEmbeddingInProgress) return "Please wait for files to finish processing...";
    if (input.trim() || embeddingFiles.length > 0 || attachedDocuments.length > 0) return "Send message";
    return "Enter a message or attach a file to send";
  };

  let dropZoneBg;
  if (isDragging) {
    dropZoneBg = "linear-gradient(#EFF6FF, #EFF6FF) padding-box, conic-gradient(from 0deg, #DC7CEF 0deg, #DC7CEF 60deg, #4495EB 180deg, #66CCE5 270deg, #DC7CEF 360deg) border-box";
  } else if (isFocused) {
    dropZoneBg = "linear-gradient(white, white) padding-box, conic-gradient(from 0deg, #DC7CEF 0deg, #DC7CEF 60deg, #4495EB 180deg, #66CCE5 270deg, #DC7CEF 360deg) border-box";
  } else {
    dropZoneBg = "linear-gradient(white, white) padding-box, linear-gradient(to right, #DEE4EE, #DEE4EE) border-box";
  }

  let sparkleTooltipTitle;
  if (sparkleLoading) {
    sparkleTooltipTitle = "Enhancing...";
  } else if (input.trim()) {
    sparkleTooltipTitle = "Enhance with AI";
  } else {
    sparkleTooltipTitle = "Enter message to enhance";
  }

  return (
    <div ref={containerRef} className="flex flex-1 min-h-0 bg-gray-50 relative overflow-hidden">
      {/* Chat Section - Left Side */}
      <div className="flex flex-col flex-1 min-w-0 relative">

        {!isSidebarOpen && (
          <div className="absolute top-1 right-3 z-[100]">
            <Tooltip placement="left" title="Open sidebar">
              <button
                onClick={() => setIsSidebarOpen?.(true)}
                className="p-1.5 rounded-md bg-white border border-[#DEE4EE] text-[#717196] hover:text-[#5C53C0] hover:border-[#5C53C0] transition-all duration-200 shadow-sm"
              >
                <PanelRightOpen size={16} />
              </button>
            </Tooltip>
          </div>
        )}


        {/* Messages Container */}
        {getWorkspaceConverstionsBySessionIdLoading ? (
          <div className='flex-1 overflow-y-auto scrollbar-hidden p-3 px-3 space-y-2 min-h-0 chat-messages-container'>
            <SkeletonUtility type="conversation-pairs" pairs={10} />
          </div>
        ) : (
          <div
            ref={chatContainerRef}
            className='flex-1 overflow-y-auto scrollbar-hidden p-3 px-3 space-y-2 min-h-0 chat-messages-container'
            onScroll={handleScroll}
          >
            {/* No Workspace Message */}
            {(!allListOfWorkspace || allListOfWorkspace.length === 0) && currentActiveTeams?.team_name ? (
              <div className='flex flex-col items-center justify-center h-full text-center'>
                <div className='flex flex-col items-center gap-4'>
                  <Bot size={48} className='text-[#3E3696] opacity-60' />
                  <div className='space-y-2'>
                    <h3 className='text-xl font-semibold text-[#3E3696]'>No Workspace Found</h3>
                    <p className='text-[#26215B] text-base'>
                      No workspace available for team <span className='font-semibold text-[#3E3696]'>{currentActiveTeams.team_name}</span>
                    </p>
                    <p className='text-gray-500 text-sm mt-2'>
                      Create a workspace to start collaborating with your team
                    </p>
                  </div>
                </div>
              </div>

            ) : (
              <>
                {/* Workspace Conversations Loading State - Removed Skeleton */}


                {/* Empty State */}
                {!getWorkspaceConverstionsBySessionIdLoading &&
                  (newWorkspaceConversation || !messages || messages.length === 0) && (
                    <div className='flex flex-col items-center justify-center p-8 text-center h-full'>
                      <h3 className='text-lg font-semibold text-gray-800 mb-2'>
                        Welcome to Workspace
                      </h3>

                      <div className="flex flex-col items-center gap-2">
                        <span className="text-sm font-medium text-gray-600 bg-gray-50 px-3 py-1 rounded-full border border-gray-100 shadow-sm">
                          Begin to Collaborate with {currentActiveWorkspaceAgent?.agent_name || 'Workspace Agent'}
                        </span>


                      </div>
                    </div>
                  )}
              </>
            )}



            {/* Messages */}
            {Array.isArray(messages) &&
              messages.map((msg, idx) => (
                <WorkspaceMessageItem
                  key={msg?.id || `msg-${idx}`}
                  msg={msg}
                  idx={idx}
                  messages={messages}
                  currentActiveWorkspaceAgent={currentActiveWorkspaceAgent}
                  NiaMascot_face={NiaMascot_face}
                  localVotes={localVotes}
                  feedbackState={feedbackState}
                  speech={speech}
                  handleFileDownload={handleFileDownload}
                  handleVote={handleVote}
                  handleThumbsDown={handleThumbsDown}
                  handleFeedbackCancel={handleFeedbackCancel}
                  handleFeedbackSubmit={handleFeedbackSubmit}
                  updateFeedbackText={updateFeedbackText}
                  handleOptionChange={handleOptionChange}
                  safeSpeechToggle={speech.toggle}
                  safeSpeechStop={speech.stop}
                  copyToClipboard={copyToClipboard}
                  formatFileSize={formatFileSize}
                  safeFormatTimestamp={safeFormatTimestamp}
                  formatTimestamp={formatTimestamp}
                  formatResponseTime={formatResponseTime}
                  SHOW_RESPONSE_METRICS={SHOW_RESPONSE_METRICS}
                  setInput={setInput}
                  isFeedbackSubmitting={isFeedbackSubmitting}
                />
              ))}



            {/* Loading Indicator */}
            {loading && (
              <div className='flex flex-col mt-3 justify-start'>
                <div className='flex items-start'>
                  {process.env.REACT_APP_BRAND === 'neupac' ? (
                    <img src={nia_logo_animated} alt="NEUPAC"
                      className='w-6 h-6 object-cover rounded-full flex-shrink-0 mt-1 mr-2 '
                    />
                  ) : (
                    <img src={nia_logo_animated} alt="NIA" className="w-10 h-6 object-cover rounded-full flex-shrink-0 mt-1" />
                  )}
                  <div className='max-w-lg rounded-lg bg-[#E7E7E7] animate-pulse'>
                    <WorkspaceLoadingIndicator
                      pendingRequestMessageId={pendingRequestMessageId}
                      pendingRequestUniqueId={pendingRequestUniqueId}
                      currentActiveWorkspaceSession={currentActiveWorkspaceSession}
                      agentEventsNotifications={agentEventsNotifications}
                    />
                  </div>
                </div>

                {/* Live Counter */}
                {SHOW_RESPONSE_METRICS && requestStartTime && (
                  <div className='flex items-center mt-2 ml-10'>
                    <span className='text-xs text-gray-500'>Waiting for response</span>
                    <LiveCounter startTime={requestStartTime} />
                  </div>
                )}


                {/* Thinking Indicator - Shows agent reasoning steps */}
                <ThinkingIndicator
                  pendingRequestMessageId={pendingRequestMessageId}
                  pendingRequestUniqueId={pendingRequestUniqueId}
                  sessionId={currentActiveWorkspaceSession?.session_id}
                />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}


        {/* Error display */}
        {error && (
          <div className='px-4 pt-2'>
            <div className='mb-3 p-3 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg shadow-sm'>
              <div className='flex items-start gap-3'>
                <div className='relative flex-shrink-0'>
                  <div className='absolute inset-0 rounded-full ring-2 ring-blue-400 animate-ping'></div>
                  <img
                    src={NiaMascot_face}
                    alt='Assistant'
                    className='w-10 h-10 rounded-full ring-2 ring-blue-200 shadow-sm relative'
                    onError={e => {
                      e.target.style.display = 'none'
                      console.warn('Failed to load bot avatar')
                    }}
                  />
                  <div className='absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-blue-500 rounded-full flex items-center justify-center animate-bounce'>
                    <div className='w-1.5 h-1.5 bg-white rounded-full'></div>
                  </div>
                </div>
                <div className='flex-1 min-w-0'>
                  <div className='flex items-center gap-2 mb-1'>
                    <h4 className='text-sm font-semibold text-blue-900'>
                      Nia
                    </h4>
                    <span className='px-2 py-0.5 text-xs font-medium text-blue-700 bg-blue-100 rounded-full'>
                      Just now
                    </span>
                  </div>
                  <p className='text-sm text-gray-700 leading-relaxed break-words'>
                    {typeof error === 'string'
                      ? error
                      : error?.message || 'I encountered an issue while processing your request. Would you like me to try again?'}
                  </p>

                  {/* Detailed Error View */}
                  {showErrorDetails && (
                    (error?.details || error?.detail || error?.trace_id) && (
                      <div className='mt-2 bg-red-50/50 border border-red-100 rounded-md overflow-hidden'>
                        <div className='px-2 py-1 bg-red-50 border-b border-red-100 flex items-center justify-between'>
                          <span className='text-[11px] font-semibold text-red-700 flex items-center gap-1.5'>
                            <AlertCircle size={10} />
                            Technical Details
                          </span>
                          {error?.trace_id && (
                            <button
                              onClick={() => safeCopyToClipboard(error.trace_id)}
                              className='text-[10px] text-red-500 hover:text-red-700 font-mono transition-colors flex items-center gap-1'
                              title='Copy Trace ID'
                            >
                              ID: {error.trace_id.slice(0, 8)}...
                              <Copy size={10} />
                            </button>
                          )}
                        </div>

                        <div className='p-2 space-y-2'>
                          {(error?.details || error?.detail) && (
                            <div>
                              <span className='text-[10px] text-gray-400 font-medium mb-0.5 block'>
                                Error:
                              </span>
                              <div className='text-[11px] text-red-600 font-mono break-words whitespace-pre-wrap bg-white/50 px-1.5 py-1 rounded border border-red-100/50 leading-tight'>
                                {typeof (error?.details || error?.detail) === 'string'
                                  ? (error?.details || error?.detail)
                                  : JSON.stringify((error?.details || error?.detail), null, 2)}
                              </div>
                            </div>
                          )}

                          {error?.trace_id && (
                            <div className='flex items-center gap-2'>
                              <span className='text-[10px] text-gray-400 font-medium whitespace-nowrap'>
                                Trace ID:
                              </span>
                              <code className='flex-1 text-[10px] text-gray-600 font-mono bg-gray-50 px-1.5 py-0.5 rounded border border-gray-200 break-all select-all leading-tight'>
                                {error.trace_id}
                              </code>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  )}

                </div>
                <button
                  className='flex-shrink-0 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 active:scale-95 transition-all duration-200 shadow-sm hover:shadow-md'
                  onClick={() => handleSendMessage()}
                >
                  Try Again
                </button>
                <ReportIssueButton
                  error={error?.message || (typeof error === 'string' ? error : 'Unknown error')}
                  errorTraceId={error?.trace_id}
                  errorDetail={error?.details || error?.detail}
                  is_chat={false}
                />
              </div>
              <div className='mt-3 pt-3 border-t border-blue-100/50'>
                <div className='flex items-center gap-2 text-xs text-blue-600/80'>
                  <svg
                    className='w-3.5 h-3.5 flex-shrink-0'
                    fill='none'
                    viewBox='0 0 24 24'
                    stroke='currentColor'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                    />
                  </svg>
                  <span>
                    If this continues, feel free to reach out to our
                    support team.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Input area */}
        {/* Input area - fixed at bottom - Mobile Responsive: Reduced padding on mobile */}
        <div className='flex-shrink-0 w-full px-10 sm:px-4 md:px-8 lg:px-12 flex flex-col items-center py-2'>
          <div className='w-full max-w-[1200px]'>
            {/* Suggested Prompts - Mobile Responsive: Smaller text on mobile */}
            <div className='mt-2 mb-2'>
              {(() => {
                if (messages.length > 0) return null;

                const activeWorkspace = allListOfWorkspace.find(ws => ws.id === currentActiveWorkspace?.id) || currentActiveWorkspace;
                const agents = activeWorkspace?.agents || [];
                let allPrompts = [];

                for (const agent of agents) {
                  const constraints = agent.agent_constraints;
                  if (constraints?.prompt_template?.length > 0) {
                    allPrompts.push({
                      text: constraints.prompt_template[0],
                      variables: constraints.prompt_template_variable_name || []
                    });
                  } else if (agent.example_prompt) {
                    allPrompts.push({ text: agent.example_prompt, variables: [] });
                  }
                }

                const uniquePrompts = Array.from(new Map(allPrompts.filter(p => p.text && p.text.trim().length > 0).map(item => [item.text, item])).values());
                const displayPrompts = uniquePrompts.slice(0, 5);

                const onPromptClick = (promptItem) => {
                  let formattedPrompt = promptItem.text;
                  let shouldAutoSend = true;

                  if (promptItem.variables?.length > 0) {
                    shouldAutoSend = false;
                    for (const v of promptItem.variables) {
                      formattedPrompt = formattedPrompt.replace(`{{${v}}}`, `.__${v}__.`);
                    }
                  }

                  setInput(formattedPrompt);
                  if (shouldAutoSend) {
                    handleSendMessage(formattedPrompt);
                  }
                };

                if (displayPrompts.length > 0) {
                  return (
                    <>
                      <p className="text-[10px] sm:text-xs text-[#26215B] font-semibold mb-1.5">Suggested Prompts:</p>
                      <div className='flex flex-wrap gap-2 justify-start'>
                        {displayPrompts.map((promptItem) => (
                          <button
                            key={promptItem.text}
                            onClick={() => onPromptClick(promptItem)}
                            className="flex items-center justify-center text-center px-2 sm:px-2.5 py-1.5 sm:py-1 text-[10px] text-[#26215B] bg-white border border-[#DEE4EE] rounded-lg hover:bg-[#EAE8FF] hover:border-[#5C53C0] transition-all duration-200"
                          >
                            {promptItem.text}
                          </button>
                        ))}
                      </div>
                    </>
                  );
                }
                return null;
              })()}
            </div>
            {/* Check if workspace is expired */}
            {currentActiveWorkspaceSession?.is_expired && (
              <div className="mb-3 p-3 bg-gradient-to-br from-rose-50 to-red-50 border border-rose-200 rounded-lg shadow-sm">
                <div className="flex items-start gap-3">
                  <div className='relative flex-shrink-0'>
                    <div className='absolute inset-0 rounded-full ring-2 ring-rose-400 animate-ping'></div>
                    <img
                      src={NiaMascot_face}
                      alt='Bot'
                      className='w-8 h-8 rounded-full ring-2 ring-rose-200 relative'
                      onError={e => {
                        e.target.style.display = 'none'
                        console.warn('Failed to load bot avatar')
                      }}
                    />
                    <div className='absolute -bottom-1 -right-1 w-3 h-3 bg-rose-500 rounded-full flex items-center justify-center animate-bounce'>
                      <div className='w-1.5 h-1.5 bg-white rounded-full'></div>
                    </div>
                  </div>
                  <div className="flex-1">
                    <span className="font-semibold text-rose-900 text-sm block mb-1">
                      This workspace has expired and is no longer available.                  </span>
                    <p className="text-rose-700 text-xs leading-relaxed">
                      Create a new workspace to continue collaborating with your team.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <section
              className={`
          enhanced-textarea text-sm  transition-all duration-300 flex flex-col
          rounded-3xl relative
          ${loading && "opacity-50"}
          ${isDragging ? "border-2 border-dashed border-[#5C53C0] bg-blue-50/50" : ""}
        `}
              aria-label="File drop zone"
              onDrop={handleFilesDrop}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              style={{
                background: dropZoneBg,
                border: isDragging ? "2.5px dashed #3b82f6" : "2.5px solid transparent",
                boxShadow: "none"
              }}>

              {/* Drag Overlay */}
              {isDragging && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-blue-50/90 rounded-3xl backdrop-blur-[1px] transition-all duration-200 pointer-events-none">
                  <div className="flex flex-col items-center animate-bounce text-blue-500">
                    <svg width="13" height="21" viewBox="0 0 13 21" fill="none" xmlns="http://www.w3.org/2000/svg" className="mb-2">
                      <path d="M12.6877 13.9564C12.6877 15.7157 12.0702 17.2129 10.8353 18.4478C9.60032 19.6827 8.10318 20.3002 6.34383 20.3002C4.58447 20.3002 3.08733 19.6827 1.8524 18.4478C0.617466 17.2129 0 15.7157 0 13.9564V4.56754C0 3.29878 0.444068 2.22033 1.3322 1.3322C2.22034 0.444067 3.29879 0 4.56755 0C5.83632 0 6.91477 0.444067 7.80291 1.3322C8.69104 2.22033 9.13511 3.29878 9.13511 4.56754V13.4489C9.13511 14.2271 8.86444 14.8868 8.3231 15.4282C7.78176 15.9695 7.122 16.2402 6.34383 16.2402C5.56565 16.2402 4.90589 15.9695 4.36455 15.4282C3.82321 14.8868 3.55254 14.2271 3.55254 13.4489V5.07505C3.55254 4.78746 3.64981 4.5464 3.84436 4.35186C4.0389 4.15731 4.27997 4.06004 4.56755 4.06004C4.85514 4.06004 5.09621 4.15731 5.29075 4.35186C5.48529 4.5464 5.58257 4.78746 5.58257 5.07505V13.4489C5.58257 13.6688 5.65446 13.8507 5.79826 13.9944C5.94205 14.1382 6.12391 14.2101 6.34383 14.2101C6.56375 14.2101 6.7456 14.1382 6.88939 13.9944C7.03319 13.8507 7.10508 13.6688 7.10508 13.4489V4.56754C7.08817 3.85704 6.83864 3.25649 6.35651 2.7659C5.87438 2.27531 5.27806 2.03002 4.56755 2.03002C3.85705 2.03002 3.2565 2.27531 2.76591 2.7659C2.27532 3.25649 2.03002 3.85704 2.03002 4.56754V13.9564C2.01311 15.1575 2.42757 16.1767 3.27341 17.0141C4.11926 17.8515 5.14273 18.2702 6.34383 18.2702C7.52801 18.2702 8.53456 17.8515 9.36349 17.0141C10.1924 16.1767 10.6238 15.1575 10.6576 13.9564V5.07505C10.6576 4.78746 10.7549 4.5464 10.9494 4.35186C11.144 4.15731 11.3851 4.06004 11.6726 4.06004C11.9602 4.06004 12.2013 4.15731 12.3958 4.35186C12.5904 4.5464 12.6877 4.78746 12.6877 5.07505V13.9564Z" fill="currentColor" />
                    </svg>
                    <span className="font-semibold text-base">Drop files to upload</span>
                  </div>
                </div>
              )}

              {/* Embedding Progress Display - Styled like InputComponent */}
              {/* Combined File Display - Styled exactly like InputComponent */}
              {(embeddingFiles.length > 0 || attachedDocuments.length > 0) && (
                <div className="space-y-3 px-3 pt-2 pb-1">
                  <div className="flex overflow-x-auto thin-light-scrollbar pb-1 gap-2 items-center">
                    {/* Render Uploading Files (embeddingFiles) */}
                    {embeddingFiles.map(file => {
                      const onRemoveFile = (e) => handleRemoveEmbeddingFile(e, file.uid);
                      return (
                        <div
                          key={file.uid}
                          className="flex-shrink-0 min-w-[150px] max-w-[170px] bg-[#EFF6FF] border border-[#e2e8f0] rounded-xl pl-3 pr-1 py-2 transition-all duration-200 group"
                        >
                          <div className="flex items-center space-x-2">
                            <div className="flex-shrink-0">
                              {(() => {
                                if (file.status === 'uploading' || file.status === 'embedding') {
                                  return <Loader2 className="animate-spin text-indigo-500 w-4 h-4" />;
                                } else if (file.status === 'completed') {
                                  return <CheckCircleFilled className="text-emerald-500 w-4 h-4" />;
                                } else if (file.status === 'error') {
                                  return <WarningFilled className="text-rose-500 w-4 h-4" />;
                                } else {
                                  return <PaperClipOutlined className="text-slate-500 w-4 h-4" />;
                                }
                              })()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium text-slate-900 truncate" title={file.name}>
                                {file.name}
                              </div>
                              <div className="text-xs text-slate-500 font-medium">
                                {formatFileSize(file.size)}
                              </div>
                            </div>
                            <Tooltip title="Remove file">
                              <button
                                onClick={onRemoveFile}
                                className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                              >
                                <CloseOutlined className="text-xs" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>
                      );
                    })}

                    {/* Render Attached Documents (attachedDocuments) */}
                    {attachedDocuments.map(doc => {
                      const isActivity = doc.source === 'activity';
                      return (
                        <Tooltip key={doc.id} title={doc.fileName} placement="top">
                          <div
                            className={`flex-shrink-0 inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full border transition-all duration-200 max-w-[200px] ${isActivity
                              ? 'bg-[#F5F3FF] border-[#c4b5fd]'
                              : 'bg-[#EFF6FF] border-[#bfdbfe]'
                              }`}
                          >
                            {/* Icon */}
                            {isActivity
                              ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
                                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                              </svg>
                              : <PaperClipOutlined className="text-blue-500 flex-shrink-0" style={{ fontSize: 11 }} />
                            }

                            {/* Filename */}
                            <span className={`text-[11px] font-medium truncate max-w-[90px] ${isActivity ? 'text-purple-800' : 'text-blue-800'
                              }`}>{doc.fileName}</span>

                            {/* Badge */}
                            <span className={`flex-shrink-0 text-[8px] font-bold uppercase tracking-wide px-1 py-0.5 rounded-full ${isActivity ? 'bg-purple-200 text-purple-700' : 'bg-blue-200 text-blue-700'
                              }`}>
                              {isActivity ? 'Ref' : 'Upload'}
                            </span>

                            {/* Remove */}
                            <button
                              onClick={(e) => { e.stopPropagation(); removeDocumentReference(doc.id); }}
                              className={`flex-shrink-0 p-0.5 rounded-full transition-colors ${isActivity
                                ? 'text-purple-400 hover:bg-purple-200 hover:text-purple-700'
                                : 'text-blue-400 hover:bg-blue-200 hover:text-blue-700'
                                }`}
                            >
                              <CloseOutlined style={{ fontSize: 9 }} />
                            </button>
                          </div>
                        </Tooltip>
                      );
                    })}
                  </div>
                </div>
              )}

              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onKeyDown={handleKeyPress}
                placeholder={
                  (currentActiveWorkspace?.is_expired || currentActiveWorkspaceSession?.is_expired)
                    ? "Workspace has expired..."
                    : "Ask about your workspace..."
                }
                disabled={loading || currentActiveWorkspace?.is_expired || currentActiveWorkspaceSession?.is_expired}
                className="w-full min-w-0 border-0 shadow-none px-3 mt-2 mb-2 rounded-[20px]
          focus:ring-0 focus:outline-none focus:shadow-none
          bg-transparent text-base leading-relaxed text-gray-700 resize-none placeholder:text-[#717196]
          thin-light-scrollbar overflow-y-auto"
                style={{
                  resize: "none",
                  boxShadow: "none",
                  outline: "none",
                  minHeight: "24px",
                  maxHeight: "72px"
                }}
                rows={1}
                title={
                  (currentActiveWorkspace?.is_expired || currentActiveWorkspaceSession?.is_expired)
                    ? "This workspace has expired"
                    : ""
                }
              />

              {/* Action row (bottom overlay) */}
              <div className="flex items-center justify-between px-1 pb-2">
                <div className="flex items-center gap-2 ml-2">
                  <Tooltip title={sparkleTooltipTitle}>
                    <button
                      type="button"
                      onClick={handleSparkle}
                      disabled={sparkleLoading || !input.trim() || loading || isWorkspaceExpired}
                      className={`p-1.5 rounded-lg transition-all disabled:opacity-50 ${sparkleLoading ? "bg-gradient-to-r from-blue-500 via-purple-600 to-pink-500 text-white shadow-lg" : "hover:bg-[#5C53C0] hover:text-white text-[#5C53C0] bg-white/80"}`}
                    >
                      {sparkleLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkle className="w-5 h-5" />}
                    </button>
                  </Tooltip>
                  <Tooltip title={isUploadDisabled ? "File uploads are disabled for this agent" : "Upload documents"}>
                    <button
                      onClick={() => handleFileUpload()}
                      disabled={loading || isWorkspaceExpired || isUploadDisabled}
                      className="p-2 rounded-lg hover:bg-[#5C53C0] hover:text-white text-[#5C53C0] bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                    >
                      <svg width="14" height="17" viewBox="0 0 13 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12.6877 13.9564C12.6877 15.7157 12.0702 17.2129 10.8353 18.4478C9.60032 19.6827 8.10318 20.3002 6.34383 20.3002C4.58447 20.3002 3.08733 19.6827 1.8524 18.4478C0.617466 17.2129 0 15.7157 0 13.9564V4.56754C0 3.29878 0.444068 2.22033 1.3322 1.3322C2.22034 0.444067 3.29879 0 4.56755 0C5.83632 0 6.91477 0.444067 7.80291 1.3322C8.69104 2.22033 9.13511 3.29878 9.13511 4.56754V13.4489C9.13511 14.2271 8.86444 14.8868 8.3231 15.4282C7.78176 15.9695 7.122 16.2402 6.34383 16.2402C5.56565 16.2402 4.90589 15.9695 4.36455 15.4282C3.82321 14.8868 3.55254 14.2271 3.55254 13.4489V5.07505C3.55254 4.78746 3.64981 4.5464 3.84436 4.35186C4.0389 4.15731 4.27997 4.06004 4.56755 4.06004C4.85514 4.06004 5.09621 4.15731 5.29075 4.35186C5.48529 4.5464 5.58257 4.78746 5.58257 5.07505V13.4489C5.58257 13.6688 5.65446 13.8507 5.79826 13.9944C5.94205 14.1382 6.12391 14.2101 6.34383 14.2101C6.56375 14.2101 6.7456 14.1382 6.88939 13.9944C7.03319 13.8507 7.10508 13.6688 7.10508 13.4489V4.56754C7.08817 3.85704 6.83864 3.25649 6.35651 2.7659C5.87438 2.27531 5.27806 2.03002 4.56755 2.03002C3.85705 2.03002 3.2565 2.27531 2.76591 2.7659C2.27532 3.25649 2.03002 3.85704 2.03002 4.56754V13.9564C2.01311 15.1575 2.42757 16.1767 3.27341 17.0141C4.11926 17.8515 5.14273 18.2702 6.34383 18.2702C7.52801 18.2702 8.53456 17.8515 9.36349 17.0141C10.1924 16.1767 10.6238 15.1575 10.6576 13.9564V5.07505C10.6576 4.78746 10.7549 4.5464 10.9494 4.35186C11.144 4.15731 11.3851 4.06004 11.6726 4.06004C11.9602 4.06004 12.2013 4.15731 12.3958 4.35186C12.5904 4.5464 12.6877 4.78746 12.6877 5.07505V13.9564Z" fill="currentColor" />
                      </svg>
                    </button>
                  </Tooltip>
                </div>

                <div className="mr-2">
                  <Tooltip
                    title={getSendTooltip()}
                    placement="topRight"
                  >
                    <button
                      onClick={handleSendMessage}
                      disabled={(!input.trim() && embeddingFiles.length === 0 && attachedDocuments.length === 0) || loading || isWorkspaceExpired || isEmbeddingInProgress}
                      className="p-2 rounded-lg hover:bg-[#5C53C0] hover:text-white text-[#5C53C0] bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <SendHorizonal className="w-4 h-4" />
                      )}
                    </button>
                  </Tooltip>
                </div>
              </div>
            </section>
          </div>
        </div>
        {/* Footer */}
        <div className='mt-2'>
          <div className='w-full text-center text-[10px] bg-[#E7E7F4] p-1 text-[#717196]'>
            Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights Reserved.
          </div>
        </div>
      </div>

      {/* Draggable Divider */}
      <button
        type="button"
        aria-label="Resize sidebar"
        className={`hidden lg:block bg-gray-200 hover:bg-[#5C53C0] cursor-col-resize transition-all duration-500 ease-in-out flex-shrink-0 relative group
          ${isResizing ? 'bg-[#5C53C0]' : ''}
          ${isSidebarOpen ? 'w-1 opacity-100' : 'w-0 opacity-0 overflow-hidden'}
        `}
        onMouseDown={handleMouseDown}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsResizing(true); } }}
      >
        {/* Divider Handle Indicator */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex flex-col gap-0.5">
            <div className="w-1 h-1 bg-white rounded-full" />
            <div className="w-1 h-1 bg-white rounded-full" />
            <div className="w-1 h-1 bg-white rounded-full" />
          </div>
        </div>
      </button>

      {/* Sidebar - Right Side (Activity or Live Mode) */}
      {/* Mobile Overlay Backdrop */}
      <button
        type="button"
        aria-label="Close sidebar"
        className={`lg:hidden absolute inset-0 bg-black/20 backdrop-blur-[2px] z-40 transition-opacity duration-300 border-none ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onCloseSidebar}
      />

      <div
        className={`
              fixed lg:relative right-0 pt-0 pb-4 -top-[3px] bottom-0 h-full bg-white z-[45] lg:z-0
              shadow-[-4px_0_12px_rgba(0,0,0,0.1)] lg:shadow-none
              transition-all duration-500 ease-in-out
              flex flex-col overflow-hidden
              ${isSidebarOpen ? 'translate-x-0 opacity-100' : 'translate-x-full lg:translate-x-0 lg:opacity-0'}
            `}
        style={(() => {
          const isMobile = globalThis.innerWidth < 1024;
          let sidebarComputedWidth;
          if (isMobile) {
            sidebarComputedWidth = '300px';
          } else if (isSidebarOpen) {
            sidebarComputedWidth = sidebarWidth;
          } else {
            sidebarComputedWidth = 0;
          }
          return {
            width: sidebarComputedWidth,
            minWidth: isSidebarOpen ? '300px' : 0,
            maxWidth: isMobile ? '300px' : 'none'
          };
        })()}
      >


        {/* Sidebar Header with Activities Text and Toggles */}
        <div className="flex items-center justify-between pl-2 pr-3 bg-white/50 backdrop-blur-sm z-10">
          <Tooltip placement='left' title="Close sidebar">
            <button
              onClick={() => setIsSidebarOpen?.(false)}
              className=" rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all flex-shrink-0"
            >
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9.5 6.2V11.8C9.5 12.0333 9.6 12.1917 9.8 12.275C10 12.3583 10.1833 12.3167 10.35 12.15L12.8 9.7C13 9.5 13.1 9.26667 13.1 9C13.1 8.73333 13 8.5 12.8 8.3L10.35 5.85C10.1833 5.68333 10 5.64167 9.8 5.725C9.6 5.80833 9.5 5.96667 9.5 6.2ZM2 18C1.45 18 0.979167 17.8042 0.5875 17.4125C0.195833 17.0208 0 16.55 0 16V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H16C16.55 0 17.0208 0.195833 17.4125 0.5875C17.8042 0.979167 18 1.45 18 2V16C18 16.55 17.8042 17.0208 17.4125 17.4125C17.0208 17.8042 16.55 18 16 18H2ZM5 16V2H2V16H5ZM7 16H16V2H7V16Z" fill="#3C3394" />
              </svg>
            </button>
          </Tooltip>
          <Tabs
            activeKey={sidebarMode}
            onChange={(key) => { setSidebarMode?.(key); setIsSidebarOpen?.(true); }}
            size="small"
            className="flex-1 ml-2 [&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-nav::before]:!hidden [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[13px] [&_.ant-tabs-tab]:!px-3 [&_.ant-tabs-tab]:!pt-2.5 [&_.ant-tabs-tab]:!pb-2.5 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#3C3394] [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-ink-bar]:!h-[2.5px]"
            items={[
              {
                key: 'live', label: <span className="flex items-center px-3 gap-1.5"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 12C3 13.78 3.52784 15.5201 4.51677 17.0001C5.50571 18.4802 6.91131 19.6337 8.55585 20.3149C10.2004 20.9961 12.01 21.1743 13.7558 20.8271C15.5016 20.4798 17.1053 19.6226 18.364 18.364C19.6226 17.1053 20.4798 15.5016 20.8271 13.7558C21.1743 12.01 20.9961 10.2004 20.3149 8.55585C19.6337 6.91131 18.4802 5.50571 17.0001 4.51677C15.5201 3.52784 13.78 3 12 3C9.48395 3.00947 7.06897 3.99122 5.26 5.74L3 8" stroke="#585880" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 3V8H8" stroke="#585880" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M12 7V12L16 14" stroke="#585880" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>

                  History</span>
              },
              {
                key: 'activity', label: <span className="flex items-center px-3 gap-1.5"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22 12H19.52C19.083 11.9991 18.6577 12.1413 18.3091 12.405C17.9606 12.6686 17.708 13.0392 17.59 13.46L15.24 21.82C15.2249 21.8719 15.1933 21.9175 15.15 21.95C15.1067 21.9825 15.0541 22 15 22C14.9459 22 14.8933 21.9825 14.85 21.95C14.8067 21.9175 14.7751 21.8719 14.76 21.82L9.24 2.18C9.22485 2.12807 9.19327 2.08246 9.15 2.05C9.10673 2.01754 9.05409 2 9 2C8.94591 2 8.89327 2.01754 8.85 2.05C8.80673 2.08246 8.77515 2.12807 8.76 2.18L6.41 10.54C6.29246 10.9592 6.04138 11.3285 5.69486 11.592C5.34835 11.8555 4.92532 11.9988 4.49 12H2" stroke="#585880" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                  Activity</span>
              },
            ]}
          />

        </div>

        <div className="flex-1 overflow-hidden relative">
          <div
            className={`absolute inset-0 transition-all duration-500 ease-out transform ${sidebarMode === 'live'
              ? 'opacity-100 translate-x-0 scale-100 z-10'
              : 'opacity-0 -translate-x-10 scale-95 z-0 pointer-events-none'
              }`}
          >
            <LiveMode />
          </div>
          <div
            className={`absolute inset-0 transition-all duration-500 ease-out transform ${sidebarMode === 'activity'
              ? 'opacity-100 translate-x-0 scale-100 z-10'
              : 'opacity-0 translate-x-10 scale-95 z-0 pointer-events-none'
              }`}
          >
            <ActivityThread onAddDocumentReference={addDocumentReference} />
          </div>
        </div>
      </div>
    </div>
  )
}

WorkspaceChatbot.propTypes = {
  onAddDocumentReference: PropTypes.func,
  pendingDocReference: PropTypes.arrayOf(PropTypes.object),
  onPendingDocReferenceConsumed: PropTypes.func,
  sidebarMode: PropTypes.string,
  setSidebarMode: PropTypes.func,
  isSidebarOpen: PropTypes.bool,
  setIsSidebarOpen: PropTypes.func,
  onCloseSidebar: PropTypes.func,
}

export default WorkspaceChatbot