import React, { useEffect, useCallback, useMemo, useState, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import {
  List,
  Empty,
  Dropdown,
  Modal,
  Input,
  Tooltip,
  Collapse
} from 'antd'
import {
  DeleteOutlined,
  ExclamationCircleOutlined,
  EditOutlined,
  LoadingOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import isBetween from 'dayjs/plugin/isBetween'
import relativeTime from 'dayjs/plugin/relativeTime'

import {
  getConverstionsBySessionId,
  ListAllSession,
  deleteBySessionId,
  renameBySessionId,
  stopSpeech
} from '../../redux/features/chat/chatActions'
import {
  setCurrentActiveAgent,
  setCurrentActiveSession,
  setCurrentActiveTabforSwitch,
  setLoadingForSession,
  setNewConversations,
  updateSessionPendingState
} from '../../redux/features/chat/chatSlice'
import { setCurrentActiveWorkspace } from '../../redux/features/workspace/workspaceSlice'
import TeamTokenUsage from './components/TeamTokenUsage'
import * as Icons from 'lucide-react'
import { mascotFace as NiaMascotFace } from '../../utils/brandAssets'
dayjs.extend(isBetween)
dayjs.extend(relativeTime)

const { confirm } = Modal
const { Panel } = Collapse

const getRelativeTime = updatedAt => {
  const now = new Date()
  const updated = new Date(updatedAt)
  const diffMs = now - updated
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins} min ago`
  const hourSuffix = diffHours > 1 ? 's' : ''
  if (diffHours < 24) return `${diffHours} hour${hourSuffix} ago`
  const daySuffix = diffDays > 1 ? 's' : ''
  if (diffDays < 7) return `${diffDays} day${daySuffix} ago`
  return updated.toLocaleDateString()
}

// S2004: Helper extracted above enclosing function — removes sessionId from activeLoaders after timeout
const removeSessionLoader = (sessionId, setActiveLoaders, loadersTimeoutRef) => {
  setActiveLoaders(prev => {
    const newLoaders = { ...prev }
    delete newLoaders[sessionId]
    return newLoaders
  })
  delete loadersTimeoutRef.current[sessionId]
}

const addSessionLoader = (sessionId) => (prev) => {
  if (prev[sessionId]) return prev;
  return { ...prev, [sessionId]: true };
};

const AppSessions = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [dropdownVisible, setDropdownVisible] = useState({})
  const [renameModalVisible, setRenameModalVisible] = useState(false)
  const [selectedSession, setSelectedSession] = useState(null)
  const [newSessionTitle, setNewSessionTitle] = useState('')
  const [activeCollapsePanels, setActiveCollapsePanels] = useState([])


  const agentEventNotifications = useSelector(
    state => state.notifications.agentEvents?.data
  ) || []

  const agentResponseNotifications = useSelector(
    state => state.notifications.agentResponses?.data
  ) || []

  const sessions = useSelector(state => state.chat.sessions?.data) || []
  const sessionsLoading = useSelector(state => state.chat.sessions?.loading) || false
  const sessionsCursor = useSelector(state => state.chat.sessions?.cursor)
  const hasMore = useSelector(state => state.chat.sessions?.hasMore)
  const [loadingMore, setLoadingMore] = useState(false)

  // Pull Up to Load More State
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartYRef = useRef(0);
  const isPullingRef = useRef(false);
  const scrollContainerRef = useRef(null);

  const { currentActiveSession } = useSelector(state => state.chat)

  const { currentActiveTeams } = useSelector(state => state.chat)
  const loadingBySession = useSelector(state => state.chat.loadingBySession) || {}
  const allAgentCards = useSelector(state => state.chat.allAgentCards?.data) || []

  const userId = localStorage.getItem('user_id')
  // Optimize agent lookup
  const agentMap = useMemo(() => {
    return allAgentCards.reduce((acc, agent) => {
      acc[agent.agent_id] = agent
      return acc
    }, {})
  }, [allAgentCards])

  // --- Add this for active loader sessions ---
  const [activeLoaders, setActiveLoaders] = useState({})
  const loadersTimeoutRef = useRef({}) // To hold timeout refs for each session
  const lastClickedSessionRef = useRef(null) // To prevent race conditions on session click

  // Ref to track processed event IDs to prevent duplicate processing/loading states
  const processedEventsRef = useRef(new Set())
  // Ref to skip initial processing on component mount to prevent "flash" of loading states
  const isFirstRunRef = useRef(true)

  // Effect: observe agentEventNotifications and (re)set loader/timer per session
  useEffect(() => {
    if (!agentEventNotifications || agentEventNotifications.length === 0) return

    // On first run, just mark everything as processed without triggering UI to avoid initial flash
    if (isFirstRunRef.current) {
      agentEventNotifications.forEach(notif => {
        const uniqueId = notif.id || notif.timestamp || JSON.stringify(notif)
        processedEventsRef.current.add(uniqueId)
      })
      isFirstRunRef.current = false
      return
    }

    agentEventNotifications.forEach(notif => {
      const uniqueId = notif.id || notif.timestamp || JSON.stringify(notif)

      // Skip if already processed
      if (processedEventsRef.current.has(uniqueId)) return

      // Mark as processed
      processedEventsRef.current.add(uniqueId)

      const sessionId = notif?.session_id
      if (!sessionId) return

      // Start or reset timer for this session id
      setActiveLoaders(addSessionLoader(sessionId))

      // Clear existing timer if present
      if (loadersTimeoutRef.current[sessionId]) {
        clearTimeout(loadersTimeoutRef.current[sessionId])
      }

      // Set timer to remove from active loaders after last notification
      loadersTimeoutRef.current[sessionId] = setTimeout(
        () => removeSessionLoader(sessionId, setActiveLoaders, loadersTimeoutRef),
        500
      )
    })
  }, [agentEventNotifications])

  // New Effect: Watch for Agent RESPONSES to clear pending state globally
  // This handles the case where a response arrives and we need to 'unlock' the session in the list immediately.
  useEffect(() => {
    if (!sessions || sessions.length === 0 || !agentResponseNotifications || agentResponseNotifications.length === 0) return;

    sessions.forEach(session => {
      // Check if this session is "waiting" for something (either data says so, or UI is loading)
      const isWaiting = session.has_pending_request || loadingBySession[session.id];

      if (isWaiting) {
        // Attempt to find a matching response notification
        const matchingResponse = agentResponseNotifications.find(res => {
          const resUniqueId = res.unique_id || res.data?.unique_id;

          return session.pending_request?.unique_id && resUniqueId === session.pending_request.unique_id;
        });

        if (matchingResponse) {
          dispatch(setLoadingForSession({
            sessionId: session.id,
            loading: false
          }));

          dispatch(updateSessionPendingState({
            sessionId: session.id,
            has_pending_request: false
          }));

          if (currentActiveSession?.session_id === session.id) {
            dispatch(getConverstionsBySessionId(session.id))
              .then(result => {
                if (result?.payload?.data?.data) {
                  dispatch(setCurrentActiveSession(result.payload.data.data));
                }
              });
          }
        }
      }
    });
  }, [agentResponseNotifications, sessions, dispatch, currentActiveSession, loadingBySession]);

  // Fetch sessions when component mounts (sidebar opens)
  useEffect(() => {
    if (currentActiveTeams?.team_id) {
      lastFetchedCursorRef.current = 'INITIAL_RESET'; // Reset to special value to allow first fetch if cursor is null

      const syncAgentFromResult = (result) => {
        const sessionData = result?.payload?.data?.data
        const remoteAgent = sessionData?.agent

        if (remoteAgent) {
          dispatch(setCurrentActiveAgent(remoteAgent))
        }
      }

      dispatch(ListAllSession({
        teamId: currentActiveTeams?.team_id,
        size: 10,
        useCursor: true,
        cursor: null
      })).then(
        result => {
          // If we have an active session, ensure its data (like pending status) is updated from the fresh list
          if (currentActiveSession?.session_id) {
            const fetchedSessions = result?.payload?.data?.items || []
            const updatedActiveSession = Array.isArray(fetchedSessions)
              ? fetchedSessions.find(
                s => s.id === currentActiveSession.session_id
              )
              : null

            if (updatedActiveSession) {
              dispatch(setCurrentActiveSession({
                ...currentActiveSession,
                ...updatedActiveSession
              }))

              // Refresh conversation details to ensure sync
              dispatch(
                getConverstionsBySessionId(updatedActiveSession.id)
              ).then(syncAgentFromResult)
            }
          }
        }
      )
    }
  }, [dispatch, currentActiveTeams?.team_id])


  // Sync Redux loading state with session data (has_pending_request)
  // This ensures that if the API says a request is pending (or done), Redux reflects that 1:1.
  useEffect(() => {
    if (sessions.length > 0) {
      sessions.forEach(session => {
        const isApiPending = !!session.has_pending_request;
        const isReduxLoading = !!loadingBySession[session.id];
        const isActiveSession = currentActiveSession?.session_id === session.id;

        // Case 1: API says PENDING -> Always enforce Loading = TRUE
        // This handles page refreshes or background updates where server knows more than client.
        if (isApiPending && !isReduxLoading) {
          dispatch(setLoadingForSession({
            sessionId: session.id,
            loading: true
          }));
        }

        // Case 2: API says DONE (Not Pending) -> Enforce Loading = FALSE...
        // ...BUT skip this for the currently active session.
        // Why? Because 'Chatbot.js' sets optimistic loading state (True)
        // BEFORE the server knows about it (API might still say 'false' for a second).
        // If we force 'false' here for active session, we kill the optimistic spinner.
        // Chatbot.js is responsible for clearing its own loading state when done.
        else if (!isApiPending && isReduxLoading && !isActiveSession) {
          dispatch(setLoadingForSession({
            sessionId: session.id,
            loading: false
          }));
        }
      });
    }
  }, [sessions, loadingBySession, dispatch, currentActiveSession?.session_id]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(loadersTimeoutRef.current).forEach(clearTimeout)
      loadersTimeoutRef.current = {}
    }
  }, [])

  const handleSessionClick = useCallback(
    async session => {
      // Update ref to current session immediately
      lastClickedSessionRef.current = session.id

      dispatch(stopSpeech()) // stop any ongoing speech
      dispatch(setNewConversations(false))
      dispatch(setCurrentActiveWorkspace(null)) // Clear workspace to hide activity thread
      dispatch(setCurrentActiveTabforSwitch('chat'))
      navigate('/chat')

      // Optimistic Update: Immediately set active session/agent for UI responsiveness
      const optimisticSession = { ...session, session_id: session.id }
      dispatch(setCurrentActiveSession(optimisticSession))

      const sessionAgentId = session.agent?.agent_id
      const optimisticAgent = (sessionAgentId ? agentMap[sessionAgentId] : null) || session.agent
      if (optimisticAgent) {
        dispatch(setCurrentActiveAgent(optimisticAgent))
      }

      dispatch(getConverstionsBySessionId(session.id))
        .then(result => {
          if (session.id !== lastClickedSessionRef.current) {
            return
          }

          const sessionData = result?.payload?.data?.data
          const remoteAgent = sessionData?.agent

          dispatch(setCurrentActiveSession(sessionData))
          if (remoteAgent) {
            const fullAgent = (remoteAgent.agent_id ? agentMap[remoteAgent.agent_id] : null) || remoteAgent
            dispatch(setCurrentActiveAgent(fullAgent))
          }
        })
        .catch(error => {
          console.error('Error fetching conversations:', error)
        })
    },
    [dispatch, agentMap]
  )

  const handleDeleteSession = useCallback(
    (sessionId, _sessionTitle) => {
      confirm({
        title: 'Delete Conversation?',
        icon: <ExclamationCircleOutlined />,
        content: 'This action will permanently delete this session and all its messages.',
        okText: 'Delete',
        okType: 'danger',
        cancelText: 'Cancel',
        onOk: async () => {
          try {
            await dispatch(deleteBySessionId(sessionId)).unwrap()

            dispatch(ListAllSession({ teamId: currentActiveTeams?.team_id }))

            const stillExists = sessions.some(s => s.session_id === sessionId)

            if (stillExists) {
              return
            }

            if (currentActiveSession?.session_id === sessionId) {
              dispatch(setCurrentActiveSession(null))
              dispatch(setNewConversations(true))
              dispatch(ListAllSession({ teamId: currentActiveTeams?.team_id }))
            }
          } catch (err) {
            console.error('Failed to delete session:', err)
          }
        }
      })
    },
    [dispatch, currentActiveTeams?.team_id, currentActiveSession?.session_id]
  )

  const handleRenameSession = useCallback(session => {
    setSelectedSession(session)
    setNewSessionTitle(session.session_title)
    setRenameModalVisible(true)
  }, [])



  const handleRenameConfirm = useCallback(() => {
    if (!selectedSession || !newSessionTitle.trim()) {
      return
    }

    dispatch(
      renameBySessionId({
        sessionId: selectedSession?.id,
        sessionTitle: newSessionTitle.trim()
      })
    )
      .then(() => {
        if (userId) {
          dispatch(ListAllSession({ teamId: currentActiveTeams?.team_id }))
        }
      })
      .catch(error => {
        console.error('Error deleting session:', error)
      })

    setRenameModalVisible(false)
    setSelectedSession(null)
    setNewSessionTitle('')
  }, [selectedSession, newSessionTitle])

  const handleRenameCancel = useCallback(() => {
    setRenameModalVisible(false)
    setSelectedSession(null)
    setNewSessionTitle('')
  }, [])

  const handleDropdownVisibleChange = useCallback((visible, sessionId) => {
    setDropdownVisible(prev => ({
      ...prev,
      [sessionId]: visible
    }))
  }, [])

  //Add this function to find which panel contains the active session
  const getActivePanelKey = useCallback(() => {
    if (!currentActiveSession || sessions.length === 0) return null

    const activeSessionId = currentActiveSession.session_id
    const activeSession = sessions.find(
      session => session.id === activeSessionId
    )

    if (!activeSession) return null

    const now = dayjs()
    const updated = dayjs(activeSession.updated_at)
    const daysDiff = now.diff(updated, 'day')

    if (daysDiff === 0) return 'today'
    if (daysDiff === 1) return 'yesterday'
    if (daysDiff >= 2 && daysDiff <= 7) return 'lastWeek'
    if (daysDiff >= 8 && daysDiff <= 14) return 'twoWeeksAgo'
    if (daysDiff >= 15 && daysDiff <= 21) return 'threeWeeksAgo'
    if (daysDiff >= 22 && updated.isSame(now, 'month'))
      return 'earlierThisMonth'
    if (updated.isSame(now.subtract(1, 'month'), 'month')) return 'lastMonth'
    return 'older'
  }, [currentActiveSession, sessions])

  // Auto-open panel containing active session
  useEffect(() => {
    const activePanelKey = getActivePanelKey()
    if (activePanelKey) {
      setActiveCollapsePanels(prev => {
        if (!prev.includes(activePanelKey)) {
          return [...prev, activePanelKey]
        }
        return prev
      })
    }
  }, [currentActiveSession?.session_id, getActivePanelKey])

  // Modified collapse change handler to prevent closing active panel
  const handleCollapseChange = useCallback(
    key => {
      setActiveCollapsePanels(key)
    },
    []
  )


  const scrollThrottleRef = useRef(false);
  const isFetchingRef = useRef(false);
  const lastFetchTimeRef = useRef(0);
  const lastFetchedCursorRef = useRef('INITIAL_RESET');

  const loadMoreSessions = useCallback(() => {
    if (isFetchingRef.current || loadingMore) return; // Added loadingMore check

    if (sessionsCursor === lastFetchedCursorRef.current) {
      return;
    }

    if (!sessionsCursor) {
      return;
    }

    isFetchingRef.current = true;
    lastFetchTimeRef.current = Date.now();
    lastFetchedCursorRef.current = sessionsCursor; // Mark this cursor as used

    dispatch(ListAllSession({
      teamId: currentActiveTeams?.team_id,
      cursor: sessionsCursor,
      append: true,
      useCursor: true,
      size: 10
    })).finally(() => {
      setLoadingMore(false);
      isFetchingRef.current = false;
    });
  }, [dispatch, currentActiveTeams?.team_id, sessionsCursor, loadingMore]);

  const handleScroll = useCallback((e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;

    // 1. Basic Throttle: Don't run this check more than once every 300ms
    if (scrollThrottleRef.current) return;
    scrollThrottleRef.current = true;
    setTimeout(() => {
      scrollThrottleRef.current = false;
    }, 300);

    // 2. Cooldown Check: Don't fetch if simpler check passed recently (prevent bounce)
    const now = Date.now();
    if (now - lastFetchTimeRef.current < 1000) return;

    // Buffer of 200px (Loading earlier to feel smoother)
    if (scrollHeight - scrollTop <= clientHeight + 200) {
      if (hasMore && !loadingMore && !sessionsLoading && !isFetchingRef.current) {
        // Double check cooldown before verify
        if (Date.now() - lastFetchTimeRef.current < 1000) return;

        lastFetchTimeRef.current = Date.now();
        setLoadingMore(true);
        loadMoreSessions();
      }
    }
  }, [hasMore, loadingMore, sessionsLoading, loadMoreSessions])

  // Pull Up Handlers
  const handleTouchStart = (e) => {
    const container = e.currentTarget;
    const isAtBottom = Math.abs(container.scrollHeight - container.scrollTop - container.clientHeight) < 2;

    if (isAtBottom) {
      pullStartYRef.current = e.targetTouches[0].clientY;
      isPullingRef.current = true;
    } else {
      isPullingRef.current = false;
    }
  };

  const handleTouchMove = (e) => {
    if (!isPullingRef.current) return;

    const container = e.currentTarget;
    // Double check we are still at bottom or trying to pull up
    // If user scrolled UP (away from bottom), we should cancel pull
    if (container.scrollHeight - container.scrollTop - container.clientHeight > 5) {
      isPullingRef.current = false;
      setPullDistance(0);
      return;
    }

    const currentY = e.targetTouches[0].clientY;
    const diff = pullStartYRef.current - currentY; // Positive if pulling UP

    if (diff > 0) {
      // Apply resistance
      setPullDistance(Math.min(diff * 0.35, 80));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance > 40 && hasMore && !loadingMore && !sessionsLoading) {
      setLoadingMore(true);
      loadMoreSessions();
    }
    setPullDistance(0);
    isPullingRef.current = false;
  };

  const handleWheel = useCallback((_e) => {
    // Disabled wheel pull-up to prevent glitchy behavior on trackpads.
    // Use "Load More" button for desktop instead.
  }, []);

  // Group & sort sessions with new time periods
  const groupedSessions = useMemo(() => {
    const now = dayjs()

    const today = []
    const yesterday = []
    const lastWeek = []
    const twoWeeksAgo = []
    const threeWeeksAgo = []
    const earlierThisMonth = []
    const lastMonth = []
    const older = []

    const sorted = [...sessions].sort(
      (a, b) => dayjs(b.updated_at) - dayjs(a.updated_at)
    )

    sorted.forEach(session => {
      const updated = dayjs(session.updated_at)
      const daysDiff = now.diff(updated, 'day')

      // Debug logging

      if (daysDiff === 0) {
        // Today (same day)
        today.push(session)
      } else if (daysDiff === 1) {
        // Yesterday (1 day ago)
        yesterday.push(session)
      } else if (daysDiff >= 2 && daysDiff <= 7) {
        // Last week (2-7 days ago)
        lastWeek.push(session)
      } else if (daysDiff >= 8 && daysDiff <= 14) {
        // Two weeks ago (8-14 days ago)
        twoWeeksAgo.push(session)
      } else if (daysDiff >= 15 && daysDiff <= 21) {
        // Three weeks ago (15-21 days ago)
        threeWeeksAgo.push(session)
      } else if (daysDiff >= 22 && updated.isSame(now, 'month')) {
        // Earlier this month (more than 21 days but same month)
        earlierThisMonth.push(session)
      } else if (updated.isSame(now.subtract(1, 'month'), 'month')) {
        // Last month (previous month)
        lastMonth.push(session)
      } else {
        // Older than last month
        older.push(session)
      }
    })

    const sortByUpdated = arr =>
      arr.sort((a, b) => dayjs(b.updated_at) - dayjs(a.updated_at))

    return {
      today: sortByUpdated(today),
      yesterday: sortByUpdated(yesterday),
      lastWeek: sortByUpdated(lastWeek),
      twoWeeksAgo: sortByUpdated(twoWeeksAgo),
      threeWeeksAgo: sortByUpdated(threeWeeksAgo),
      earlierThisMonth: sortByUpdated(earlierThisMonth),
      lastMonth: sortByUpdated(lastMonth),
      older: sortByUpdated(older)
    }
  }, [sessions])
  // Auto-open the first non-empty section on initial load
  useEffect(() => {
    if (sessions.length > 0 && activeCollapsePanels.length === 0) {
      const sectionOrder = [
        'today',
        'yesterday',
        'lastWeek',
        'twoWeeksAgo',
        'threeWeeksAgo',
        'earlierThisMonth',
        'lastMonth',
        'older'
      ]

      for (const section of sectionOrder) {
        if (groupedSessions[section]?.length > 0) {
          setActiveCollapsePanels([section])
          break
        }
      }
    }
  }, [sessions.length, groupedSessions]) // Only run when sessions first load
  const renderSessionItem = session => {
    const dropdownItems = [
      {
        key: 'rename',
        label: (
          <span className='flex items-center p-1'>
            <EditOutlined className='mr-3' />
            Rename
          </span>
        ),
        onClick: () => handleRenameSession(session)
      },
      {
        key: 'delete',
        label: (
          <span className='flex items-center text-red-600 p-1'>
            <DeleteOutlined className='mr-3' />
            Delete
          </span>
        ),
        onClick: () => handleDeleteSession(session.id, session.session_title)
      }
    ]

    const isActive =
      currentActiveSession?.session_id === session.id

    // Derive loading state from multiple sources
    const isReduxLoading = loadingBySession[session.id] || activeLoaders[session.id];
    const isApiPending = session.has_pending_request;
    const isLoading = isReduxLoading || isApiPending;

    // Find the latest event message if loading
    let statusMessage = "Processing...";

    // 1. Try to find a real-time event from WebSocket using unique_id
    // 1. Try to find a real-time event from WebSocket using unique_id
    if (isLoading && session.pending_request?.unique_id) {
      // Filter all matching events and take the LAST one (most recent)
      const matchingEvents = agentEventNotifications.filter(
        evt => evt.unique_id === session.pending_request.unique_id
      );

      const latestEvent = matchingEvents.length > 0 ? matchingEvents[matchingEvents.length - 1] : null;

      if (latestEvent?.message) {
        statusMessage = latestEvent.message;
      } else if (session.pending_request) {
        // 2. Fallback to the info stored in the session object
        statusMessage = session.pending_request.last_event
          || session.pending_request.message
          || session.pending_request.status
          || "Processing...";
      }
    } else if (isLoading) {
      // General fallback
      statusMessage = "Thinking...";
    }

    const tooltipTitle = session.updated_at
      ? new Date(session.updated_at).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
      : ''

    return (
      <List.Item
        key={session.id}
        className={`relative cursor-pointer transition-colors duration-200 border-none mb-0 overflow-hidden ${isActive ? '' : 'hover:bg-white/50'} ${isLoading ? 'session-loading-slide' : ''}`}
        style={{
          border: 'none',
          background: isActive
            ? 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)'
            : 'transparent'
        }}
        onClick={() => handleSessionClick(session)}
      >
        <div className='flex items-center w-full px-1 relative'>
          {/* Content */}
          <div className='flex-1 min-w-0'>
            {session.agent?.agent_name && (
              <div className=''>
                <span className='inline-block text-[9px] font-medium text-[#2E2E49] bg-white border border-[#DEE4EE] rounded-full px-1.5  truncate max-w-full'>
                  {session.agent.agent_name}
                </span>
              </div>
            )}
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-1.5 flex-1 min-w-0'>
                {(() => {
                  const agentName = session.agent?.agent_name || ''
                  const isNia = /nia/i.test(agentName) && /helper/i.test(agentName)
                  if (isNia) {
                    return (
                      <span
                        className='flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center overflow-hidden'
                        style={{ background: 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)' }}
                      >
                        <img src={NiaMascotFace} alt='Nia' className='w-full h-full object-cover' />
                      </span>
                    )
                  }
                  const AgentIcon = session.agent?.agent_logo && Icons[session.agent.agent_logo]
                  return AgentIcon ? (
                    <span className='flex-shrink-0 w-6 h-6 rounded-md bg-[#EAE8FF] flex items-center justify-center'>
                      <AgentIcon size={16} className='text-[#585880]' />
                    </span>
                  ) : null
                })()}
                <span
                  className='text-sm font-normal text-[#2E2E49] truncate min-w-0'
                  title={session.session_title || 'New Chat'}
                >
                  {session.session_title || 'New Chat'}
                </span>
              </div>
            </div>
            {isLoading ? (
              <div className='text-[10px] text-[#717196] font-medium truncate flex items-center gap-1 animate-pulse'>
                <span>{statusMessage}</span>
              </div>
            ) : (
              <Tooltip
                autoAdjustOverflow={true}
                title={tooltipTitle}
                placement='topLeft'
              >
                <div className='text-[10px] text-[#717196] font-medium'>
                  {session.updated_at ? getRelativeTime(session.updated_at) : ''}
                </div>
              </Tooltip>
            )}
          </div>

          <div className='pl-2 pr-1'>
            {isLoading && <LoadingOutlined className='text-[#5C53C0]' />}
          </div>

          {/* Dropdown menu */}
          <button
            type="button"
            className='flex-shrink-0'
            onClick={e => e.stopPropagation()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); } }}
          >
            <Dropdown
              menu={{ items: dropdownItems }}
              trigger={['click']}
              placement='bottomLeft'
              open={dropdownVisible[session.id]}
              onOpenChange={visible => handleDropdownVisibleChange(visible, session.id)}
            >
              <button
                className='px-1 py-2 ml-1 rounded hover:bg-white/70 transition-colors'
                onClick={e => e.stopPropagation()}
              >
                <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' className='text-[#717196]'>
                  <circle cx='12' cy='12' r='1' fill='currentColor' />
                  <circle cx='12' cy='5' r='1' fill='currentColor' />
                  <circle cx='12' cy='19' r='1' fill='currentColor' />
                </svg>
              </button>
            </Dropdown>
          </button>
        </div>
      </List.Item>
    )
  }

  const renderCollapsibleSection = (title, sessions, panelKey) => {
    if (sessions.length === 0) return null

    const isOpen = activeCollapsePanels.includes(panelKey)

    return (
      <div key={panelKey}>
        <Collapse
          activeKey={isOpen ? [panelKey] : []}
          onChange={(keys) => {
            handleCollapseChange(
              keys.includes(panelKey)
                ? [...activeCollapsePanels.filter(k => k !== panelKey), panelKey]
                : activeCollapsePanels.filter(k => k !== panelKey)
            )
          }}
          ghost
          expandIcon={() => null}
          className='bg-transparent [&_.ant-collapse-header]:p-0 [&_.ant-collapse-content-box]:p-0'
          style={{ backgroundColor: 'transparent', border: 'none' }}
        >
          <Panel
            header={
              <div className={`${isOpen ? 'py-2' : ''} px-1 w-full flex items-center justify-between gap-3 transition-all rounded-2xl`}>
                <span
                  className={`overflow-hidden px-0.5 whitespace-nowrap text-ellipsis text-sm font-semibold max-w-[130px] cursor-pointer text-[#1A1A2C]`}
                > {title} ({sessions.length})
                </span>
                <Icons.ChevronDown
                  size={18}
                  className={`flex-shrink-0 text-[#3C3394] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                />
              </div>
            }
            key={panelKey}
            className={`rounded-2xl bg-[#F6F6FD] px-0 py-0 mb-0 overflow-hidden border-l-2 ${isOpen ? 'border-[#5C53C0]' : 'border-transparent'}`
            }
            style={{ borderRadius: '16px' }}
            showArrow={false}
          >
            <div className='-mx-0'>
              <List
                dataSource={sessions}
                renderItem={renderSessionItem}
                split={false}
              />
            </div>
          </Panel >
        </Collapse >
        <div className='border-t border-[#DEE4EE] my-2' />
      </div >
    )
  }

  // Check if there are any sessions at all
  const hasAnySessions = Object.values(groupedSessions).some(
    group => group.length > 0
  )

  const sessionListContent = hasAnySessions ? (
    <div
      className='flex-1 overflow-y-auto pr-1 scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent'
      onScroll={handleScroll}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      ref={scrollContainerRef}
    >
      <Collapse
        activeKey={activeCollapsePanels}
        onChange={handleCollapseChange}
        ghost
        expandIcon={() => null}
        className='bg-transparent [&_.ant-collapse-header]:p-0 [&_.ant-collapse-content-box]:p-0 '
        style={{
          backgroundColor: 'transparent',
          border: 'none'
        }}
      >
        {renderCollapsibleSection(
          'Today',
          groupedSessions.today,
          'today'
        )}
        {renderCollapsibleSection(
          'Yesterday',
          groupedSessions.yesterday,
          'yesterday'
        )}
        {renderCollapsibleSection(
          'Last Week',
          groupedSessions.lastWeek,
          'lastWeek'
        )}
        {renderCollapsibleSection(
          'Two Weeks Ago',
          groupedSessions.twoWeeksAgo,
          'twoWeeksAgo'
        )}
        {renderCollapsibleSection(
          'Three Weeks Ago',
          groupedSessions.threeWeeksAgo,
          'threeWeeksAgo'
        )}
        {renderCollapsibleSection(
          'Earlier This Month',
          groupedSessions.earlierThisMonth,
          'earlierThisMonth'
        )}
        {renderCollapsibleSection(
          'Last Month',
          groupedSessions.lastMonth,
          'lastMonth'
        )}
        {renderCollapsibleSection(
          'Older',
          groupedSessions.older,
          'older'
        )}
      </Collapse>

      {/* Pull Up Indicator */}
      <div
        className="w-full flex items-center justify-center overflow-hidden transition-all duration-200 ease-out"
        style={{ height: `${pullDistance}px`, opacity: pullDistance > 0 ? 1 : 0 }}
      >
        <div className="flex items-center gap-2 text-xs text-[#5C53C0] font-medium bg-[#F3F1FF] px-3 py-1 rounded-full">
          {pullDistance > 40 ? 'Release to load' : 'Pull up for more'}
        </div>
      </div>

      {loadingMore && (
        <div className="flex justify-center py-2">
          <LoadingOutlined className='text-[#5C53C0] text-lg' />
        </div>
      )}
      {/* Fallback Load More Button if scroll doesn't trigger */}
      {!loadingMore && hasMore && (
        <button
          type="button"
          className="w-full flex justify-center py-2 cursor-pointer hover:bg-gray-100 rounded-md transition-colors bg-transparent border-none"
          onClick={() => {
            setLoadingMore(true);
            dispatch(ListAllSession({
              teamId: currentActiveTeams?.team_id,
              cursor: sessionsCursor,
              append: true,
              useCursor: true,
              size: 10
            })).then(() => {
              setLoadingMore(false);
            }).catch(() => {
              setLoadingMore(false);
            });
          }}
        >
          <span className="text-xs text-[#5C53C0] font-medium flex items-center">
            Load More <Icons.ChevronDown size={14} className="ml-1" />
          </span>
        </button>
      )}
    </div>
  ) : (
    <div className='flex justify-center items-center h-full py-8'>
      <Empty description='Chat history will appear here after you begin chatting.' />
    </div>
  )

  return (
    <>
      <div className='my-3'>
        <TeamTokenUsage isTeamList={false} />
      </div>

      {/* Sessions List */}
      <div className='flex flex-col flex-1 min-h-0 overflow-hidden w-full bg-white'
        style={{ maxHeight: 'calc(100vh - 257px)' }}>
        {/* Chat History */}
        <div className='flex flex-col flex-1 min-h-0 overflow-hidden w-full'>

          {sessionsLoading ? (
            <div className='flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent'>
              {['sk-0', 'sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5'].map((skKey) => (
                <div key={skKey} className='relative rounded-lg border-none mb-1 overflow-hidden'>
                  {/* Mocking the List.Item/Row structure */}
                  <div className='flex items-center w-full rounded-lg pl-0 relative py-3 px-2'>
                    {/* Icon Placeholder */}
                    <div className='flex-shrink-0 mr-1.5 sm:mr-2 pl-1'>
                      <div className='w-5 h-5 sm:w-6 sm:h-6 rounded-md skeleton-loading'></div>
                    </div>

                    {/* Content Placeholder */}
                    <div className='flex-1 min-w-0'>
                      <div className='h-3 sm:h-4 skeleton-loading rounded w-3/4 mb-1.5'></div>
                      <div className='h-2 sm:h-3 skeleton-loading rounded w-1/4'></div>
                    </div>

                    {/* Dropdown/Action Placeholder */}
                    <div className='flex-shrink-0 ml-2'>
                      <div className='w-1 h-4 skeleton-loading rounded-full mx-auto'></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : sessionListContent}
        </div>
      </div>

      {/* Rename Modal for sessions */}
      <Modal
        title='Rename Chat'
        open={renameModalVisible}
        onOk={handleRenameConfirm}
        onCancel={handleRenameCancel}
        okText='Save'
        cancelText='Cancel'
        okButtonProps={{
          disabled: !newSessionTitle.trim()
        }}
      >
        <Input
          value={newSessionTitle}
          onChange={e => setNewSessionTitle(e.target.value)}
          placeholder='Enter new chat title'
          maxLength={100}
          onPressEnter={handleRenameConfirm}
          autoFocus
        />
      </Modal>
    </>
  )
}

export default AppSessions
