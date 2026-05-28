/* global globalThis */
import React, { useEffect, useState, useRef, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { unwrapResult } from '@reduxjs/toolkit'
import { message } from 'antd'
import { mimetypes, URL } from '../../utils/constants'
import {
  resetLoadingStates,
  setCurrentActiveSession,
  setLoadingForSession,
  setMessageToEmptyForChat,
  setNewConversations,
  updateSessionPendingState
} from '../../redux/features/chat/chatSlice'
import {
  getConverstionsBySessionId,
  getTokenUsageByTeam,
  invokeServerBackend,
  ListAllSession,
  promptEnhancer
} from '../../redux/features/chat/chatActions'
import { useSpeech } from '../../hooks/useSpeech'
import { useSpeechToText } from '../../hooks/useSpeechToText'
import HomeComponent from './components/core/HomeComponent'
import ChatComponent from './components/core/ChatComponent'
import {
  clearAgentEventsNotificationsForSession,
  clearAgentResponsesNotificationsForSession,
  fetchAgentNotifications
} from '../../redux/features/notifications/notificationsSlice'
import { v4 as uuidv4 } from 'uuid'
import { postService } from '../../Services'
import { dispatchMaintenanceEvent } from '../../utils/maintenanceHelper'
import MicroWebsite from './components/microwebsite/MicroWebsite'
import {
  generatePresignedUrlsForUpload
} from '../../utils/fileUploadHelper'

function pad(n, width = 2) {
  return n.toString().padStart(width, '0')
}

function getFormattedISTTimestamp() {
  const date = new Date()
  date.setMinutes(date.getMinutes() + 330) // IST is UTC+5:30
  const ms = pad(date.getMilliseconds(), 3)
  const micro = pad(crypto.getRandomValues(new Uint32Array(1))[0] % 1000, 3)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
      date.getDate()
    )} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
      date.getSeconds()
    )}.` +
    `${ms}${micro}+05:30`
  )
}


// --- Pure utility functions (no hooks/state) ---

function findMimetypeKey(allowed, mimetypeMap) {
  const lower = allowed.toLowerCase().replace(/^\./, '')
  return Object.keys(mimetypeMap).find(key => {
    const val = mimetypeMap[key]
    if (typeof val === 'string') return val === lower
    if (typeof val === 'object') return Object.values(val).includes(lower)
    return false
  })
}

function buildMimeList(mimetypeKey, mimetypeMap) {
  const entry = mimetypeMap[mimetypeKey]
  if (typeof entry === 'string') return [entry]
  if (typeof entry === 'object') return Object.values(entry)
  return []
}

function checkFileTypeValid(file, allowedTypes, mimetypeMap) {
  if (allowedTypes.length === 0) return { valid: true, foundKey: null }
  let foundKey = null
  const valid = allowedTypes.some(allowed => {
    const key = findMimetypeKey(allowed, mimetypeMap)
    if (!key) return false
    foundKey = key
    const mimeList = buildMimeList(key, mimetypeMap)
    return (
      file.name.toLowerCase().endsWith(`.${key}`) ||
      mimeList.includes(file.type.toLowerCase())
    )
  })
  return { valid, foundKey }
}

function getCategoryAndExt(lower, mimetypeMap, seenKeys) {
  for (const category of Object.keys(mimetypeMap)) {
    const categoryObj = mimetypeMap[category]
    if (typeof categoryObj !== 'object') continue
    for (const k of Object.keys(categoryObj)) {
      const parts = k.split('/')
      const keyExt = parts.length > 1 ? parts[1] : k
      if ((keyExt === lower || categoryObj[k].toLowerCase().endsWith(lower)) && !seenKeys.has(k)) {
        return { category, keyExt, k }
      }
    }
  }
  return null
}

function buildAcceptedFilesLabel(supportedFileTypes, mimetypeMap) {
  const expandCategories = new Set(['video', 'image', 'zip'])
  const groupMatchedExts = {}
  const seenKeys = new Set()
  const seenCategories = new Set()
  const singleKeyCategories = []

  supportedFileTypes.forEach(allowed => {
    const lower = allowed.toLowerCase().replace(/^\./, '')
    const res = getCategoryAndExt(lower, mimetypeMap, seenKeys)
    if (!res) return

    const { category, keyExt, k } = res
    seenKeys.add(k)

    if (expandCategories.has(category)) {
      if (!groupMatchedExts[category]) groupMatchedExts[category] = new Set()
      groupMatchedExts[category].add(keyExt)
    } else if (!seenCategories.has(category)) {
      singleKeyCategories.push(category)
      seenCategories.add(category)
    }
  })

  const label = [...singleKeyCategories]
  Object.values(groupMatchedExts).forEach(exts => label.push([...exts].join(', ')))
  return label
}

function buildChatFormData({ input, sessionId, teamId, userId, currentFiles, currentActiveAgent, currentActiveSession }) {
  const formData = new FormData()
  formData.append('query', input)
  if (sessionId) formData.append('session_id', sessionId)
  formData.append('team_id', teamId)
  formData.append('user_id', userId)

  if (currentFiles.length > 0) {
    formData.append(
      'file_metadata',
      JSON.stringify(currentFiles.map(f => ({ url: f.url, type: f.type, filename: f.filename, size: f.size })))
    )
  }

  if (!currentActiveAgent || currentActiveSession?.is_helper_agent) {
    formData.append('is_general_agent', true)
  } else {
    formData.append('agent_id', currentActiveAgent?.agent_id)
  }

  return formData
}

async function uploadFileToS3(file, presigned, onProgress) {
  if (!presigned?.url) {
    throw new Error(`No presigned URL received for file: ${file.name}`)
  }

  const formData = new FormData()
  Object.entries(presigned.fields || {}).forEach(([key, value]) => formData.append(key, value))
  formData.append('file', file)

  onProgress(50)

  const response = await fetch(presigned.url, { method: 'POST', body: formData })
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status} ${response.statusText}`)
  }

  return `${presigned.url.split('?')[0]}${presigned.fields.key}`
}

