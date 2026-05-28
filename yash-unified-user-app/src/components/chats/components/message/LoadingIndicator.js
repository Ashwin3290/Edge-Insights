import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import { mascotFaceUrl } from '../../../../utils/brandAssets'

const rotatingMessages = [
  'Thinking',
  'Searching',
  'Reading',
  'Analyzing',
  'Processing',
  'Executing',
  'Fetching',
  'Computing',
  'Evaluating',
  'Synthesizing',
  'Understanding',
  'Reasoning'
]

const LoadingIndicator = ({ pendingRequestMessageId, pendingRequestUniqueId, sessionId }) => {
  const agentEventNotifications = useSelector(
    state => state.notifications.agentEvents?.data
  ) || []
  const { currentActiveSession, currentActiveAgent } = useSelector(state => state.chat)

  // Get all matching agent events for this pendingMessageId
  // Strictly trace events by the unique request ID (unique_id) as per user requirement.
  const matchingEvents = agentEventNotifications?.filter(
    evt => {
      if (pendingRequestUniqueId) {
        return evt?.unique_id === pendingRequestUniqueId;
      }
      // Fallback only if unique_id is missing (though it should exist for new requests)
      return evt?.message_id === pendingRequestMessageId;
    }
  ) || []

  // Select the last (most recent) matching event
  const lastMatchingEvent =
    matchingEvents.length > 0 ? matchingEvents[matchingEvents.length - 1] : null

  // State for rotating message
  const [messageIndex, setMessageIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex(idx => (idx + 1) % rotatingMessages.length)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  // Debug: Log key states and props (only run when primary props change)
  useEffect(() => {
    console.log('pendingRequestMessageId:', pendingRequestMessageId)
    console.log('sessionId:', sessionId)
    console.log('currentActiveSession:', currentActiveSession?.session_id)
    console.log('pendingRequestUniqueId:', pendingRequestUniqueId)
    console.log('agentEventNotifications count:', agentEventNotifications?.length)
  }, [pendingRequestMessageId, sessionId, currentActiveSession?.session_id, pendingRequestUniqueId, agentEventNotifications?.length])

  console.log('currentActiveAgent:', currentActiveAgent?.is_batch_processing_enabled)

  // Check for asynchronous agent type first
  if (currentActiveAgent?.is_batch_processing_enabled && (pendingRequestMessageId || pendingRequestUniqueId)) {
    // Determine the status text to display
    const statusText = lastMatchingEvent?.message || rotatingMessages[messageIndex]

    return (
      <div className="w-[600px] max-w-full mx-auto my-6 relative z-10 transition-all duration-300 ease-in-out px-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white/95 via-white/90 to-purple-50/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_32px_rgba(62,54,150,0.1)] transition-all duration-500 h-[220px] flex flex-col justify-center group">

          {/* Animated Background Blobs */}
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-purple-200/30 rounded-full blur-3xl animate-pulse-slow"></div>
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-64 h-64 bg-blue-200/30 rounded-full blur-3xl animate-pulse-slow delay-700"></div>

          {/* Subtle Grid Pattern Overlay */}
          <div className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: 'linear-gradient(#3E3696 1px, transparent 1px), linear-gradient(90deg, #3E3696 1px, transparent 1px)',
              backgroundSize: '30px 30px'
            }}
          ></div>

          {/* Top Gradient Line with Glow */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#3E3696] to-transparent opacity-50 shadow-[0_0_10px_rgba(62,54,150,0.5)]"></div>

          {/* Animated Waves at Bottom */}
          <div className="absolute bottom-0 left-0 right-0 z-0 h-24 opacity-80 overflow-hidden rounded-b-3xl">
            <svg className="absolute bottom-0 w-full h-full" viewBox="0 24 150 28" preserveAspectRatio="none" shapeRendering="auto">
              <defs>
                <path id="gentle-wave" d="M-160 44c30 0 58-18 88-18s 58 18 88 18 58-18 88-18 58 18 88 18 v44h-352z" />
              </defs>
              <g className="parallax">
                <use xlinkHref="#gentle-wave" x="48" y="0" fill="rgba(14, 165, 233, 0.15)" />  {/* Sky Blue (Light Blue) more visible */}
                <use xlinkHref="#gentle-wave" x="48" y="3" fill="rgba(192, 38, 211, 0.15)" />  {/* Fuchsia (Magenta) more visible */}
                <use xlinkHref="#gentle-wave" x="48" y="5" fill="rgba(124, 58, 237, 0.15)" />  {/* Violet (Purple) more visible */}
                <use xlinkHref="#gentle-wave" x="48" y="7" fill="rgba(62, 54, 150, 0.25)" />   {/* Brand Deep Purple Base darker */}
              </g>
            </svg>
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center p-4 text-center space-y-4 w-full">
            {/* Central Animated Element */}
            <div className="relative w-12 h-12 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-700 ease-out">
              {/* Complex Spinning Rings */}
              <div className="absolute inset-0 rounded-full border-[2px] border-transparent border-t-[#3E3696]/60 border-l-[#3E3696]/30 animate-[spin_3s_linear_infinite]"></div>
              <div className="absolute inset-1 rounded-full border-[1.5px] border-transparent border-r-purple-500/50 border-b-purple-500/30 animate-[spin_4s_linear_infinite_reverse]"></div>

              {/* Outer Decorative Ring */}
              <div className="absolute -inset-2 rounded-full border border-purple-100/50 animate-pulse"></div>

              {/* Central Glow */}
              <div className="absolute inset-0 bg-gradient-to-tr from-[#3E3696]/20 to-purple-500/20 blur-2xl rounded-full"></div>

              {/* Icon Container */}
              <div className="relative bg-white rounded-full p-2 shadow-[0_0_20px_rgba(0,0,0,0.05)] border border-white/80 ring-1 ring-purple-50">
                <img
                  src={globalThis.location.origin + mascotFaceUrl}
                  alt="Nia Mascot"
                  className="w-6 h-6 object-contain animate-[pulse_4s_ease-in-out_infinite]"
                />
              </div>
            </div>

            {/* Status Text & Message */}
            <div className="space-y-1 max-w-xl w-full flex flex-col items-center">
              <div className="h-auto flex items-center justify-center w-full relative">
                <h3 className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#3E3696] via-purple-600 to-[#3E3696] bg-[length:200%_auto] animate-gradient-fast tracking-tight line-clamp-2 pb-1">
                  {statusText}
                </h3>
              </div>

              <div className="space-y-1 pt-1 mb-2">
                <p className="text-[#3E3696] text-[10px] font-bold tracking-[0.2em] uppercase opacity-90 drop-shadow-sm">
                  Processing Request
                </p>
                <p className="text-gray-700 text-sm font-semibold leading-relaxed">
                  We'll notify you once the task is complete
                </p>
              </div>

              {/* Premium Progress Bar */}
              <div className="w-64 max-w-full h-1.5 bg-gray-100/50 rounded-full overflow-hidden relative shadow-inner ring-1 ring-black/5 backdrop-blur-sm mt-1">
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#3E3696] to-transparent w-[50%] blur-[3px] opacity-60 animate-[shimmer_1.5s_infinite]"></div>
                <div className="absolute inset-0 bg-gradient-to-r from-sky-400 via-fuchsia-500 to-violet-600 w-[200%] animate-[shimmer_2s_linear_infinite]"></div>
              </div>
            </div>

            <style>{`
              @keyframes shimmer {
                0% { transform: translateX(-100%); }
                100% { transform: translateX(50%); }
              }
              @keyframes gradient-fast {
                0% { background-position: 0% 50%; }
                50% { background-position: 100% 50%; }
                100% { background-position: 0% 50%; }
              }
              .animate-gradient-fast {
                animation: gradient-fast 3s ease infinite;
              }
              .animate-pulse-slow {
                animation: pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite;
              }
              .parallax > use {
                animation: move-forever 25s cubic-bezier(.55,.5,.45,.5) infinite;
              }
              .parallax > use:nth-child(1) {
                animation-delay: -2s;
                animation-duration: 7s;
              }
              .parallax > use:nth-child(2) {
                animation-delay: -3s;
                animation-duration: 10s;
              }
              .parallax > use:nth-child(3) {
                animation-delay: -4s;
                animation-duration: 13s;
              }
              .parallax > use:nth-child(4) {
                animation-delay: -5s;
                animation-duration: 20s;
              }
              @keyframes move-forever {
                0% { transform: translate3d(-90px,0,0); }
                100% { transform: translate3d(85px,0,0); }
              }
            `}</style>
          </div>
        </div>
      </div>
    )
  }

  // If there is a pendingRequestMessageId and event, show event message
  if (pendingRequestMessageId || pendingRequestUniqueId) {
    if (!lastMatchingEvent) {
      // Show rotating loading message while waiting for matching event
      return (
        <div className="flex items-center space-x-2 p-2">
          <span className="text-gray-600 text-sm">{rotatingMessages[messageIndex]}</span>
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
        {rotatingMessages[messageIndex]}
      </span>
      <div className="flex space-x-1">
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce"></div>
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
        <div className="w-1.5 h-1.5 bg-[#505050] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
      </div>
    </div>
  )
}

LoadingIndicator.propTypes = {
  pendingRequestUniqueId: PropTypes.string,
  sessionId: PropTypes.string,
  pendingRequestMessageId: PropTypes.string,
}

export default LoadingIndicator