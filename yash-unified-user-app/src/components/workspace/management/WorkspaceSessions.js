import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react'
import PropTypes from 'prop-types'
import { useDispatch, useSelector } from 'react-redux'
import { Empty, List, Tooltip, message } from 'antd'
import {
  LoadingOutlined
} from '@ant-design/icons'
import {
  fetchListOfSessionByWorkspace,
  fetchListOfWorkspaces,
  fetchWorkspaceDetails,
  getWorkspaceConverstionsBySessionId,
  fetchActivityThread,
  fetchPlanEndDate
} from '../../../redux/features/workspace/workspaceActions'
import { MAX_SESSIONS_ALLOWED } from '../../../utils/constants'
import {
  updateWorkspaceSessionPendingState,
  setLoadingForWorkspaceSession,
  setCurrentActiveWorkspace,
  setCurrentActiveWorkspaceSession,
  setCurrentActiveWorkspaceAgent,
  setWorkspaceNewConversations,
  setWorkspaceConversations,
  setNewWorkspaceConversation,
  setPendingWorkspaceTab
} from '../../../redux/features/workspace/workspaceSlice'

import * as Icons from 'lucide-react'
import {
  stopSpeech
} from '../../../redux/features/chat/chatActions'
import { setCurrentActiveAgent } from '../../../redux/features/chat/chatSlice'

import UpdateWorkSpace from './UpdateWorkSpace'
import TeamTokenUsage from '../../session/components/TeamTokenUsage'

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

const getSessionStatusMessage = (isLoading, session, agentEventNotifications) => {
  if (!isLoading) return "Processing..."
  if (session.pending_request?.unique_id) {
    const matchingEvents = agentEventNotifications.filter(
      evt => evt.unique_id === session.pending_request.unique_id
    )
    const latestEvent = matchingEvents.length > 0 ? matchingEvents[matchingEvents.length - 1] : null
    if (latestEvent?.message) return latestEvent.message
    if (session.pending_request) {
      return session.pending_request.last_event
        || session.pending_request.message
        || session.pending_request.status
        || "Processing..."
    }
  }
  return "Thinking..."
}

const WorkspaceSessionItem = ({ session, isActive, isLoading, statusMessage, onSessionClick }) => {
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
      id={`session-item-${session.id}`}
      className={`relative cursor-pointer transition-colors duration-200 border-none mb-0 overflow-hidden ${isActive ? '' : 'hover:bg-white/50'} ${isLoading ? 'session-loading-slide' : ''}`}
      style={{
        border: 'none',
        background: isActive ? 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)' : 'transparent'
      }}
      onClick={e => onSessionClick(session, e)}
    >
      <div className={`flex items-center w-full py-1 px-3 relative`}>

        {/* Content */}
        <div className='flex-1 min-w-0'>
          <div className='flex items-center justify-between'>
            <div className='flex items-center gap-2 flex-1 min-w-0'>
              <span
                className={`text-sm font-normal text-[#2E2E49] truncate block pr-2`}
                title={session.session_title || 'New Chat'}
              >
                {session.session_title || 'New Chat'}
              </span>
            </div>
          </div>
          {/* Last updated time or Loading Spinner */}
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
      </div>
    </List.Item>
  )
}

WorkspaceSessionItem.propTypes = {
  session: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    agent: PropTypes.shape({
      agent_logo: PropTypes.string,
      agent_id: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
    }),
    session_title: PropTypes.string,
    updated_at: PropTypes.string,
    pending_request: PropTypes.shape({
      unique_id: PropTypes.string,
      last_event: PropTypes.string,
      message: PropTypes.string,
      status: PropTypes.string
    }),
    has_pending_request: PropTypes.bool
  }).isRequired,
  isActive: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
  statusMessage: PropTypes.string.isRequired,
  onSessionClick: PropTypes.func.isRequired
}