function formatMessage(msg, index) {
  const baseMessage = {
    id: msg.id || `${msg.sender}_${msg.timestamp}_${index}`,
    sender: msg.sender,
    timestamp: msg.timestamp,
    vote: msg?.vote,
  }
  return {
    ...baseMessage,
    text: msg.content,
    files: msg.attachments?.length ? msg.attachments : null,
    suggestedAgents: msg.suggested_agents || null,
    followUpQuestions: msg.follow_up_questions || null,
    reasonings: msg.reasonings || null,
  }
}

function formatTimestamp(timestamp) {
  if (!timestamp) return ''
  const normalized = timestamp
  const date = new Date(normalized)
  const now = new Date()
  const istDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const istNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const diffInSeconds = Math.floor((istNow - istDate) / 1000)
  const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }
  const dateTimeOptions = {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata'
  }
  if (diffInSeconds < 60) return 'just now'
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`
  const istDateStr = istDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  const istNowStr = istNow.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  if (istDateStr === istNowStr) return `Today at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`
  const yesterday = new Date(istNow)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayStr = yesterday.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  if (istDateStr === yesterdayStr) return `Yesterday at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`
  if (diffInSeconds < 7 * 24 * 3600) {
    return `${istDate.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' })} at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`
  }
  return istDate.toLocaleDateString('en-IN', dateTimeOptions)
}

const useChatSessionLifecycle = (props) => {
  const {
    sessionId, currentActiveSession, setSessionId, setMessages, setInput,
    setUploadedFiles, setUploadingFiles, setSessionTitle, setError,
    setErrorDetail, setPendingRequestMessageId, setPendingRequestUniqueId,
    currentActiveTeams, dispatch, sessions
  } = props;

  const handlePendingSession = useCallback(newSessionId => {
    setSessionId(newSessionId);
    dispatch(setCurrentActiveSession({ session_id: newSessionId }));
    dispatch(setLoadingForSession({ sessionId: '__new__', loading: false }));
    dispatch(setLoadingForSession({ sessionId: newSessionId, loading: true }));
  }, [dispatch, setSessionId]);

  useEffect(() => {
    dispatch(fetchAgentNotifications());
  }, [dispatch]);

  useEffect(() => {
    if (!currentActiveSession?.session_id) {
      setSessionId('');
      setMessages([]);
    }
  }, [currentActiveSession?.session_id, setSessionId, setMessages]);

  useEffect(() => {
    if (!currentActiveTeams?.team_id) return;
    setMessages([]); setSessionId(''); setSessionTitle(null); setInput(''); setUploadedFiles([]); setUploadingFiles([]); setError(null); setErrorDetail(null); setPendingRequestMessageId(null); setPendingRequestUniqueId(null);
    dispatch(resetLoadingStates());
  }, [currentActiveTeams?.team_id, dispatch, setMessages, setSessionId, setSessionTitle, setInput, setUploadedFiles, setUploadingFiles, setError, setErrorDetail, setPendingRequestMessageId, setPendingRequestUniqueId]);

  useEffect(() => {
    if (sessions?.data?.length === 0) dispatch(setNewConversations(true));
  }, [sessions?.data, dispatch]);

  useEffect(() => {
    const finalSessionId = currentActiveSession?.session_id || sessionId || '__new__';
    if (!props.pendingRequestUniqueId) {
      dispatch(setLoadingForSession({ sessionId: finalSessionId, loading: false }));
    }
    setError(false); setErrorDetail(false);
  }, [currentActiveSession?.session_id, props.pendingRequestUniqueId, dispatch, sessionId, setError, setErrorDetail]);

  return { handlePendingSession };
};

