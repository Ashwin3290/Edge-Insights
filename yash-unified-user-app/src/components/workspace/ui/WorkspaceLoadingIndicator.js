import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'

const workspaceRotatingMessages = [
  'Analyzing workspace data',
  'Processing documents',
  'Searching workspace files',
  'Organizing information',
  'Synthesizing content',
  'Reviewing workspace context',
  'Generating insights',
  'Compiling workspace results',
  'Evaluating workspace data',
  'Understanding workspace scope',
  'Processing workspace query',
  'Workspace analysis in progress'
]

const WorkspaceLoadingIndicator = ({ pendingRequestMessageId, pendingRequestUniqueId }) => {

  const agentEventNotifications = useSelector(
    state => state.notifications.agentEvents.data
  )
  const { currentActiveWorkspaceSession } = useSelector(state => state.workspace)

  // Get all matching agent events for this pendingMessageId
  const matchingEvents = agentEventNotifications?.filter(
    evt => (
      evt?.message_id === pendingRequestMessageId ||
      evt?.unique_id === pendingRequestUniqueId
    )
  ) || []

  // Select the last (most recent) matching event
  const lastMatchingEvent =
    matchingEvents.length > 0 ? matchingEvents[matchingEvents.length - 1] : null

  // State for rotating message
  const [messageIndex, setMessageIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex(idx => (idx + 1) % workspaceRotatingMessages.length)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  // Debug: Log key states and props (only run when primary props change)
  useEffect(() => {
    console.log('=== WorkspaceLoadingIndicator Debug ===')
    console.log('pendingRequestMessageId:', pendingRequestMessageId)
    console.log('pendingRequestUniqueId:', pendingRequestUniqueId)
    console.log('currentActiveWorkspaceSession:', currentActiveWorkspaceSession?.session_id)
    console.log('agentEventNotifications count:', agentEventNotifications?.length)
  }, [pendingRequestMessageId, pendingRequestUniqueId, currentActiveWorkspaceSession?.session_id, agentEventNotifications?.length])

  // If there is a pendingRequestMessageId and event, show event message
  if (pendingRequestMessageId || pendingRequestUniqueId) {
    if (!lastMatchingEvent) {
      // Show rotating loading message while waiting for matching event
      return (
        <div className="flex items-center space-x-2 p-2">
          <span className="text-gray-600 text-sm">{workspaceRotatingMessages[messageIndex]}</span>
          <div className="flex space-x-1">
            <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce"></div>
            <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
          </div>
        </div>
      )
    }
    const displayMessage =
      lastMatchingEvent.message || String(lastMatchingEvent)

    return (
      <div className="flex items-center space-x-2 p-2">
        <span className="text-gray-600 text-sm">{displayMessage}</span>
        <div className="flex space-x-1">
          <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce"></div>
          <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
          <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
        </div>
      </div>
    )
  }

  // If no pendingRequestMessageId, show rotating loading messages
  return (
    <div className="flex items-center space-x-2 p-2">
      <span className="text-gray-600 text-sm">
        {workspaceRotatingMessages[messageIndex]}
      </span>
      <div className="flex space-x-1">
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce"></div>
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
      </div>
    </div>
  )
}

WorkspaceLoadingIndicator.propTypes = {
    pendingRequestMessageId: PropTypes.string,
    pendingRequestUniqueId: PropTypes.string,
}

export default WorkspaceLoadingIndicator