const WorkspaceListItem = ({
  item,
  isExpanded,
  isCurrentActive,
  allListOfSessionByWorkspaceLoading,
  allListOfSessionByWorkspaceError,
  allListOfSessionByWorkspace,
  workspaceSessions,
  currentActiveWorkspaceSession,
  loadingBySession,
  activeLoaders,
  agentEventNotifications,
  onWorkspaceClick,
  onWorkspaceEdit,
  onCreateSession,
  onSessionClick
}) => {
  const userId = localStorage.getItem('user_id')
  const isAdmin = item?.members?.some(member => (member.user_id === userId) && member.is_admin)
  const canEdit = isAdmin || item.owner === userId

  const sessionListContent = (() => {
    if (allListOfSessionByWorkspaceLoading) {
      return (
        <div className='flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent'>
          {['ss-0', 'ss-1', 'ss-2'].map((ssKey) => (
            <div key={ssKey} className='relative rounded-lg border-none mb-1 overflow-hidden'>
              <div className='flex items-center w-full rounded-lg pl-0 relative py-3 px-2'>
                <div className='flex-shrink-0 mr-1.5 sm:mr-2 pl-1'>
                  <div className='w-5 h-5 sm:w-6 sm:h-6 rounded-md skeleton-loading'></div>
                </div>
                <div className='flex-1 min-w-0'>
                  <div className='h-3 sm:h-4 skeleton-loading rounded w-3/4 mb-1.5'></div>
                  <div className='h-2 sm:h-3 skeleton-loading rounded w-1/4'></div>
                </div>
                <div className='flex-shrink-0 ml-2'>
                  <div className='w-1 h-4 skeleton-loading rounded-full mx-auto'></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )
    }
    if (allListOfSessionByWorkspaceError) {
      return <Empty description='Error loading sessions' />
    }
    if (!allListOfSessionByWorkspace || allListOfSessionByWorkspace.length === 0) {
      return <Empty description='No sessions found' />
    }
    if (workspaceSessions.length > 0) {
      return (
        <List
          dataSource={workspaceSessions}
          renderItem={session => {
            const isActive = currentActiveWorkspaceSession?.session_id === session.id
            const isReduxLoading = loadingBySession[session.id] || activeLoaders[session.id]
            const isApiPending = session.has_pending_request
            const isLoading = isReduxLoading || isApiPending
            const statusMessage = getSessionStatusMessage(isLoading, session, agentEventNotifications)

            return (
              <WorkspaceSessionItem
                key={session.id}
                session={session}
                isActive={isActive}
                isLoading={isLoading}
                statusMessage={statusMessage}
                onSessionClick={onSessionClick}
              />
            )
          }}
        />
      )
    }
    return <Empty description='No sessions found' />
  })()

  return (
    <List.Item
      key={item.id}
      className={`my-2 mx-0.5 cursor-pointer gap-1 py-3 px-2 rounded-2xl bg-[#F6F6FD] relative transition-all duration-200 ${isCurrentActive ? 'border-l-2 border-[#5C53C0]' : 'bg-[#F3F3FB] hover:bg-[#EAE8FF] border-l-2 border-transparent'}`}
      style={{ borderBottom: 'none' }}
      onClick={() => onWorkspaceClick(item)}
    >
      <div className='w-full'>
        <div className='flex items-center justify-between'>
          <div className='flex flex-col flex-1 min-w-0'>
            <div className='flex items-center justify-between'>
              <div className='flex items-center'>
                <Tooltip title={item.name || 'Workspace Name'} placement="top">
                  <div
                    className={`overflow-hidden px-0.5 whitespace-nowrap text-ellipsis text-sm font-semibold max-w-[130px] cursor-pointer text-[#1A1A2C]`}
                  >
                    {item.name || 'Workspace Name'}
                  </div>
                </Tooltip>
              </div>
              <div className='flex items-center gap-2'>
                {(isExpanded || isCurrentActive) && canEdit && (
                  <button
                    type="button"
                    className='rounded-full p-1.5 hover:bg-[#EAE8FF] cursor-pointer transition-colors group border-none bg-transparent'
                    onClick={e => onWorkspaceEdit(item, e)}
                  >
                    <svg width="14" height="14" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" className='text-[#6F6D8A] group-hover:text-[#5C53C0] transition-colors duration-200'>
                      <path d="M2 16H3.425L13.2 6.225L11.775 4.8L2 14.575V16ZM1 18C0.716667 18 0.479167 17.9042 0.2875 17.7125C0.0958333 17.5208 0 17.2833 0 17V14.575C0 14.3083 0.05 14.0542 0.15 13.8125C0.25 13.5708 0.391667 13.3583 0.575 13.175L13.2 0.575C13.4 0.391667 13.6208 0.25 13.8625 0.15C14.1042 0.05 14.3583 0 14.625 0C14.8917 0 15.15 0.05 15.4 0.15C15.65 0.25 15.8667 0.4 16.05 0.6L17.425 2C17.625 2.18333 17.7708 2.4 17.8625 2.65C17.9542 2.9 18 3.15 18 3.4C18 3.66667 17.9542 3.92083 17.8625 4.1625C17.7708 4.40417 17.625 4.625 17.425 4.825L4.825 17.425C4.64167 17.6083 4.42917 17.75 4.1875 17.85C3.94583 17.95 3.69167 18 3.425 18H1ZM12.475 5.525L11.775 4.8L13.2 6.225L12.475 5.525Z" fill="#3C3394" />
                    </svg>
                  </button>
                )}
                <svg
                  width='16'
                  height='16'
                  viewBox='0 0 24 24'
                  fill='none'
                  className={`transition-transform duration-200 cursor-pointer ${(isExpanded || isCurrentActive) ? 'rotate-180' : ''}`}
                  onClick={() => onWorkspaceClick(item)}
                >
                  <path
                    d='M6 9L12 15L18 9'
                    stroke='#3C3394'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              </div>
            </div>
            {(isExpanded || isCurrentActive) && (
              <div className='ml-0 mt-1'>
                {item.is_expired ? (
                  <span className='self-start px-2 py-0.5 text-[10px] font-semibold bg-[#FFE8EA] text-[#C52D30] rounded-full whitespace-nowrap'>
                    Expired
                  </span>
                ) : (
                  <span className='self-start px-2 py-0.5 text-[10px] font-semibold bg-[#CFFFE2] text-[#0C774A] rounded-full whitespace-nowrap'>
                    Active
                  </span>
                )}
                <div className='mt-1 text-[9px] font-semibold text-[#414167] w-full overflow-hidden text-ellipsis whitespace-nowrap mr-1'>Validity:
                  {" " + new Date(item.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                  {item.expires_at && ` to  ${new Date(item.expires_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}`}
                </div>
                {/* Owner Information */}
                <div className='text-[9px] mt-1 text-[#414167] font-semibold'>
                  Owner:{item.owner && item.owner === userId ? (
                    <span className='ml-1 text-[#2E2E49] font-semibold'>(You)</span>
                  ) : (
                    item.owner_email || 'N/A'
                  )}

                  {' | Users: '} {item.user_count || 0}

                  {' | Agents: '} {item.agents.length || 0}
                </div>

                {isCurrentActive && (
                  <div className='flex justify-center mt-2 w-full flex-col gap-2'>
                    <div style={{ borderTop: '1px solid #DEE4EE' }} />
                    <Tooltip title='New Session'>
                      <button
                        className='w-full justify-center flex items-center gap-2 px-3 py-0.5 rounded-2xl bg-white hover:bg-[#EAE8FF] cursor-pointer transition-all border-2 border-[#5C53C0] group'
                        onClick={e => onCreateSession(item, e)}
                      >
                        <Icons.Plus size={16} strokeWidth={3} className='text-[#5C53C0]' />
                        <span className='text-sm font-semibold text-[#5C53C0]'>New Session</span>
                      </button>
                    </Tooltip>
                    <div className='text-xs text-[#414167] font-semibold truncate flex items-center gap-1'>
                      Chat Sessions
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>


        </div>

        {/* Collapsible Sessions Section with smooth animation */}
        <div
          className={`grid transition-all duration-300 ease-in-out ${(isExpanded || isCurrentActive)
            ? 'grid-rows-[1fr] opacity-100'
            : 'grid-rows-[0fr] opacity-0'
            }`}
        >
          <div className='overflow-hidden -mx-2'>
            <div className='mt-2 pt-0'>
              {sessionListContent}
            </div>
          </div>
        </div>
      </div>
    </List.Item>
  )
}

WorkspaceListItem.propTypes = {
  item: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    name: PropTypes.string,
    is_expired: PropTypes.bool,
    created_at: PropTypes.string,
    expires_at: PropTypes.string,
    owner: PropTypes.string,
    owner_email: PropTypes.string,
    user_count: PropTypes.number,
    agents: PropTypes.array,
    members: PropTypes.arrayOf(PropTypes.shape({
      user_id: PropTypes.string,
      is_admin: PropTypes.bool
    }))
  }).isRequired,
  isExpanded: PropTypes.bool.isRequired,
  isCurrentActive: PropTypes.bool.isRequired,
  allListOfSessionByWorkspaceLoading: PropTypes.bool.isRequired,
  allListOfSessionByWorkspaceError: PropTypes.any,
  allListOfSessionByWorkspace: PropTypes.array.isRequired,
  workspaceSessions: PropTypes.array.isRequired,
  currentActiveWorkspaceSession: PropTypes.object,
  loadingBySession: PropTypes.object.isRequired,
  activeLoaders: PropTypes.object.isRequired,
  agentEventNotifications: PropTypes.array.isRequired,
  onWorkspaceClick: PropTypes.func.isRequired,
  onWorkspaceEdit: PropTypes.func.isRequired,
  onCreateSession: PropTypes.func.isRequired,
  onSessionClick: PropTypes.func.isRequired
}

const getWorkspaceCreatedTime = (dateStr) => {
  if (!dateStr) return 0
  const date = new Date(dateStr)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

const findMatchingAgentResponse = (agentResponseNotifications, pendingUniqueId) => {
  if (!pendingUniqueId) return null
  return agentResponseNotifications.find(res => {
    const resUniqueId = res.unique_id || res.data?.unique_id
    return resUniqueId === pendingUniqueId
  })
}

const WorkspaceSessions = () => {
  const dispatch = useDispatch()
  // All workspaces collapsed by default
  const [expandedWorkspace, setExpandedWorkspace] = useState(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const lastClickedSessionRef = useRef(null) // To prevent race conditions on session click

  // Optimize agent lookup
  const allAgentCards = useSelector(state => state.chat.allAgentCards?.data) || []
  const agentMap = useMemo(() => {
    return allAgentCards.reduce((acc, agent) => {
      acc[agent.agent_id] = agent
      return acc
    }, {})
  }, [allAgentCards])

  // Only get currentActiveTeams from chat state for shared team context
  const { currentActiveTeams } = useSelector(state => state.chat)

  // All workspace-specific state comes from workspace slice
  const {
    currentActiveWorkspaceSession,
    currentActiveWorkspace
  } = useSelector(state => state.workspace)

  const allListOfWorkspaceLoading = useSelector(state => state.workspace.allListOfWorkspace?.loading) || false
  const allListOfWorkspaceError = useSelector(state => state.workspace.allListOfWorkspace?.error)
  const allListOfWorkspace = useSelector(state => state.workspace.allListOfWorkspace?.data) || []
  const allListOfSessionByWorkspaceLoading = useSelector(state => state.workspace.allListOfSessionByWorkspace?.loading) || false
  const allListOfSessionByWorkspaceError = useSelector(state => state.workspace.allListOfSessionByWorkspace?.error)
  const allListOfSessionByWorkspace = useSelector(state => state.workspace.allListOfSessionByWorkspace?.data) || []
  const workspaceDetailsLoading = useSelector(state => state.workspace.workspaceDetails?.loading) || false
  const workspaceDetailsError = useSelector(state => state.workspace.workspaceDetails?.error)
  const workspaceDetails = useSelector(state => state.workspace.workspaceDetails?.data)
  const loadingBySession = useSelector(state => state.workspace.loadingBySession) || {}
  const agentEventNotifications = useSelector(state => state.notifications.agentEvents?.data) || []
  const agentResponseNotifications = useSelector(state => state.notifications.agentResponses?.data) || []

  const [activeLoaders, setActiveLoaders] = useState({})
  const loadersTimeoutRef = useRef({})
  const processedEventsRef = useRef(new Set())
  const isFirstRunRef = useRef(true)

  const processAgentEvent = useCallback((notif) => {
    const uniqueId = notif.id || notif.timestamp || JSON.stringify(notif)
    if (processedEventsRef.current.has(uniqueId)) return
    processedEventsRef.current.add(uniqueId)

    const sessionId = notif?.session_id
    if (!sessionId) return

    // Start or reset timer for this session id
    setActiveLoaders(prev => {
      if (prev[sessionId]) return prev
      return { ...prev, [sessionId]: true }
    })

    // Clear existing timer if present
    if (loadersTimeoutRef.current[sessionId]) {
      clearTimeout(loadersTimeoutRef.current[sessionId])
    }

    // Set timer to remove from active loaders after last notification
    loadersTimeoutRef.current[sessionId] = setTimeout(() => {
      setActiveLoaders(prev => {
        const newLoaders = { ...prev }
        delete newLoaders[sessionId]
        return newLoaders
      })
      delete loadersTimeoutRef.current[sessionId]
    }, 500)
  }, [])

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

    agentEventNotifications.forEach(processAgentEvent)
  }, [agentEventNotifications, processAgentEvent])

  // Scroll to active session in sidebar when it changes
  useEffect(() => {
    const sessionId = currentActiveWorkspaceSession?.session_id || currentActiveWorkspaceSession?.id
    if (!sessionId) return
    const el = document.getElementById(`session-item-${sessionId}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [currentActiveWorkspaceSession])

  const handleSessionResponseFetched = useCallback((sessionId, preserveData, result) => {
    const fetchedData = result?.payload?.data?.data
    if (!fetchedData) return
    const mergedData = {
      ...fetchedData,
      ...preserveData,
      session_id: sessionId,
      workspace: {
        workspace_id: currentActiveWorkspace?.id,
        name: currentActiveWorkspace?.name
      }
    }
    dispatch(setCurrentActiveWorkspaceSession(mergedData))
  }, [currentActiveWorkspace, dispatch])

  // Watch for Agent RESPONSES to clear pending state globally
  useEffect(() => {
    if (!allListOfSessionByWorkspace || allListOfSessionByWorkspace.length === 0 || !agentResponseNotifications || agentResponseNotifications.length === 0) return;

    allListOfSessionByWorkspace.forEach(session => {
      const isWaiting = session.has_pending_request || loadingBySession[session.id];
      if (!isWaiting) return;

      const matchingResponse = findMatchingAgentResponse(agentResponseNotifications, session.pending_request?.unique_id);
      if (!matchingResponse) return;

      dispatch(setLoadingForWorkspaceSession({ sessionId: session.id, loading: false }));
      dispatch(updateWorkspaceSessionPendingState({ sessionId: session.id, has_pending_request: false }));

      if (currentActiveWorkspaceSession?.session_id === session.id) {
        const preserveData = {
          agent_enabled_in_workspace: currentActiveWorkspaceSession.agent_enabled_in_workspace
        }
        dispatch(getWorkspaceConverstionsBySessionId(session.id))
          .then(handleSessionResponseFetched.bind(null, session.id, preserveData));
      }
    });
  }, [agentResponseNotifications, allListOfSessionByWorkspace, dispatch, currentActiveWorkspaceSession, loadingBySession, handleSessionResponseFetched]);

  // Sync Redux loading state with session data (has_pending_request)
  useEffect(() => {
    if (allListOfSessionByWorkspace?.length > 0) {
      allListOfSessionByWorkspace.forEach(session => {
        const isApiPending = !!session.has_pending_request;
        const isReduxLoading = !!loadingBySession[session.id];
        const isActiveSession = currentActiveWorkspaceSession?.session_id === session.id;

        if (isApiPending && !isReduxLoading) {
          dispatch(setLoadingForWorkspaceSession({
            sessionId: session.id,
            loading: true
          }));
        }
        else if (!isApiPending && isReduxLoading && !isActiveSession) {
          dispatch(setLoadingForWorkspaceSession({
            sessionId: session.id,
            loading: false
          }));
        }
      });
    }
  }, [allListOfSessionByWorkspace, loadingBySession, dispatch, currentActiveWorkspaceSession?.session_id]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(loadersTimeoutRef.current).forEach(clearTimeout)
      loadersTimeoutRef.current = {}
    }
  }, [])

  useEffect(() => {
    if (currentActiveTeams?.team_id) {
      dispatch(
        fetchListOfWorkspaces({
          teamId: currentActiveTeams.team_id,
          userId: localStorage.getItem('user_id')
        })
      )
    }
  }, [currentActiveTeams?.team_id, dispatch])


  const handleWorkspaceClick = workspace => {
    const isAlreadyActive =
      currentActiveWorkspace?.id === workspace.id ||
      expandedWorkspace === workspace.id

    if (isAlreadyActive) {
      // Collapse/Deselect if already expanded or active
      setExpandedWorkspace(null)
      dispatch(setCurrentActiveWorkspace(null))
      dispatch(setCurrentActiveWorkspaceSession(null))
      dispatch(setCurrentActiveWorkspaceAgent(null))
    } else {
      // Expand the clicked workspace, set as current, and fetch its sessions
      setExpandedWorkspace(workspace.id)
      dispatch(setCurrentActiveWorkspace(workspace))
      dispatch(setCurrentActiveWorkspaceAgent(null))
      dispatch(fetchListOfSessionByWorkspace({
        teamId: currentActiveTeams?.team_id,
        workspaceId: workspace?.id
      }))
    }
  }

  const lastCreateSessionClickTime = useRef(0);

  const handleCreateSession = (workspace, e) => {
    e.stopPropagation()

    // Throttle check: 1 second
    const now = Date.now();
    if (now - lastCreateSessionClickTime.current < 4000) {
      return;
    }
    lastCreateSessionClickTime.current = now;

    if (workspace.is_expired) {
      message.warning('This workspace has expired. No new sessions can be created.')
      return
    }

    // Switch workspace if needed
    if (currentActiveWorkspace?.id !== workspace.id) {
      setExpandedWorkspace(workspace.id)
      dispatch(setCurrentActiveWorkspace(workspace))
      if (currentActiveTeams?.team_id) {
        dispatch(fetchListOfSessionByWorkspace({
          teamId: currentActiveTeams.team_id,
          workspaceId: workspace.id
        }))
      }
    }

    // Check if workspace already has 5 sessions (using current list if workspace is active, or we might need to rely on what we have)
    // Note: If we just switched workspaces, allListOfSessionByWorkspace might not be updated yet.
    // Ideally we should check the count from the workspace object or wait for fetch.
    // However, assuming the list is up to date for the active workspace:
    if (currentActiveWorkspace?.id === workspace.id) {
      if (allListOfSessionByWorkspace?.length >= MAX_SESSIONS_ALLOWED) {
        message.warning(`A workspace can only have a maximum of ${MAX_SESSIONS_ALLOWED} sessions.`);
        return;
      }
    }

    dispatch(stopSpeech())
    dispatch(setWorkspaceNewConversations(true))
    dispatch(setNewWorkspaceConversation(true))
    dispatch(setWorkspaceConversations([]))
    dispatch(setCurrentActiveWorkspaceSession(null))
    // We can also clear the agent if we want a fresh start,
    // but often keeping the last used or default is fine unless logic dictates otherwise.
    dispatch(setCurrentActiveWorkspaceAgent(null))
    // Clear any stale loading state for new sessions
    dispatch(setLoadingForWorkspaceSession({ sessionId: '__new__', loading: false }))

    // Fetch activity thread for the workspace
    dispatch(fetchActivityThread({
      workspaceId: workspace.id
    }))
  }

  const handleSessionClick = useCallback(
    async (session, e) => {
      e.stopPropagation()

      // Update ref to current session immediately
      lastClickedSessionRef.current = session.id

      dispatch(stopSpeech())
      dispatch(setWorkspaceNewConversations(false))
      dispatch(setNewWorkspaceConversation(false))

      // Optimistic Update: Immediately set active session
      const optimisticSession = {
        ...session,
        session_id: session.id,
        workspace: {
          workspace_id: currentActiveWorkspace?.id,
          name: currentActiveWorkspace?.name
        }
      }
      dispatch(setCurrentActiveWorkspaceSession(optimisticSession))

      // Optimistic Update: Immediately set active agent
      const sessionAgentId = session.agent?.agent_id
      const optimisticAgent = (sessionAgentId ? agentMap[sessionAgentId] : null) || session.agent
      if (optimisticAgent) {
        dispatch(setCurrentActiveWorkspaceAgent(optimisticAgent))
        dispatch(setCurrentActiveAgent(optimisticAgent))
      }

      // Fetch workspace details for LiveMode filters
      if (currentActiveWorkspace?.id) {
        dispatch(fetchWorkspaceDetails(currentActiveWorkspace.id))
      }

      // Note: We don't clear conversations here to avoid flashing empty state in smooth mode
      // dispatch(setWorkspaceConversations([]))

      try {
        const result = await Promise.resolve(dispatch(getWorkspaceConverstionsBySessionId(session.id)))

        // Race condition check: If this session is no longer the active one, ignore the result
        if (session.id !== lastClickedSessionRef.current) {
          console.log('Ignored stale session response:', session.id)
          return
        }

        // Merge session data with API response, ensuring agent_enabled_in_workspace is preserved
        const sessionData = {
          ...result?.payload?.data?.data,
          agent_enabled_in_workspace: session.agent_enabled_in_workspace,
          session_id: session.id,
          workspace: {
            workspace_id: currentActiveWorkspace?.id,
            name: currentActiveWorkspace?.name
          }
        }

        const remoteAgent = sessionData?.agent
        const fullAgent = (remoteAgent?.agent_id ? agentMap[remoteAgent.agent_id] : null) || remoteAgent

        dispatch(setCurrentActiveWorkspaceSession(sessionData))
        console.log('result--session', sessionData)
        dispatch(setCurrentActiveWorkspaceAgent(fullAgent))

        // Set active tab based on agent type
        if (fullAgent?.is_micro_front || fullAgent?.is_premium_agent) {
          dispatch(setPendingWorkspaceTab(`premium-agent-${fullAgent.agent_id}`))
        } else {
          dispatch(setPendingWorkspaceTab('chat'))
        }

        // Fetch activity thread for the selected session
        if (fullAgent?.agent_id) {
          dispatch(fetchActivityThread({
            workspaceId: currentActiveWorkspace?.id,
            // agentId: fullAgent.agent_id
          }))
        }

        // dispatch(
        //   s3UploadedAttachments({
        //     userId: localStorage.getItem('user_id'),
        //     agentId: fullAgent?.agent_id
        //   })
        // )
      } catch (error) {
        console.error('Error fetching conversations:', error)
        // Clear conversations on error too
        dispatch(setWorkspaceConversations([]))
      }
    },
    [dispatch, agentMap, currentActiveWorkspace?.id]
  )

  const handleWorkspaceEdit = (workspace, e) => {
    e.stopPropagation()
    // Only fetch workspace details needed for the edit modal
    dispatch(fetchWorkspaceDetails(workspace.id))
    dispatch(fetchPlanEndDate(localStorage.getItem("organization_id")));
    setIsEditModalOpen(true)
  }

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false)
  }

  const handleWorkspaceUpdateSuccess = () => {
    setIsEditModalOpen(false)
    // Refresh workspace list after successful update
    if (currentActiveTeams?.team_id) {
      dispatch(
        fetchListOfWorkspaces({
          teamId: currentActiveTeams.team_id,
          userId: localStorage.getItem('user_id')
        })
      )
    }
  }

  const sortedWorkspaces = useMemo(() => {
    if (!allListOfWorkspace || !Array.isArray(allListOfWorkspace)) return []

    return [...allListOfWorkspace].sort((a, b) => {
      // 1. Sort by Expiry: Active (false) comes before Expired (true)
      const aExpired = !!a.is_expired
      const bExpired = !!b.is_expired

      if (aExpired !== bExpired) {
        return aExpired ? 1 : -1
      }

      // 2. Sort by Created Date: Newest first
      return getWorkspaceCreatedTime(b.created_at) - getWorkspaceCreatedTime(a.created_at)
    })
  }, [allListOfWorkspace])

  return (
    <div className='flex flex-col flex-1 min-h-0 overflow-hidden p-1'>
      <div className='my-3'>
        {/* this only current team and token usage without the search bar and list */}
        <TeamTokenUsage isTeamList={false} />
      </div>

      {/* Horizontal line after each item */}
      <div className='border-t border-[#DEE4EE]'></div>

      {allListOfWorkspaceLoading && (
        <div className='flex-1 overflow-y-auto overflow-x-hidden mt-3 pr-1'>
          {['sk-0', 'sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5'].map((skKey) => (
            <div key={skKey} className="mb-2 mt-1 mx-0.5 p-2 animate-pulse">
              <div className='w-full'>
                <div className='flex items-center justify-between'>
                  <div className='flex flex-col flex-1 min-w-0'>
                    <div className='flex items-center justify-between'>
                      <div className='flex items-center'>
                        {/* Vertical Marker */}
                        <div className='w-[3px] h-7 bg-gray-200 mr-1 rounded-sm'></div>
                        {/* Name */}
                        <div className='h-4 bg-gray-200 rounded w-28'></div>
                      </div>
                      {/* Arrow Icon Placeholder - Right Side */}
                      <div className='w-4 h-4 bg-gray-200 rounded-full'></div>
                    </div>
                    {/* Sub-info Section */}
                    <div className='mt-0.5 ml-1'>
                      <div className='mb-1 mt-1'>
                        {/* Status Badge */}
                        <div className='h-3.5 bg-gray-100 rounded w-10'></div>
                      </div>
                      {/* Validity Date */}
                      <div className='h-2.5 bg-gray-100 rounded w-20 mt-1'></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {!allListOfWorkspaceLoading && allListOfWorkspaceError && (
        <div style={{ padding: '20px' }}>
          <Empty description='Error loading workspaces' />
        </div>
      )}
      {!allListOfWorkspaceLoading && !allListOfWorkspaceError && !allListOfWorkspace?.length && (
        <div style={{ padding: '20px' }}>
          <Empty description='No workspaces found' />
        </div>
      )}
      {!allListOfWorkspaceLoading && !allListOfWorkspaceError && allListOfWorkspace?.length > 0 && (
        <div style={{ maxHeight: 'calc(-275px + 100vh)' }} className='flex-1 overflow-y-auto overflow-x-hidden mt-3 pr-1  [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-400 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-500 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full'>
          <List
            dataSource={sortedWorkspaces}
            renderItem={item => {
              const isExpanded = expandedWorkspace === item.id
              const isCurrentActive = currentActiveWorkspace?.id === item.id
              const workspaceSessions = Array.isArray(allListOfSessionByWorkspace)
                ? [...allListOfSessionByWorkspace].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
                : []

              return (
                <React.Fragment key={item.id}>
                  <WorkspaceListItem
                    item={item}
                    isExpanded={isExpanded}
                    isCurrentActive={isCurrentActive}
                    allListOfSessionByWorkspaceLoading={allListOfSessionByWorkspaceLoading}
                    allListOfSessionByWorkspaceError={allListOfSessionByWorkspaceError}
                    allListOfSessionByWorkspace={allListOfSessionByWorkspace}
                    workspaceSessions={workspaceSessions}
                    currentActiveWorkspaceSession={currentActiveWorkspaceSession}
                    loadingBySession={loadingBySession}
                    activeLoaders={activeLoaders}
                    agentEventNotifications={agentEventNotifications}
                    onWorkspaceClick={handleWorkspaceClick}
                    onWorkspaceEdit={handleWorkspaceEdit}
                    onCreateSession={handleCreateSession}
                    onSessionClick={handleSessionClick}
                  />
                  <div style={{ borderTop: '1px solid #DEE4EE' }} className='mx-1' />
                </React.Fragment>
              )
            }}
          />
        </div>
      )}

      {/* Update Workspace Modal */}
      <UpdateWorkSpace
        isModalOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        onUpdateSuccess={handleWorkspaceUpdateSuccess}
        workspaceDetails={workspaceDetails}
        workspaceDetailsLoading={workspaceDetailsLoading}
        workspaceDetailsError={workspaceDetailsError}
      />
    </div >
  )
}

export default WorkspaceSessions