const useChatNotifications = ({
  sessionId, currentActiveSession, pendingRequestMessageId,
  newConversations, messageToEmptyForChat, currentActiveTeams,
  setMessages, setPendingRequestMessageId, setPendingRequestUniqueId,
  activeSessionIdRef,
}) => {
  const dispatch = useDispatch();
  const processedNotificationsRef = useRef(new Set());
  const agentResponseNotifications = useSelector(state => state.notifications.agentResponses?.data) || [];

  useEffect(() => {
    if (!agentResponseNotifications?.length || !pendingRequestMessageId) return;

    const matchingNotif = agentResponseNotifications.find(notif =>
      (notif.session_id === sessionId || notif.session_id === currentActiveSession?.session_id) &&
      notif?.data?.messages[0]?.id === pendingRequestMessageId
    );
    if (!matchingNotif) return;

    const notifKey = matchingNotif?.data?.messages[0]?.id || matchingNotif?.unique_id || `${matchingNotif.session_id}_${Date.now()}`;
    if (processedNotificationsRef.current.has(notifKey)) return;
    processedNotificationsRef.current.add(notifKey);

    const allMessages = Array.isArray(matchingNotif.data?.messages)
      ? matchingNotif.data.messages.map(msg => ({
        id: msg.id, sender: msg.sender, text: msg.content,
        files: msg.attachments?.length ? msg.attachments : null,
        vote: msg.vote, timestamp: msg.timestamp,
        suggestedAgents: msg.suggested_agents,
        followUpQuestions: msg.follow_up_questions,
        reasonings: msg.reasonings,
      })) : [];

    const notifSessionId = matchingNotif.session_id
    const currentActiveId = activeSessionIdRef.current
    console.log('[useChatNotifications] pending notification session guard —', {
      notifSessionId,
      activeSessionIdRef: currentActiveId,
      match: notifSessionId === currentActiveId,
    })

    if (allMessages.length > 0 && notifSessionId === currentActiveId) {
      console.log('[useChatNotifications] session matched — updating messages from pending notification')
      setMessages(prev => newConversations && messageToEmptyForChat ? allMessages : [...prev.slice(0, -1), ...allMessages]);
    } else if (allMessages.length > 0) {
      console.warn('[useChatNotifications] session MISMATCH — skipping setMessages. notifSessionId:', notifSessionId, '!== activeSessionId (ref):', currentActiveId)
    }

    setPendingRequestMessageId(null);
    setPendingRequestUniqueId(null);
    dispatch(setLoadingForSession({ sessionId: sessionId || '__new__', loading: false }));

    const finalSessionId = matchingNotif.session_id || sessionId || currentActiveSession?.session_id;
    if (finalSessionId) dispatch(getConverstionsBySessionId(finalSessionId));
    if (currentActiveTeams?.team_id) dispatch(getTokenUsageByTeam(currentActiveTeams.team_id));

    dispatch(clearAgentResponsesNotificationsForSession(matchingNotif.session_id));
    dispatch(clearAgentEventsNotificationsForSession(matchingNotif.session_id));
  }, [agentResponseNotifications, pendingRequestMessageId, sessionId, currentActiveSession, newConversations, messageToEmptyForChat, currentActiveTeams, dispatch, setMessages, setPendingRequestMessageId, setPendingRequestUniqueId]);

  useEffect(() => {
    if (!agentResponseNotifications?.length || !currentActiveSession?.session_id) return;

    const matchedNotification = agentResponseNotifications.find(notif =>
      notif?.data?.session_id === currentActiveSession.session_id || notif?.session_id === currentActiveSession.session_id
    );
    if (!matchedNotification) return;

    const uniqueKey = matchedNotification.unique_id || matchedNotification.id || `sess_${matchedNotification.session_id}_${Date.now()}`;
    if (processedNotificationsRef.current.has(uniqueKey)) return;
    processedNotificationsRef.current.add(uniqueKey);

    dispatch(getConverstionsBySessionId(currentActiveSession.session_id)).then(result => {
      if (result?.payload?.data?.data) dispatch(setCurrentActiveSession(result.payload.data.data));
    });

    dispatch(clearAgentResponsesNotificationsForSession(currentActiveSession.session_id));
    dispatch(clearAgentEventsNotificationsForSession(currentActiveSession.session_id));
    dispatch(updateSessionPendingState({ sessionId: currentActiveSession.session_id, has_pending_request: false }));
    dispatch(setLoadingForSession({ sessionId: currentActiveSession.session_id, loading: false }));

    setPendingRequestMessageId(null);
    setPendingRequestUniqueId(null);
  }, [agentResponseNotifications, currentActiveSession?.session_id, dispatch, setPendingRequestMessageId, setPendingRequestUniqueId]);
};

const useChatScrolling = (messages, loading, newConversations, currentActiveSessionId) => {
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const [showUpArrow, setShowUpArrow] = useState(false);
  const [showDownArrow, setShowDownArrow] = useState(false);

  const scrollToBottom = useCallback((instant = false) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: instant ? 'instant' : 'smooth',
      block: 'end', inline: 'nearest'
    });
  }, []);

  const handleScroll = useCallback(e => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    setShowUpArrow(scrollTop > 100);
    setShowDownArrow(scrollTop < scrollHeight - clientHeight - 100);
  }, []);

  const updateArrows = useCallback(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setShowUpArrow(scrollTop > 100);
    setShowDownArrow(scrollHeight - clientHeight > 100 && scrollTop < scrollHeight - clientHeight - 100);
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      scrollToBottom(messages.length <= 1 || newConversations);
      updateArrows();
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [messages, loading, scrollToBottom, newConversations, updateArrows]);

  useEffect(() => {
    if (messages.length > 0) {
      const timeoutId = setTimeout(() => scrollToBottom(true), 150);
      return () => clearTimeout(timeoutId);
    }
  }, [currentActiveSessionId, messages.length, scrollToBottom]);

  return { messagesEndRef, chatContainerRef, showUpArrow, showDownArrow, handleScroll };
};

function clearLoadingAfterRequest(dispatch, pending, activeSessionId, localSessionId) {
  if (pending) return;
  const finalSessionId = activeSessionId || localSessionId || '__new__';
  dispatch(setLoadingForSession({ sessionId: finalSessionId, loading: false }));
  if (!localSessionId) {
    dispatch(setLoadingForSession({ sessionId: '__new__', loading: false }));
  }
}

