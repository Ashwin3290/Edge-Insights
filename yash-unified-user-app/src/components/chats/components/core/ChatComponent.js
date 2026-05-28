/* global globalThis */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import * as Icons from 'lucide-react'
import InputComponent from '../input/InputComponent'
import LoadingIndicator from '../message/LoadingIndicator'
import { useDispatch, useSelector } from 'react-redux'
import { message } from 'antd'
import PropTypes from 'prop-types'
import { SkeletonUtility } from '../../../../utils/skeleton/SkeletonUtility'
import { setCurrentActiveAgent, setCurrentActiveSession, setChatContentTab } from '../../../../redux/features/chat/chatSlice'
import CurrentAgentIndicator from '../utility/CurrentAgentIndicator'
import SessionFilesUploadedAndArchived from './SessionFilesUploadedAndArchived'
import { URL, SHOW_RESPONSE_METRICS, generalChatPrompts } from '../../../../utils/constants'
import ThinkingIndicator from '../message/ThinkingIndicator'
import { postService, putService } from '../../../../Services'
import ReportIssueButton from '../utility/ReportIssueButton'
import {
  safeCopyToClipboard,
  formatFileSize,
  formatResponseTime,
  formatTimestamp,
  safeFormatTimestamp
} from '../../../../utils/chatUtils'
import { getPresignedUrl } from '../../../../utils/fileUploadHelper'
import LiveCounter from '../message/LiveCounter'
import MessageItem from '../message/MessageItem'
import { toBlob } from 'html-to-image'
import { createSupportTicket } from '../../../../redux/features/chat/chatActions'
import { mascotFaceUrl, logoAnimatedUrl } from '../../../../utils/brandAssets'

const ENABLE_DOWNVOTE_SCREENSHOT = false

const NiaMascot_face = globalThis.location.origin + mascotFaceUrl
const nia_logo_animated = globalThis.location.origin + logoAnimatedUrl

function extractMainFunction(agent) {
  for (const industry of agent.industries || []) {
    for (const department of industry.departments || []) {
      for (const func of department.functions || []) {
        if (func.function_name) return func.function_name
      }
    }
  }
  return null
}

function parseMessageTimestamp(ts) {
  const date = new Date(ts)
  if (!Number.isNaN(date.getTime()) || typeof ts !== 'string') {
    return date
  }
  const cleaned = ts.replaceAll(/\.\d+(\+\d{2}:\d{2})?$/g, '').replaceAll(' ', 'T')
  const iso = cleaned.includes('Z') || cleaned.includes('+') ? cleaned : `${cleaned}Z`
  return new Date(iso)
}

function findTargetMessage(messages, pendingRequestMessageId) {
  if (pendingRequestMessageId) {
    const found = messages.find(m => m.id === pendingRequestMessageId)
    if (found) return found
  }
  return [...messages].reverse().find(m => m.sender === 'user') || null
}

function calculateResponseTime(messages, idx, sender, timestamp) {
  if (sender !== 'bot' || idx === 0) return null
  let prevUserMsgIdx = idx - 1
  while (prevUserMsgIdx >= 0 && messages[prevUserMsgIdx]?.sender !== 'user') {
    prevUserMsgIdx--
  }
  if (prevUserMsgIdx < 0) return null
  return new Date(timestamp).getTime() - new Date(messages[prevUserMsgIdx].timestamp).getTime()
}

function getGridColumns(count) {
  if (count === 2) return 'repeat(2, 1fr)'
  if (count === 3) return 'repeat(3, 1fr)'
  return 'repeat(auto-fit, minmax(140px, 1fr))'
}

function resolveAgentIcon(currentActiveAgent) {
  if (currentActiveAgent?.agent_logo && Icons[currentActiveAgent.agent_logo]) {
    return Icons[currentActiveAgent.agent_logo]
  }
  return Icons.Bot
}