const Chatbot = () => {
  const [uploadingFiles, setUploadingFiles] = useState([])
  const { currentActiveSession } = useSelector(state => state.chat) || []
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [sessionId, setSessionId] = useState('')
  const activeSessionIdRef = useRef('')
  const activeTeamIdRef = useRef('')
  const pendingUniqueIdRef = useRef(null)
  const [sessionTitle, setSessionTitle] = useState(null)
  const [error, setError] = useState(null)
  const [errorDetail, setErrorDetail] = useState(null)
  const [errorTraceId, setErrorTraceId] = useState(null)
  const [currentAgentCardDetails, setCurrentAgentCardDetails] = useState(null)
  const [pendingRequestMessageId, setPendingRequestMessageId] = useState(null)
  const [pendingRequestUniqueId, setPendingRequestUniqueId] = useState(null)
  const { newConversations, messageToEmptyForChat, sessions, currentActiveTeams, currentActiveAgent } = useSelector(state => state.chat);
  const loadingBySession = useSelector(state => state.chat.loadingBySession || {});
  const loading = sessionId ? loadingBySession[sessionId] : (loadingBySession['__new__'] || false);
  const promptEnhancerLoading = useSelector(state => state.chat.promptEnhancer?.loading) || false;
  const allAgentCards = useSelector(state => state.chat.allAgentCards?.data) || [];
  const allAgentCardsLoading = useSelector(state => state.chat.allAgentCards?.loading) || false;

  // Always reflects the current session/team/pending request so async callbacks read the live value, not a stale closure
  activeSessionIdRef.current = sessionId || currentActiveSession?.session_id || ''
  activeTeamIdRef.current = currentActiveTeams?.team_id || ''
  pendingUniqueIdRef.current = pendingRequestUniqueId

  const dispatch = useDispatch();
  const handleInputChange = useCallback(e => setInput(e.target.value), []);

  useChatNotifications({
    sessionId,
    currentActiveSession,
    pendingRequestMessageId,
    newConversations,
    messageToEmptyForChat,
    currentActiveTeams,
    setMessages,
    setPendingRequestMessageId,
    setPendingRequestUniqueId,
    activeSessionIdRef,
  });

  const { handlePendingSession } = useChatSessionLifecycle({
    sessionId, currentActiveSession, setSessionId, setMessages, setInput, setUploadedFiles, setUploadingFiles, setSessionTitle, setError, setErrorDetail, setPendingRequestMessageId, setPendingRequestUniqueId,
    currentActiveTeams, dispatch, newConversations, messageToEmptyForChat, loading, pendingRequestUniqueId, sessions
  });

  const { messagesEndRef, chatContainerRef, showUpArrow, showDownArrow, handleScroll } = useChatScrolling(
    messages, loading, newConversations, currentActiveSession?.session_id
  );

  const scrollToTop = useCallback(() => chatContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), [chatContainerRef]);
  const scrollToBottomInstant = useCallback(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({ top: chatContainerRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [chatContainerRef]);

  const speech = useSpeech()
  const speechToText = useSpeechToText()

  useEffect(() => {
    if (speechToText.transcript) {
      const currentTranscript = speechToText.transcript.trim()
      if (currentTranscript && currentTranscript !== input.trim()) {
        setInput(currentTranscript)
      }
    }
  }, [speechToText.transcript])

  useEffect(() => {
    if (!speechToText.isListening && speechToText.transcript) {
      const timeoutId = setTimeout(() => {
        speechToText.resetTranscript()
      }, 1000)
      return () => clearTimeout(timeoutId)
    }
  }, [speechToText.isListening, speechToText.transcript])

  const copyToClipboard = useCallback(async text => {
    try {
      const cleanText = text
        .replaceAll(/[#*_`~[\]()]/g, '')
        .replaceAll(/\n+/g, ' ')
        .replaceAll(/\s+/g, ' ')
        .trim()
      await navigator.clipboard.writeText(cleanText)
      message.success('Text copied to clipboard')
    } catch (err) {
      console.error('Failed to copy text:', err)
      message.error('Failed to copy text')
    }
  }, [])

  const handleSpeechToggle = useCallback(() => {
    if (loading) return
    if (speechToText.isListening) {
      speechToText.stopListening()
    } else {
      if (speech.isSpeaking) {
        speech.stop()
      }
      speechToText.startListening()
    }
  }, [speechToText, speech, loading])

  // Notifications handled by useChatNotifications



  useEffect(() => {
    if (
      currentActiveSession?.conversation &&
      currentActiveSession.conversation.length > 0
    ) {
      const formattedMessages =
        currentActiveSession.conversation.map(formatMessage)
      setMessages(formattedMessages)
      setSessionId(currentActiveSession?.session_id)
      setInput('') // Clear input when switching to existing session
      setUploadedFiles([]) // Clear uploaded files when switching sessions
      if (newConversations) {
        dispatch(setNewConversations(false))
      }
      if (messageToEmptyForChat) {
        dispatch(setMessageToEmptyForChat(false))
      }
    } else if (!currentActiveSession?.session_id && (newConversations || !loading)) {
      setMessages([])
      setSessionId('')
      setSessionTitle(null)
      setInput('')
      setUploadedFiles([])
      dispatch(
        setLoadingForSession({
          sessionId: sessionId || '__new__',
          loading: false
        })
      )

      setError(false)
      setErrorDetail(false)
      setPendingRequestMessageId(null)
      setPendingRequestUniqueId(null)
    }
  }, [
    currentActiveSession?.session_id,
    currentActiveSession?.conversation?.length,
    newConversations
  ])

  // New Effect: Handle resuming pending sessions (page reload or switching sessions)
  useEffect(() => {
    if (currentActiveSession?.has_pending_request) {
      const pRequest = currentActiveSession.pending_request || {};

      // 1. Restore IDs so WebSocket reference logic works
      if (pRequest.unique_id) {
        setPendingRequestUniqueId(pRequest.unique_id);
      }
      if (pRequest.message_id) {
        setPendingRequestMessageId(pRequest.message_id);
      }

      // 2. Force loading state
      dispatch(setLoadingForSession({
        sessionId: currentActiveSession.session_id,
        loading: true
      }));

    } else if (currentActiveSession?.session_id && !currentActiveSession.has_pending_request) {
      // If we switched to a session and it's NOT pending, ensure loading is off 
      // (unless we just sent a message, in which case local 'pendingRequestUniqueId' might still be valid)
      // We only clear if we are NOT currently waiting for a locally-initiated request.
      if (!pendingRequestUniqueId) {
        dispatch(setLoadingForSession({
          sessionId: currentActiveSession.session_id,
          loading: false
        }));
      }
    }
  }, [currentActiveSession, dispatch, pendingRequestUniqueId]);

  // Clear input and files when agent changes
  useEffect(() => {
    // Clear input field and uploaded files when agent changes
    setInput('')
    setUploadedFiles([])
    setUploadingFiles([])
  }, [currentActiveAgent?.agent_id])

  const onSparkle = useCallback(async () => {
    if (!input.trim()) return
    try {
      const actionResult = await Promise.resolve(dispatch(
        promptEnhancer({
          prompt: input,
          teamId: currentActiveTeams?.team_id
        })
      ))
      const payload = unwrapResult(actionResult)
      const enhanced = payload?.data?.data?.task_result
      if (enhanced) {
        setInput(enhanced)
        if (currentActiveTeams?.team_id) {
          dispatch(getTokenUsageByTeam(currentActiveTeams.team_id))
        }
      } else {
        console.warn('No enhanced prompt received', payload)
      }
    } catch (err) {
      console.error('Prompt enhancer failed', err)
      message.error(err.message || 'Failed to enhance prompt')
    }
  }, [input, dispatch, currentActiveTeams])

  const validateFiles = useCallback((files, allowedTypes, maxSize, maxFiles) => {
    const validationDetails = []
    const filteredFiles = files.filter(file => {
      const isValidSize = maxSize > 0 ? file.size <= maxSize : true
      const { valid: isValidType, foundKey } = checkFileTypeValid(file, allowedTypes, mimetypes)
      validationDetails.push({
        'File Name': file.name, 'File Type (MIME)': file.type,
        'File Size': `${(file.size / 1024 / 1024).toFixed(4)} MB`,
        'Max Size': `${(maxSize / 1024 / 1024).toFixed(2)} MB`,
        'Size Valid': isValidSize ? '✅' : '❌',
        'Allowed Extensions': allowedTypes.join(', '),
        'Matched Key': foundKey || 'None',
        'Type Valid': isValidType ? '✅' : '❌',
        'Status': (isValidSize && isValidType) ? 'Accepted' : 'Rejected'
      })
      return isValidSize && isValidType
    })

    if (validationDetails.length > 0) {
      console.group('File Upload Validation Details')
      console.table(validationDetails)
      console.groupEnd()
    }

    let validFiles = filteredFiles
    if (maxFiles > 0) {
      const activeUploadingCount = uploadingFiles.filter(f => f.status !== 'error').length
      const availableSlots = maxFiles - uploadedFiles.length - activeUploadingCount
      if (availableSlots <= 0) {
        message.warning(`Maximum file limit (${maxFiles}) reached.`)
        return []
      }
      if (validFiles.length > availableSlots) {
        message.warning(`You can only upload ${availableSlots} more file(s). Excessive files were skipped.`)
        validFiles = validFiles.slice(0, availableSlots)
      }
    }

    if (validFiles.length === 0 && files.length > 0) {
      message.warning('Invalid file size or type.')
    }
    return validFiles
  }, [uploadedFiles, uploadingFiles])

  const updateUploadProgress = useCallback((uploadingFileId, progress) => {
    setUploadingFiles(prev => prev.map(f => f.id === uploadingFileId ? { ...f, progress } : f))
  }, [])

  const updateUploadStatus = useCallback((uploadingFileId, status, extra = {}) => {
    setUploadingFiles(prev => prev.map(f => f.id === uploadingFileId ? { ...f, status, ...extra } : f))
  }, [])

  const handleProcessFiles = useCallback(async (files, callback) => {
    const allowedTypes = currentActiveAgent?.agent_constraints?.supported_file_types || []
    const constraints = currentActiveAgent?.agent_constraints || {}
    const maxSize = Number.parseFloat(constraints.max_file_size || 0) * 1024 * 1024
    const maxFiles = Number(constraints.max_files)

    if (maxFiles === 0) {
      message.warning('File uploads are disabled for this agent.')
      return
    }

    const validFiles = validateFiles(files, allowedTypes, maxSize, maxFiles)
    if (validFiles.length === 0) return

    const initialUploadingFiles = validFiles.map((file, index) => ({
      id: `uploading_${Date.now()}_${index}`,
      filename: file.name, size: file.size, type: file.type,
      progress: 0, status: 'preparing', error: null, file
    }))

    setUploadingFiles(initialUploadingFiles)

    try {
      setUploadingFiles(prev => prev.map(f => ({ ...f, status: 'getting-url', progress: 10 })))
      const presignedDocs = await generatePresignedUrlsForUpload(validFiles)

      const uploadPromises = validFiles.map(async (file, index) => {
        const uploadingFileId = initialUploadingFiles[index].id
        const presigned = presignedDocs[index]
        try {
          updateUploadStatus(uploadingFileId, 'uploading', { progress: 20 })
          const progressHandler = progress => updateUploadProgress(uploadingFileId, progress)
          const s3Url = await uploadFileToS3(file, presigned, progressHandler)
          updateUploadStatus(uploadingFileId, 'completed', { progress: 100 })
          return { id: `file_${Date.now()}_${index}`, filename: file.name, size: file.size, type: file.type, url: s3Url, file }
        } catch (error) {
          updateUploadStatus(uploadingFileId, 'error', { error: error.message })
          throw error
        }
      })

      const results = await Promise.allSettled(uploadPromises)
      const fulfilledResults = results.filter(r => r.status === 'fulfilled').map(r => r.value)

      if (fulfilledResults.length > 0) {
        message.success(`Successfully uploaded ${fulfilledResults.length} out of ${validFiles.length} file(s)`)
        if (callback) callback(fulfilledResults)
        setUploadingFiles(prev => prev.filter(f => f.status !== 'completed'))
      } else {
        message.error('All file uploads failed')
      }

      if (results.some(r => r.status === 'rejected')) {
        message.warning('Some file(s) failed to upload. You can remove them individually.')
      }
    } catch (err) {
      const errCode = err?.response?.data?.code
      if (errCode === 1002) {
        setUploadingFiles([])
        message.error(err?.response?.data?.message || 'File type not supported.')
        return
      }
      console.error('File upload failed:', err)
    }
  }, [currentActiveAgent, validateFiles, updateUploadProgress, updateUploadStatus])

  const handleChatResponse = async (responseData, unique_id) => {
    console.log('[handleChatResponse] called', { responseData, unique_id })

    const responseTeamId = responseData.data?.team_id
    const currentTeamId = activeTeamIdRef.current
    if (responseTeamId && currentTeamId && responseTeamId !== currentTeamId) {
      console.warn('[handleChatResponse] team MISMATCH — dropping response. responseTeamId:', responseTeamId, '!== currentTeamId (ref):', currentTeamId)
      return false
    }
    console.log('[handleChatResponse] team check passed —', { responseTeamId, currentTeamId })

    const isDone = responseData.status === 'Done' || (!responseData.status && responseData.success)
    console.log('[handleChatResponse] isDone:', isDone, '| status:', responseData.status, '| success:', responseData.success)

    if (responseData.status === 'Pending') {
      console.log('[handleChatResponse] status is Pending — setting pendingRequestMessageId, dispatching ListAllSession')
      setPendingRequestMessageId(responseData.data.messages[0]?.id)
      if (currentActiveTeams?.team_id) dispatch(ListAllSession({ teamId: currentActiveTeams.team_id }))
      if (responseData.data?.session_id && !sessionId) {
        console.log('[handleChatResponse] Pending: calling handlePendingSession with', responseData.data.session_id)
        handlePendingSession(responseData.data.session_id)
      }
      return true
    }

    if (!isDone) {
      console.log('[handleChatResponse] not Done — returning false early')
      return false
    }

    if (currentActiveTeams?.team_id) {
      dispatch(getTokenUsageByTeam(currentActiveTeams.team_id))
      dispatch(ListAllSession({ teamId: currentActiveTeams.team_id }))
    }

    const newSessionId = responseData.data?.session_id
    console.log('[handleChatResponse] newSessionId from response:', newSessionId, '| current sessionId state:', sessionId)

    // Only claim a new session ID if this response belongs to the request that is CURRENTLY pending.
    // Without this check, a stale in-flight response (from before the user opened a new fresh chat)
    // would hijack the new chat by setting sessionId when it is still empty.
    const isCurrentRequest = unique_id && pendingUniqueIdRef.current === unique_id
    // Use ref for the active session check — stale closure still has '' even after user navigated to an existing session
    const noActiveSession = !activeSessionIdRef.current
    console.log('[handleChatResponse] new-session claim check —', { unique_id, pendingUniqueId: pendingUniqueIdRef.current, isCurrentRequest, activeSessionIdRef: activeSessionIdRef.current, noActiveSession })
    if (newSessionId && noActiveSession && isCurrentRequest) {
      console.log('[handleChatResponse] claiming new sessionId:', newSessionId)
      setSessionId(newSessionId)
      dispatch(setCurrentActiveSession({ session_id: newSessionId }))
    } else if (newSessionId && !isCurrentRequest) {
      console.error('[handleChatResponse] 🚨 STALE RESPONSE blocked from hijacking new fresh chat. unique_id:', unique_id, 'pendingUniqueId:', pendingUniqueIdRef.current)
    } else if (newSessionId && !noActiveSession) {
      console.error('[handleChatResponse] 🚨 RESPONSE from new-chat query blocked — user already navigated to existing session:', activeSessionIdRef.current)
    }

    const finalId = newSessionId || sessionId
    console.log('[handleChatResponse] finalId for getConverstionsBySessionId:', finalId)
    if (finalId) dispatch(getConverstionsBySessionId(finalId))

    const allMessages = Array.isArray(responseData.data?.messages)
      ? responseData.data.messages.map(formatMessage)
      : []
    console.log('[handleChatResponse] allMessages count:', allMessages.length)

    const responseSessionId = responseData.data?.session_id
    // Use ref so we always get the session active RIGHT NOW, not the stale closure value
    const activeSessionId = activeSessionIdRef.current
    console.log('[handleChatResponse] session guard check —', {
      responseSessionId,
      activeSessionId,
      sessionId_closure: sessionId,
      currentActiveSession_session_id: currentActiveSession?.session_id,
      activeSessionIdRef: activeSessionIdRef.current,
      match: responseSessionId === activeSessionId,
    })

    // DEMO_SYNC: shim returns the full bot message synchronously, so we always
    // accept it. In prod the WS notif path handled this; here we don't have one.
    const DEMO_SYNC = true
    if (allMessages.length > 0 && (DEMO_SYNC || responseSessionId === activeSessionId)) {
      console.log('[handleChatResponse] updating messages (DEMO_SYNC):', allMessages.length)
      setMessages(prev =>
        newConversations && messageToEmptyForChat ? allMessages : [...prev.slice(0, -1), ...allMessages]
      )
    } else if (allMessages.length > 0) {
      console.warn('[handleChatResponse] session MISMATCH — skipping setMessages. responseSessionId:', responseSessionId, '!== activeSessionId (ref):', activeSessionId)
    }

    const sessionsToClear = [newSessionId, sessionId, currentActiveSession?.session_id, '__new__'].filter(Boolean)
    console.log('[handleChatResponse] clearing loading for sessions:', sessionsToClear)
    sessionsToClear.forEach(id => dispatch(setLoadingForSession({ sessionId: id, loading: false })))
    return false
  }

  const handleFileUpload = useCallback(async callback => {
    const supportedTypes = currentActiveAgent?.agent_constraints?.supported_file_types || []
    const acceptedFilesLabel = buildAcceptedFilesLabel(supportedTypes, mimetypes)
    const constraints = currentActiveAgent?.agent_constraints

    if (constraints) {
      const notes = []
      if (constraints.supported_file_types?.length) notes.push(`Accepted file types: ${acceptedFilesLabel.join(', ')}`)
      if (constraints.max_file_size) notes.push(`File size limit: ${constraints.max_file_size}`)
      if (constraints.max_files) notes.push(`File limit: ${constraints.max_files} file${constraints.max_files > 1 ? 's' : ''}`)
      if (notes.length) message.info(`Note: ${notes.join(' | ')}`, 9)
    }

    const fileInput = document.createElement('input')
    fileInput.type = 'file'
    fileInput.multiple = true
    fileInput.style.display = 'none'
    document.body.appendChild(fileInput)
    fileInput.onchange = async e => {
      handleProcessFiles(Array.from(e.target.files), callback)
      fileInput.remove()
    }
    fileInput.click()
  }, [currentActiveAgent, handleProcessFiles])

  const handleFilesDrop = useCallback((files) => {
    handleProcessFiles(files, (validFiles) => {
      setUploadedFiles(prev => [...prev, ...validFiles])
    })
  }, [handleProcessFiles])

  const handleUploadFile = useCallback(() => {
    handleFileUpload(validFiles => {
      setUploadedFiles(prev => [...prev, ...validFiles])
    })
  }, [handleFileUpload])

  // Remove individual uploading file (for failed uploads)
  const handleRemoveUploadingFile = useCallback(fileId => {
    setUploadingFiles(prev => prev.filter(file => file.id !== fileId))
    message.success('File removed successfully')
  }, [])

  const handleRemoveFile = useCallback(async fileData => {
    try {
      const key = fileData.url.split('s3.amazonaws.com/')[1]
      const response = await postService(`${URL}/generate-s3-presigned-urls`, {
        action: 'delete',
        documents: [{ key }]
      })
      const presignedUrl = response?.data?.data?.documents?.[0]?.url
      if (!presignedUrl) throw new Error('No presigned URL in response')
      const s3DeleteResponse = await fetch(presignedUrl, { method: 'DELETE' })
      if (!s3DeleteResponse.ok) throw new Error('S3 delete failed')
      setUploadedFiles(prev => prev.filter(file => file.id !== fileData.id))
      message.success(`File deleted successfully: ${fileData.filename}`)
    } catch (err) {
      console.error('❌ Error deleting file:', err)
    }
  }, [])


  const executeChatRequest = useCallback(async ({ currentInput, unique_id, currentFiles }) => {
    const formData = buildChatFormData({
      input: currentInput, sessionId, teamId: currentActiveTeams?.team_id,
      userId: localStorage.getItem('user_id'), currentFiles, currentActiveAgent, currentActiveSession
    })

    const response = await fetch(`${URL}/messages/chat/${localStorage.getItem('user_id')}?unique_id=${unique_id}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        authorization: `Bearer ${localStorage.getItem('accessToken')}`,
        'keycloak-token': localStorage.getItem('keycloakToken'),
        ...(!globalThis.isTeamsSDKInitialized && {
          'organization-id': localStorage.getItem('organization_id'),
          'user-id': localStorage.getItem('user_id')
        })
      },
      body: formData
    })

    const responseData = await response.json().catch(() => {
      throw new Error(`Failed to parse server response: ${response.status}`)
    })

    if (!response.ok || !responseData.success) {
      if (response.status === 403) dispatchMaintenanceEvent({ response: { data: responseData } })
      setError(responseData.message || `HTTP error! ${response.status}`)
      setErrorDetail(responseData.details || null)
      setErrorTraceId(responseData.trace_id || null)
      throw new Error(responseData.message || `HTTP error! ${response.status}`)
    }

    return handleChatResponse(responseData, unique_id)
  }, [sessionId, currentActiveTeams, currentActiveAgent, currentActiveSession, handleChatResponse])

  const handleSendMessage = useCallback(async () => {
    if (!input.trim() || loading) return

    if (currentActiveAgent?.agentBackendHostname && currentActiveAgent?.agentHostname) {
      dispatch(invokeServerBackend({
        agentBackendHostname: currentActiveAgent.agentBackendHostname,
        agentHostname: currentActiveAgent.agentHostname,
        agentType: currentActiveAgent.agentType
      }))
    }

    if (currentActiveTeams?.team_id) dispatch(getTokenUsageByTeam(currentActiveTeams.team_id))
    if (speechToText.isListening) speechToText.stopListening()

    const currentFiles = [...uploadedFiles]
    const unique_id = uuidv4()
    const currentInput = input

    const userMessage = {
      text: input, sender: 'user', id: `user_${Date.now()}`,
      files: currentFiles.length ? currentFiles.map(f => ({ filename: f.filename, size: f.size })) : null,
      timestamp: getFormattedISTTimestamp(), unique_id
    }

    setInput('')
    setUploadedFiles([])
    setMessages(prev => newConversations ? [userMessage] : [...prev, userMessage])
    if (newConversations) {
      dispatch(setNewConversations(false))
      dispatch(setMessageToEmptyForChat(false))
    }

    const currentSessionIdForLoading = sessionId || '__new__'
    dispatch(setLoadingForSession({ sessionId: currentSessionIdForLoading, loading: true }))
    setPendingRequestUniqueId(unique_id)
    setError(null); setErrorDetail(null); setErrorTraceId(null)

    // DEMO: subscribe to shim's SSE so live "thinking" steps populate the
    // reasoning panel while the backend runs.
    let evtSource = null
    try {
      evtSource = new EventSource(`${URL}/events/${unique_id}`)
      evtSource.onmessage = (e) => {
        try {
          const payload = JSON.parse(e.data)
          dispatch({
            type: 'notifications/addAgentReasoning',
            payload: { data: { ...payload, unique_id, message_id: unique_id, type: 'agent-reasoning' } },
          })
        } catch (_) { /* ignore */ }
      }
      evtSource.onerror = () => { try { evtSource.close() } catch (_) {} }
    } catch (_) { /* no SSE — no live steps */ }

    let pending = false
    try {
      pending = await executeChatRequest({ currentInput, unique_id, currentFiles })
    } catch (err) {
      console.error('Error during chat request:', err)
      const errMsg = err instanceof TypeError
        ? 'Unable to reach the server. Please check your connection and try again.'
        : err?.message || 'Failed to send message'
      setError(errMsg)
      setInput(currentInput)
      setUploadedFiles(currentFiles)
    } finally {
      try { evtSource && evtSource.close() } catch (_) {}
      clearLoadingAfterRequest(dispatch, pending, currentActiveSession?.session_id, sessionId)
    }
  }, [input, loading, currentActiveAgent, dispatch, speechToText, uploadedFiles, sessionId, newConversations, messageToEmptyForChat, currentActiveTeams, currentActiveSession, executeChatRequest])

  const renderContent = () => {
    if (newConversations) {
      return (
        <HomeComponent
          input={input}
          loading={loading}
          uploadedFiles={uploadedFiles}
          uploadingFiles={uploadingFiles}
          onInputChange={handleInputChange}
          handleSendMessage={handleSendMessage}
          handleUploadFile={handleUploadFile}
          onFilesDrop={handleFilesDrop}
          handleRemoveFile={handleRemoveFile}
          handleRemoveUploadingFile={handleRemoveUploadingFile}
          onSparkle={onSparkle}
          promptEnhancerLoading={promptEnhancerLoading}
          handleSpeechToggle={handleSpeechToggle}
          speechToText={speechToText}
          allAgentCards={allAgentCards}
          allAgentCardsLoading={allAgentCardsLoading}
          setInput={setInput}
          setCurrentAgentCardDetails={setCurrentAgentCardDetails}
          currentAgentCardDetails={currentAgentCardDetails}
        />
      )
    }

    if (currentActiveAgent?.microWebsiteUrl && !sessionId) {
      return (
        <MicroWebsite
          agent={currentActiveAgent}
          sessionId={sessionId}
          token={localStorage.getItem('accessToken')}
          keycloakToken={localStorage.getItem('keycloakToken')}
          teamId={currentActiveTeams?.team_id}
          userId={localStorage.getItem('user_id')}
          orgId={localStorage.getItem('organization_id')}
        />
      )
    }

    return (
      <ChatComponent
        messages={messages}
        loading={loading}
        pendingRequestMessageId={pendingRequestMessageId}
        pendingRequestUniqueId={pendingRequestUniqueId}
        sessionId={sessionId}
        error={error}
        errorDetail={errorDetail}
        errorTraceId={errorTraceId}
        sessionTitle={sessionTitle}
        chatContainerRef={chatContainerRef}
        handleScroll={handleScroll}
        messagesEndRef={messagesEndRef}
        showUpArrow={showUpArrow}
        showDownArrow={showDownArrow}
        scrollToTop={scrollToTop}
        scrollToBottomInstant={scrollToBottomInstant}
        speech={speech}
        copyToClipboard={copyToClipboard}
        formatTimestamp={formatTimestamp}
        input={input}
        setInput={setInput}
        uploadedFiles={uploadedFiles}
        uploadingFiles={uploadingFiles}
        onInputChange={handleInputChange}
        handleSendMessage={handleSendMessage}
        handleUploadFile={handleUploadFile}
        onFilesDrop={handleFilesDrop}
        handleRemoveFile={handleRemoveFile}
        handleRemoveUploadingFile={handleRemoveUploadingFile}
        onSparkle={onSparkle}
        promptEnhancerLoading={promptEnhancerLoading}
        handleSpeechToggle={handleSpeechToggle}
        speechToText={speechToText}
        setCurrentAgentCardDetails={setCurrentAgentCardDetails}
        currentAgentCardDetails={currentAgentCardDetails}
      />
    )
  }

  return (
    <div className={newConversations ? 'main-content-for-new' : 'main-content'}>
      {renderContent()}
    </div>
  )
}

export default Chatbot