function renderEmptyStateContent(currentActiveAgent) {
  const agentName = currentActiveAgent?.agent_name || 'NIA Helper Agent'
  const isNia = /nia/i.test(agentName) && /helper/i.test(agentName)

  return (
    <>
      <div className='flex items-center bg-[#FFFFFF] p-1 px-3 rounded-2xl gap-2 mb-2'>
        {isNia ? (
          <span
            className='flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center overflow-hidden'
            style={{ background: 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)' }}
          >
            <img src={NiaMascot_face} alt='Nia' className='w-full h-full object-cover' />
          </span>
        ) : (
          <span className='flex-shrink-0 w-7 h-7  flex items-center justify-center'>
            {(() => {
              const AgentIcon = resolveAgentIcon(currentActiveAgent)
              return <AgentIcon size={18} className='text-[#585880]' />
            })()}
          </span>
        )}
        <span className='text-[#10101D] font-semibold text-sm sm:text-base'>
          {agentName}
        </span>
      </div>
      <span className='text-[#2E2E49] text-base sm:text-lg md:text-xl mt-1 text-center px-4'>
        {currentActiveAgent?.example_prompt || `How can I help you today?`}
      </span>
    </>
  )
}

const useChatKeyboardNavigation = (chatContainerRef) => {
  const [showErrorDetails, setShowErrorDetails] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setShowErrorDetails(prev => !prev);
      }
    };
    globalThis.addEventListener('keydown', handleKeyDown);
    return () => globalThis.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.isContentEditable
      ) {
        return;
      }

      const scrollAmount = 240;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        chatContainerRef?.current?.scrollBy({ top: -scrollAmount, behavior: 'smooth' });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        chatContainerRef?.current?.scrollBy({ top: scrollAmount, behavior: 'smooth' });
      }
    };

    globalThis.addEventListener('keydown', handleKeyDown);
    return () => globalThis.removeEventListener('keydown', handleKeyDown);
  }, [chatContainerRef]);

  return { showErrorDetails };
};

const ChatLoadingIndicator = ({
  loading,
  isBatch,
  pendingRequestMessageId,
  pendingRequestUniqueId,
  sessionId,
  requestStartTime
}) => {
  if (!loading) return null;
  const loadingWrapperClass = isBatch ? "" : "max-w-lg rounded-lg bg-[#E7E7E7] animate-pulse";
  return (
    <div className="flex flex-col mt-3 justify-start">
      <div className="flex items-start">
                { process.env.REACT_APP_BRAND === 'neupac' ? (
<img src={nia_logo_animated} alt="NEUPAC"
          className='w-6 h-6 object-cover rounded-full flex-shrink-0 mt-1 mr-2 '
        />
        ) : (
        <img src={nia_logo_animated} alt="NIA" className="w-10 h-6 object-cover rounded-full flex-shrink-0 mt-1" />
        )}
        <div className={loadingWrapperClass}>
          <LoadingIndicator
            pendingRequestMessageId={pendingRequestMessageId}
            pendingRequestUniqueId={pendingRequestUniqueId}
            sessionId={sessionId}
          />
        </div>
      </div>
      {SHOW_RESPONSE_METRICS && requestStartTime && (
        <div className="flex items-center mt-2 ml-10">
          <span className="text-xs text-gray-500">Waiting for response</span>
          <LiveCounter startTime={requestStartTime} />
        </div>
      )}
      <ThinkingIndicator
        pendingRequestMessageId={pendingRequestMessageId}
        pendingRequestUniqueId={pendingRequestUniqueId}
        sessionId={sessionId}
      />
    </div>
  );
};

ChatLoadingIndicator.propTypes = {
  loading: PropTypes.bool,
  isBatch: PropTypes.bool,
  pendingRequestMessageId: PropTypes.string,
  pendingRequestUniqueId: PropTypes.string,
  sessionId: PropTypes.string,
  requestStartTime: PropTypes.number
};

const ErrorDisplay = ({ error, showDetails, errorDetail, errorTraceId, onRetry }) => {
  if (!error) return null;
  const errorText = typeof error === 'string' ? error : "I encountered an issue while processing your request.";
  return (
    <div className="mb-4 mx-7 overflow-hidden rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 shadow-sm">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 rounded-full ring-2 ring-blue-400 animate-ping"></div>
            <img src={NiaMascot_face} alt="Assistant" className="w-10 h-10 rounded-full ring-2 ring-blue-200 shadow-sm relative" />
            <div className="absolute -bottom-2 -right-2.5 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center animate-bounce">
              <div className="w-2 h-2 bg-white rounded-full"></div>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <h4 className="text-sm font-semibold text-blue-900">Nia</h4>
              <span className="px-2 py-0.5 text-xs font-medium text-blue-700 bg-blue-100 rounded-full">Just now</span>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">{errorText}</p>
            {showDetails && (errorDetail || errorTraceId) && (
              <div className="mt-2 bg-red-50/50 border border-red-100 rounded-md overflow-hidden">
                <div className="px-2 py-1 bg-red-50 border-b border-red-100 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-red-700 flex items-center gap-1.5"><Icons.AlertCircle size={10} />Technical Details</span>
                </div>
                <div className="p-2 space-y-2">
                  <div className="text-[11px] text-red-600 font-mono break-words whitespace-pre-wrap bg-white/50 px-1.5 py-1 rounded border border-red-100/50">
                    {typeof errorDetail === 'string' ? errorDetail : JSON.stringify(errorDetail, null, 2)}
                  </div>
                </div>
              </div>
            )}
          </div>
          <button className="flex-shrink-0 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 shadow-sm transition-all" onClick={onRetry}>Try Again</button>
          <ReportIssueButton error={error} errorTraceId={errorTraceId} errorDetail={errorDetail} is_chat={true} />
        </div>
      </div>
    </div>
  );
};

ErrorDisplay.propTypes = {
  error: PropTypes.string,
  showDetails: PropTypes.bool,
  errorDetail: PropTypes.any,
  errorTraceId: PropTypes.string,
  onRetry: PropTypes.func
};

const SuggestedPrompts = ({ agent, prompts, onSelect }) => {
  if (agent?.is_mcp === true && agent?.oauth_connected === false) {
    return null
  }

  const agentName = agent?.agent_name || 'NIA Helper Agent'
  const isNia = /nia/i.test(agentName) && /helper/i.test(agentName)

  // For NIA Helper, we prefer general prompts. For others, we prefer their specific prompt templates.
  const displayPrompts = isNia
    ? (prompts || [])
    : (agent?.agent_constraints?.prompt_template?.length > 0
      ? agent.agent_constraints.prompt_template
      : (prompts || []))

  if (!displayPrompts || displayPrompts.length === 0) return null

  return (
    <div className='mt-2 mb-2'>
      <p className='text-xs text-[#26215B] font-semibold mb-1.5'>Suggested Prompts:</p>
      <div className='flex flex-wrap gap-1.5 justify-left'>
        {displayPrompts.slice(0, 5).map(prompt => (
          <button
            key={prompt}
            onClick={() => onSelect(prompt)}
            className='px-2 py-1 text-[10px] text-[#26215B] bg-white border border-[#DEE4EE] rounded-lg hover:bg-[#EAE8FF]'
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  )
}

SuggestedPrompts.propTypes = {
  agent: PropTypes.object,
  prompts: PropTypes.array,
  onSelect: PropTypes.func
};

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

const formatFileSizeNumber = (bytes) => {
  if (bytes === 0) return "0B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + sizes[i];
};


const ChatComponent = ({
  messages = [],
  loading = false,
  pendingRequestMessageId = null,
  pendingRequestUniqueId = null,
  sessionId = null,
  error = null,
  errorDetail = null,
  errorTraceId = null,
  chatContainerRef,
  handleScroll,
  messagesEndRef,
  showUpArrow = false,
  showDownArrow = false,
  speech = { isSupported: false, isSpeaking: false, currentSpeakingId: null },
  copyToClipboard,
  input = '',
  setInput,
  uploadedFiles = [],
  uploadingFiles = [],
  onInputChange,
  handleSendMessage,
  handleUploadFile,
  handleRemoveFile,
  handleRemoveUploadingFile,
  onSparkle,
  promptEnhancerLoading = false,
  handleSpeechToggle,
  currentActiveTeams = null,
  speechToText = { isListening: false },
  onFilesDrop
}) => {
  const [contentTab, setContentTab] = useState('chat')
  const dispatch = useDispatch()
  const { currentActiveSession, conversations, currentActiveAgent } = useSelector(state => state.chat)
  const tokenUsageByTeam = useSelector(state => state.chat.tokenUsageByTeam?.data)
  const getTokenUsageByTeamLoading = useSelector(state => state.chat.tokenUsageByTeam?.loading) ?? false


  // Pre-defined feedback options
  const feedbackOptions = [
    'Not factually correct',
    "Didn't follow instructions",
    'Offensive/Unsafe',
    'Wrong language',
    'Poorly formatted',
    'Generic/Bland'
  ]

  const extractFileKey = useCallback(file => {
    if (typeof file === 'string') {
      const s3Match = /s3\.amazonaws\.com\/(.+)/.exec(file)
      return s3Match ? { key: s3Match[1], directUrl: null } : { key: null, directUrl: file }
    }
    if (file.key) return { key: file.key, directUrl: null }
    if (file.url) {
      const s3Match = /s3\.amazonaws\.com\/(.+)/.exec(file.url)
      return { key: s3Match ? s3Match[1] : null, directUrl: null }
    }
    return { key: null, directUrl: null }
  }, [])

  const handleFileClick = useCallback(async file => {
    try {
      console.log('Clicked on file:', file)

      if (!file) {
        message.error('Invalid file')
        return
      }

      const { key, directUrl } = extractFileKey(file)

      if (directUrl) {
        globalThis.open(directUrl, '_blank')
        return
      }

      if (!key) {
        message.error('Unable to extract file key')
        return
      }

      const url = await getPresignedUrl(key)
      if (url && /^https?:\/\//i.test(url)) {
        globalThis.open(url, '_blank')
      } else {
        message.error('Unable to open file')
      }
    } catch (error) {
      console.error('Error handling file click:', error)
      message.error('Error opening file')
    }
  }, [extractFileKey])

  // Handle file download with presigned URL
  const handleFileDownload = useCallback(async file => {
    try {
      console.log('Clicked on file:', file)

      const url = await getPresignedUrlForDownload(file?.file_url)
      if (url && /^https?:\/\//i.test(url)) {
        globalThis.open(url, '_blank')
      } else {
        message.error('Unable to open file')
      }
    } catch (error) {
      console.error('Error handling file click:', error)
      message.error('Error opening file')
    }
  }, [])

  // Generate presigned URL for download when appear in response
  const getPresignedUrlForDownload = async key => {
    // Input validation
    if (!key || typeof key !== 'string') {
      console.warn('Invalid key provided to getPresignedUrl:', key)
      return null
    }

    try {
      const response = await postService(`${URL}/generate-s3-presigned-urls`, {
        action: 'download',
        documents: [{ key }]
      })

      const url = response?.data?.data?.documents?.[0]?.url

      if (!url) {
        console.warn('No URL found in response:', response)
        return null
      }

      return url
    } catch (error) {
      console.error('Presigned URL error:', error)
      return null
    }
  }

  // Safe scroll handlers with fallbacks - Scroll by ~10 lines
  const safeScrollToTop = useCallback(() => {
    try {
      if (chatContainerRef?.current) {
        chatContainerRef.current.scrollBy({
          top: -240, // Approximately 10 lines
          behavior: 'smooth'
        })
      }
    } catch (error) {
      console.error('Error scrolling up:', error)
    }
  }, [chatContainerRef])

  const safeScrollToBottom = useCallback(() => {
    try {
      if (chatContainerRef?.current) {
        chatContainerRef.current.scrollBy({
          top: 240, // Approximately 10 lines
          behavior: 'smooth'
        })
      }
    } catch (error) {
      console.error('Error scrolling down:', error)
    }
  }, [chatContainerRef])

  const scrollToBottomFull = useCallback(() => {
    try {
      const container = chatContainerRef?.current
      if (!container) return
      const start = container.scrollTop
      const end = container.scrollHeight - container.clientHeight
      if (end <= start) return
      const duration = 350
      const startTime = performance.now()
      const animate = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        const ease = 1 - Math.pow(1 - progress, 3) // ease-out cubic
        container.scrollTop = start + (end - start) * ease
        if (progress < 1) requestAnimationFrame(animate)
      }
      requestAnimationFrame(animate)
    } catch (error) {
      console.error('Error scrolling to bottom:', error)
    }
  }, [chatContainerRef])

  // Safe speech handlers
  const safeSpeechToggle = useCallback(
    (text, id) => {
      try {
        if (speech?.toggle && typeof speech.toggle === 'function') {
          speech.toggle(text, id)
        } else if ('speechSynthesis' in globalThis) {
          // Fallback speech synthesis
          if (globalThis.speechSynthesis.speaking) {
            globalThis.speechSynthesis.cancel()
          } else {
            const utterance = new SpeechSynthesisUtterance(text)
            globalThis.speechSynthesis.speak(utterance)
          }
        }
      } catch (error) {
        console.error('Error with speech toggle:', error)
        message.error('Speech synthesis error')
      }
    },
    [speech]
  )

  const safeSpeechStop = useCallback(() => {
    try {
      if (speech?.stop && typeof speech.stop === 'function') {
        speech.stop()
      } else if ('speechSynthesis' in globalThis) {
        globalThis.speechSynthesis.cancel()
      }
    } catch (error) {
      console.error('Error stopping speech:', error)
    }
  }, [speech])

  // Safe event handlers
  const safeHandleSendMessage = useCallback(() => {
    try {
      if (typeof handleSendMessage === 'function') {
        handleSendMessage()
      }
    } catch (error) {
      console.error('Error sending message:', error)
      message.error('Failed to send message')
    }
  }, [handleSendMessage])

  useEffect(() => safeSpeechStop(), [currentActiveSession?.session_id])

  useEffect(() => {
    dispatch(setChatContentTab('chat'))
  }, [currentActiveSession?.session_id])

  const [feedbackState, setFeedbackState] = useState({})
  const [localVotes, setLocalVotes] = useState({})
  const [htmlPresignedUrls, setHtmlPresignedUrls] = useState({})
  const [htmlPreviewLoading, setHtmlPreviewLoading] = useState({})
  const [requestStartTime, setRequestStartTime] = useState(null)
  const [isFeedbackSubmitting, setIsFeedbackSubmitting] = useState({})

  useEffect(() => {
    if (!loading) { setRequestStartTime(null); return; }
    if (!Array.isArray(messages) || messages.length === 0) return;
    const targetMessage = findTargetMessage(messages, pendingRequestMessageId);
    if (!targetMessage?.timestamp) return;
    const date = parseMessageTimestamp(targetMessage.timestamp);
    if (Number.isNaN(date.getTime())) return;
    const startTime = date.getTime();
    setRequestStartTime(Math.min(startTime, Date.now()));
  }, [loading, messages, pendingRequestMessageId]);

  const { showErrorDetails } = useChatKeyboardNavigation(chatContainerRef);

  const handleVote = async (
    messageId,
    vote,
    feedback = '',
    selectedOptions = []
  ) => {
    console.log(messageId)
    // ✅ Update locally first
    setLocalVotes(prev => ({ ...prev, [messageId]: vote }))

    try {
      // Combine selected options and custom feedback
      const finalFeedback = [
        ...selectedOptions,
        ...(feedback.trim() ? [feedback.trim()] : [])
      ].join(', ')

      await putService(`${URL}/messages/${messageId}/feedback`, {
        vote,
        feedback: finalFeedback,
        updated_by: 'user'
      })

      message.success(
        'Thank you! Your feedback helps make NIA better for everyone'
      )
    } catch (error) {
      console.error(error)
      message.error('Error submitting feedback')
      // (optional) rollback local vote if error
      // setLocalVotes((prev) => ({...prev, [messageId]: null }));
    }
  }

  const handleThumbsDown = async (messageId) => {
    // Set the vote locally immediately
    setLocalVotes(prev => ({ ...prev, [messageId]: 'down' }))

    // Capture bot message context
    // Initiate support ticket workflow (screenshot first, then open feedback form)
    const userId = localStorage.getItem("user_id") || localStorage.getItem("user_email");
    if (!userId) {
      console.warn("User ID not found for ticket creation");
    }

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
                  width: document.documentElement.clientWidth,
                  height: document.documentElement.clientHeight,
                  canvasWidth: document.documentElement.clientWidth,
                  canvasHeight: document.documentElement.clientHeight,
                  filter: (node) => node.tagName !== 'IFRAME' && node.tagName !== 'SCRIPT'
                });
                if (b) return b;
              } catch (err) {
                if (i === retries - 1) throw err;
                await new Promise(res => setTimeout(res, 500));
              }
            }
          };

          const blob = await fetchWithRetry();

          if (blob) {
            const userName = localStorage.getItem('user_name') || 'User';
            const agentName = currentActiveAgent?.agent_name || 'Agent';
            const timestamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
            const safeName = `screenshot_downvote_${userName}_${agentName}_${timestamp}.png`.replaceAll(/[^a-zA-Z0-9._-]/g, '_');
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
        console.error("Thumbs down screenshot failed:", err);
      }
    }

    setFeedbackState(prev => ({
      ...prev,
      [messageId]: { ...prev[messageId], showForm: true, feedback: '', selectedOptions: [] }
    }))

    // Scroll the feedback form into view after it renders
    setTimeout(() => {
      const feedbackForm = document.querySelector(`[data-feedback-form="${messageId}"]`)
      if (feedbackForm) {
        feedbackForm.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest'
        })
      }
    }, 100)
  }

  const handleFeedbackSubmit = async messageId => {
    const feedback = feedbackState[messageId]?.feedback || ''
    const selectedOptions = feedbackState[messageId]?.selectedOptions || []
    const screenshot = feedbackState[messageId]?.screenshot

    if (!feedback.trim() && selectedOptions.length === 0) {
      message.warning(
        'Please select at least one option or provide custom feedback'
      )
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
            title: `Bot Response Issue - Downvote - ${currentActiveAgent?.agent_name || 'N/A'}`,
            subject_id: 10,
            description: `Reported Message ID: ${messageId}\n\nMessage Content:\n${text ? text.substring(0, 2000) : 'No content'}\n\nAgent: ${currentActiveAgent?.agent_name || 'N/A'}\nTeam: ${currentActiveTeams?.team_name || 'N/A'}\nCategory: Bot Downvote`,
            status: "open",
            priority: "medium",
            type: "issue",
            agent: currentActiveAgent?.agent_name || "N/A",
            support_documents: supportDocuments,
          };
          await dispatch(createSupportTicket(payload)).unwrap();
          console.log("Support ticket created on feedback submission");
        } catch (err) {
          console.error("Failed to process ticket on submission:", err);
        }
      }

      // --- Submit Vote & Feedback ---
      await handleVote(messageId, 'down', feedback, selectedOptions)

      // Hide the feedback form and clear state
      setFeedbackState(prev => {
        const updated = { ...prev }
        delete updated[messageId]
        return updated
      })
    } catch (err) {
      console.error("Feedback submission failed:", err);
    } finally {
      setIsFeedbackSubmitting(prev => {
        const updated = { ...prev }
        delete updated[messageId]
        return updated
      })
    }
  }

  const handleFeedbackCancel = messageId => {
    // Remove the vote if user cancels
    setLocalVotes(prev => {
      const updated = { ...prev }
      delete updated[messageId]
      return updated
    })

    // Hide the feedback form and clear state
    setFeedbackState(prev => {
      const updated = { ...prev }
      delete updated[messageId]
      return updated
    })
  }

  const updateFeedbackText = (messageId, text) => {
    setFeedbackState(prev => ({
      ...prev,
      [messageId]: {
        ...prev[messageId],
        feedback: text
      }
    }))
  }

  const handleOptionChange = (messageId, option, checked) => {
    setFeedbackState(prev => ({
      ...prev,
      [messageId]: {
        ...prev[messageId],
        selectedOptions: checked
          ? [...(prev[messageId]?.selectedOptions || []), option]
          : (prev[messageId]?.selectedOptions || []).filter(
            opt => opt !== option
          )
      }
    }))
  }

  const safeHandleInputChange = useCallback(
    value => {
      try {
        if (typeof onInputChange === 'function') {
          onInputChange(value)
        }
      } catch (error) {
        console.error('Error handling input change:', error)
      }
    },
    [onInputChange]
  )


  const agentClickHandler = agent => {
    dispatch(setCurrentActiveSession(null))
    dispatch(setCurrentActiveAgent(agent))
  }

  // Track the last successfully loaded session ID to prevent skeleton flash on same-session updates
  const lastLoadedSessionIdRef = useRef(null)

  useEffect(() => {
    if (!conversations?.loading && currentActiveSession?.session_id) {
      lastLoadedSessionIdRef.current = currentActiveSession.session_id
    }
  }, [conversations?.loading, currentActiveSession?.session_id])

  return (
    <div className='relative w-full h-full'>

      <div className='chatbot-input-wrapper relative'>
        <CurrentAgentIndicator onContentTabChange={setContentTab} />

        {contentTab === 'files' ? (
          <SessionFilesUploadedAndArchived agent={currentActiveAgent} />
        ) : (
          <div className='flex flex-row input-component-container'>
            <div className='flex flex-col transition-all duration-300 ease-in-out w-full h-full'>
              {/* Messages Container and Message Loading Container */}
              {!conversations?.loading ||
                !currentActiveSession?.session_id ||
                currentActiveSession?.session_id === lastLoadedSessionIdRef.current ? (
                <div
                  ref={chatContainerRef}
                  className='flex-1 overflow-y-auto scrollbar-hidden p-2 sm:p-3 px-2 sm:px-3 space-y-2 min-h-0 chat-messages-container animate-fadeIn'
                  onScroll={handleScroll}
                >
                  {/* Centered Agent Display when no messages */}
                  {(!Array.isArray(messages) || messages.length === 0) &&
                    (!currentActiveSession?.session_id || currentActiveSession?.session_id === lastLoadedSessionIdRef.current) && (
                      <div className='flex flex-col items-center justify-center h-full'>
                        {renderEmptyStateContent(currentActiveAgent)}
                      </div>
                    )}

                  {Array.isArray(messages) &&
                    messages.map((msg, idx) => (
                      <MessageItem
                        key={msg?.id || `${msg?.sender}-${msg?.timestamp}-${idx}`}
                        msg={msg}
                        idx={idx}
                        currentActiveAgent={currentActiveAgent}
                        agentClickHandler={agentClickHandler}
                        extractMainFunction={extractMainFunction}
                        setInput={setInput}
                        onRemoveFile={handleRemoveFile}
                        onRemoveUploadingFile={handleRemoveUploadingFile}
                        handleFileClick={handleFileClick}
                        handleFileDownload={handleFileDownload}
                        handleVote={handleVote}
                        handleThumbsDown={handleThumbsDown}
                        handleFeedbackCancel={handleFeedbackCancel}
                        handleFeedbackSubmit={handleFeedbackSubmit}
                        handleOptionChange={handleOptionChange}
                        updateFeedbackText={updateFeedbackText}
                        safeSpeechToggle={safeSpeechToggle}
                        safeSpeechStop={safeSpeechStop}
                        safeCopyToClipboard={safeCopyToClipboard}
                        copyToClipboard={copyToClipboard}
                        feedbackState={feedbackState}
                        localVotes={localVotes}
                        htmlPresignedUrls={htmlPresignedUrls}
                        setHtmlPresignedUrls={setHtmlPresignedUrls}
                        htmlPreviewLoading={htmlPreviewLoading}
                        setHtmlPreviewLoading={setHtmlPreviewLoading}
                        getPresignedUrl={getPresignedUrl}
                        speech={speech}
                        feedbackOptions={feedbackOptions}
                        getGridColumns={getGridColumns}
                        formatFileSize={formatFileSize}
                        safeFormatTimestamp={safeFormatTimestamp}
                        formatTimestamp={formatTimestamp}
                        calculateResponseTime={calculateResponseTime}
                        formatResponseTime={formatResponseTime}
                        SHOW_RESPONSE_METRICS={SHOW_RESPONSE_METRICS}
                        messages={messages}
                        NiaMascot_face={NiaMascot_face}
                        isFeedbackSubmitting={isFeedbackSubmitting}
                      />
                    ))}

                  {/* Loading Indicator */}
                  <ChatLoadingIndicator
                    loading={loading}
                    isBatch={currentActiveAgent?.is_batch_processing_enabled}
                    pendingRequestMessageId={pendingRequestMessageId}
                    pendingRequestUniqueId={pendingRequestUniqueId}
                    sessionId={sessionId}
                    requestStartTime={requestStartTime}
                  />

                  {/* Error Message */}
                  <ErrorDisplay
                    error={error}
                    showDetails={showErrorDetails}
                    errorDetail={errorDetail}
                    errorTraceId={errorTraceId}
                    onRetry={safeHandleSendMessage}
                  />

                  <div ref={messagesEndRef} />
                </div>
              ) : (
                <div className='flex-1 overflow-y-auto scrollbar-hidden p-3 px-3 space-y-2 min-h-0 chat-messages-container'>
                  <SkeletonUtility type='conversation-pairs' pairs={10} />
                </div>
              )}

              {/* Scroll Navigation */}
              {Array.isArray(messages) && messages.length > 0 && (showUpArrow || showDownArrow) && (
                <div className='absolute right-[5px] bottom-52 transform -translate-y-1/2 flex flex-col space-y-2 z-10'>
                  {showUpArrow && (
                    <button onClick={safeScrollToTop} className='bg-white border border-gray-300 rounded-full p-0.5 shadow-lg hover:bg-slate-50'>
                      <Icons.ChevronUp className='h-4 w-4 text-gray-600' />
                    </button>
                  )}
                  {showDownArrow && (
                    <button onClick={safeScrollToBottom} className='bg-white border border-gray-300 rounded-full p-0.5 shadow-lg hover:bg-gray-50'>
                      <Icons.ChevronDown className='h-4 w-4 text-gray-600' />
                    </button>
                  )}
                </div>
              )}

              {/* Scroll to Bottom Button - floating, does not affect layout */}
              {Array.isArray(messages) && messages.length > 0 && (
                <div
                  className='absolute bottom-36 left-1/2 -translate-x-1/2 z-30 pointer-events-none transition-all duration-300'
                  style={{ opacity: showDownArrow ? 1 : 0, transform: `translateX(-50%) translateY(${showDownArrow ? '0px' : '8px'})` }}
                >
                  <button
                    onClick={scrollToBottomFull}
                    disabled={!showDownArrow}
                    className='pointer-events-auto flex items-center gap-1 px-3 py-1 bg-white border border-gray-300 rounded-full shadow-md hover:bg-[#EAE8FF] hover:border-[#3E3696] transition-all text-xs text-gray-600 hover:text-[#3E3696]'
                  >
                    <Icons.ArrowDown className='h-3.5 w-3.5' />
                    <span>Jump to bottom</span>
                  </button>
                </div>
              )}

              {/* Input Component block */}
              <div className='bg-[#F6F6FD] px-5 py-2 sm:p-3 pb-2 flex-shrink-0 relative z-20'>
                {(!Array.isArray(messages) || messages.length === 0) && (
                  <SuggestedPrompts
                    agent={currentActiveAgent}
                    prompts={generalChatPrompts}
                    onSelect={setInput}
                  />
                )}

                {InputComponent ? (
                  <div className={!getTokenUsageByTeamLoading && tokenUsageByTeam?.cost_cap === 0 ? 'opacity-50 pointer-events-none grayscale' : ''}>
                    <InputComponent
                      input={input}
                      setInput={setInput}
                      loading={loading}
                      uploadedFiles={uploadedFiles}
                      uploadingFiles={uploadingFiles}
                      onInputChange={safeHandleInputChange}
                      onSendMessage={safeHandleSendMessage}
                      onUploadFile={handleUploadFile}
                      onFilesDrop={onFilesDrop}
                      onRemoveFile={handleRemoveFile}
                      onRemoveUploadingFile={handleRemoveUploadingFile}
                      isHomeState={false}
                      onSparkle={onSparkle}
                      onSparkleLoading={promptEnhancerLoading}
                      onSpeechToggle={handleSpeechToggle}
                      speechToText={speechToText}
                    />
                  </div>
                ) : (
                  <div className='text-gray-500 p-4 text-center'>Input component not available</div>
                )}
              </div>

              {/* Footer */}
              <div className='mt-2'>
                <div className='w-full text-center text-[10px] bg-[#E7E7F4] p-1 text-[#717196]'>
                  Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights Reserved.
                </div>
              </div>
            </div>
          </div>
        )}
      </div >
    </div >
  )
}

ChatComponent.propTypes = {
  messages: PropTypes.array,
  loading: PropTypes.bool,
  pendingRequestMessageId: PropTypes.string,
  pendingRequestUniqueId: PropTypes.string,
  sessionId: PropTypes.string,
  error: PropTypes.string,
  errorDetail: PropTypes.any,
  errorTraceId: PropTypes.string,
  chatContainerRef: PropTypes.object,
  handleScroll: PropTypes.func,
  messagesEndRef: PropTypes.object,
  showUpArrow: PropTypes.bool,
  showDownArrow: PropTypes.bool,
  speech: PropTypes.shape({
    isSupported: PropTypes.bool,
    isSpeaking: PropTypes.bool,
    currentSpeakingId: PropTypes.string,
    toggle: PropTypes.func,
    stop: PropTypes.func
  }),
  copyToClipboard: PropTypes.func,
  input: PropTypes.string,
  setInput: PropTypes.func,
  uploadedFiles: PropTypes.array,
  uploadingFiles: PropTypes.array,
  onInputChange: PropTypes.func,
  handleSendMessage: PropTypes.func,
  handleUploadFile: PropTypes.func,
  handleRemoveFile: PropTypes.func,
  handleRemoveUploadingFile: PropTypes.func,
  onSparkle: PropTypes.func,
  promptEnhancerLoading: PropTypes.bool,
  handleSpeechToggle: PropTypes.func,
  currentActiveTeams: PropTypes.object,
  speechToText: PropTypes.shape({
    isListening: PropTypes.bool,
    transcript: PropTypes.string,
    resetTranscript: PropTypes.func,
    stopListening: PropTypes.func,
    startListening: PropTypes.func
  }),
  onFilesDrop: PropTypes.func
}

export default ChatComponent