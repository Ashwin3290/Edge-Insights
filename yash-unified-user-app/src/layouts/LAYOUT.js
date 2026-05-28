import React, { useEffect, useMemo } from 'react'
import PropTypes from 'prop-types'
import { Tooltip } from 'antd'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { routes } from '../utils/constants'
import { botLogo as nia_bot_logo } from '../utils/brandAssets'
import Chatbot from '../components/chats/Chatbot'
import {
  setCurrentActiveTabforSwitch,
  setActiveSidebarContent,
  setNewConversations,
  setMessageToEmptyForChat,
  setCurrentActiveSession,
} from '../redux/features/chat/chatSlice'

// ---------------------------------------------------------------------------
// Prod-style sidebar icons (gradient when active, white when inactive).
// ---------------------------------------------------------------------------
const ICONS = {
  teams: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 30 22' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M0 17.6c0-.76.19-1.45.58-2.08.39-.63.91-1.12 1.55-1.45 1.38-.69 2.78-1.21 4.2-1.55 1.42-.34 2.87-.52 4.34-.52s2.91.17 4.33.52c1.42.34 2.82.86 4.2 1.55.64.33 1.16.82 1.55 1.45.39.63.58 1.32.58 2.08v1.07c0 .73-.26 1.36-.78 1.88s-1.15.78-1.88.78H2.67c-.73 0-1.36-.26-1.88-.78S0 19.4 0 18.67V17.6zm26.67 3.73h-3.4c.24-.4.43-.83.55-1.28.12-.46.18-.92.18-1.39v-1.33c0-.98-.27-1.92-.82-2.82-.54-.9-1.31-1.67-2.32-2.32 1.13.13 2.2.36 3.2.68s1.93.72 2.8 1.18c.8.45 1.41.94 1.83 1.49.42.54.63 1.14.63 1.78v1.33c0 .73-.26 1.36-.78 1.88s-1.15.78-1.88.78zM10.67 10.67c-1.47 0-2.72-.53-3.77-1.57S5.33 6.8 5.33 5.33s.52-2.72 1.57-3.77S9.2 0 10.67 0s2.72.52 3.77 1.57 1.57 2.3 1.57 3.77-.52 2.72-1.57 3.77-2.3 1.57-3.77 1.57zM24 5.33c0 1.47-.52 2.72-1.57 3.77S20.13 10.67 18.67 10.67c-.24 0-.55-.03-.93-.08s-.7-.12-.93-.18c.6-.71 1.06-1.5 1.38-2.37s.48-1.77.48-2.7-.16-1.83-.48-2.7S17.4.98 16.8.27c.31-.11.62-.18.93-.22S18.36 0 18.67 0c1.47 0 2.72.52 3.77 1.57S24 3.87 24 5.33zM2.67 18.67h16v-1.07c0-.24-.06-.47-.18-.67s-.28-.36-.48-.47c-1.2-.6-2.41-1.05-3.63-1.35S11.91 14.67 10.67 14.67s-2.48.15-3.7.45-2.43.75-3.63 1.35c-.2.11-.36.27-.48.47s-.18.42-.18.67v1.07zm8-10.67c.73 0 1.36-.26 1.88-.78s.78-1.15.78-1.88-.26-1.36-.78-1.88-1.15-.78-1.88-.78-1.36.26-1.88.78-.78 1.15-.78 1.88.26 1.36.78 1.88 1.15.78 1.88.78z'
        fill={active ? 'url(#g_teams)' : '#FFFFFF'} />
      <defs><linearGradient id='g_teams' x1='18.7' y1='-0.3' x2='14.9' y2='16.8' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  agents: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M1.33 24c-.38 0-.69-.13-.95-.38S0 23.04 0 22.67v-5.34c0-.73.26-1.36.78-1.88s1.15-.78 1.88-.78h16c.73 0 1.36.26 1.88.78s.78 1.15.78 1.88v5.34c0 .38-.13.69-.38.95s-.57.38-.95.38H1.33zm5.34-10.67C4.82 13.33 3.25 12.68 1.95 11.38S0 8.51 0 6.67s.65-3.42 1.95-4.72S4.82 0 6.67 0h8c1.84 0 3.42.65 4.72 1.95s1.95 2.87 1.95 4.72-.65 3.42-1.95 4.72-2.87 1.95-4.72 1.95H6.67zm-4 8h16v-4h-16v4zm4-10.66h8c1.11 0 2.06-.39 2.83-1.17s1.17-1.72 1.17-2.83-.39-2.06-1.17-2.83-1.72-1.17-2.83-1.17h-8c-1.11 0-2.06.39-2.83 1.17S2.67 5.56 2.67 6.67s.39 2.06 1.17 2.83 1.72 1.17 2.83 1.17zM6.67 8c.38 0 .69-.13.95-.38s.38-.57.38-.95-.13-.69-.38-.95S7.04 5.33 6.67 5.33s-.69.13-.95.38S5.33 6.29 5.33 6.67s.13.69.38.95.57.38.95.38zm8 0c.38 0 .69-.13.95-.38s.38-.57.38-.95-.13-.69-.38-.95-.57-.38-.95-.38-.69.13-.95.38-.38.57-.38.95.13.69.38.95.57.38.95.38z'
        fill={active ? 'url(#g_agents)' : '#FFFFFF'} />
      <defs><linearGradient id='g_agents' x1='13.6' y1='-0.3' x2='7.4' y2='17.6' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  chat: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 20 19' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M19 18.6c-.13 0-.26-.03-.38-.08s-.22-.12-.32-.22L16 16H6c-.55 0-1.02-.2-1.41-.59S4 14.55 4 14v-1h11c.55 0 1.02-.2 1.41-.59S17 11.55 17 11V4h1c.55 0 1.02.2 1.41.59S20 5.45 20 6v11.58c0 .3-.1.55-.3.74s-.43.28-.7.28zM2 10.18L3.18 9H13V2H2v8.18zM1 13.6c-.27 0-.5-.1-.7-.29s-.3-.43-.3-.73V2C0 1.45.2.98.59.59S1.45 0 2 0h11c.55 0 1.02.2 1.41.59S15 1.45 15 2v7c0 .55-.2 1.02-.59 1.41S13.55 11 13 11H4l-2.3 2.3c-.1.1-.21.18-.33.23s-.24.07-.37.07z'
        fill={active ? 'url(#g_chat)' : '#FFFFFF'} />
      <defs><linearGradient id='g_chat' x1='12.7' y1='-0.3' x2='8.9' y2='14.8' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  workspace: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 30 22' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M0 20v-4c0-.76.26-1.39.78-1.9S1.93 13.33 2.67 13.33h4.37c.45 0 .87.11 1.27.33s.72.52.97.9c.64.87 1.43 1.54 2.38 2.03.94.49 1.95.74 3.01.74 1.09 0 2.1-.24 3.05-.74.94-.49 1.73-1.16 2.35-2.03.29-.38.63-.68 1.02-.9s.79-.33 1.22-.33h4.37c.76 0 1.39.26 1.9.78s.78 1.15.78 1.9v4c0 .38-.13.69-.38.95s-.57.38-.95.38h-6.67c-.38 0-.69-.13-.95-.38s-.38-.57-.38-.95v-1.7c-.78.55-1.62.98-2.52 1.27s-1.84.43-2.81.43c-.96 0-1.89-.15-2.8-.45s-1.76-.73-2.53-1.28V20c0 .38-.13.69-.38.95s-.57.38-.95.38h-6.67c-.38 0-.69-.13-.95-.38s-.38-.57-.38-.95zM14.67 16c-.84 0-1.64-.19-2.4-.58s-1.39-.93-1.9-1.62c-.38-.55-.85-.99-1.42-1.32s-1.18-.49-1.85-.49c.49-.82 1.52-1.47 3.1-1.95s3.07-.71 4.47-.71 2.89.24 4.47.72 2.62 1.13 3.1 1.95c-.64 0-1.26.16-1.83.48s-1.05.76-1.43 1.32c-.49.71-1.11 1.26-1.87 1.63S15.53 16 14.67 16zM4 12c-1.11 0-2.06-.39-2.83-1.17S0 9.11 0 8s.39-2.08 1.17-2.85S2.89 4 4 4s2.08.38 2.85 1.15S8 6.87 8 8s-.38 2.06-1.15 2.83S5.13 12 4 12zM25.33 12c-1.11 0-2.06-.39-2.83-1.17S21.33 9.11 21.33 8s.39-2.08 1.17-2.85S24.22 4 25.33 4 27.42 4.38 28.18 5.15 29.33 6.87 29.33 8s-.38 2.06-1.15 2.83S26.47 12 25.33 12zM14.67 8c-1.11 0-2.06-.39-2.83-1.17S10.67 5.11 10.67 4s.39-2.08 1.17-2.85S13.56 0 14.67 0s2.08.38 2.85 1.15 1.15 1.72 1.15 2.85-.38 2.06-1.15 2.83S15.8 8 14.67 8z'
        fill={active ? 'url(#g_ws)' : '#FFFFFF'} />
      <defs><linearGradient id='g_ws' x1='18.7' y1='-0.3' x2='14.9' y2='16.8' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  guide: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 30 21' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M7.33 16c1.04 0 2.06.12 3.05.35s1.97.58 2.95 1.05V4.27C12.42 3.73 11.46 3.33 10.43 3.07s-2.06-.4-3.1-.4c-.8 0-1.59.08-2.38.23s-1.51.4-2.27.7V16.8c.78-.27 1.55-.47 2.32-.6S6.53 16 7.33 16zm8.67 1.4c.98-.47 1.96-.82 2.95-1.05s2.01-.35 3.05-.35c.8 0 1.58.07 2.35.2s1.54.33 2.32.6V3.6c-.73-.31-1.49-.55-2.28-.7s-1.59-.23-2.39-.23c-1.04 0-2.08.13-3.1.4s-1.99.67-2.9 1.2v13.13zm-1.33 3.23c-.31 0-.61-.04-.88-.12s-.54-.18-.78-.32c-.87-.51-1.78-.89-2.73-1.15s-1.93-.38-2.95-.38c-.93 0-1.85.12-2.75.37s-1.76.59-2.58 1.04c-.47.24-.92.23-1.35-.03S0 19.38 0 18.87V2.8c0-.24.06-.48.18-.7s.31-.39.55-.5C1.76 1.07 2.82.67 3.93.4S6.18 0 7.33 0c1.29 0 2.55.17 3.78.5s2.42.83 3.55 1.5C15.8 1.33 16.98.83 18.22.5s2.5-.5 3.78-.5c1.16 0 2.29.13 3.4.4s2.18.67 3.2 1.2c.24.11.43.28.55.5s.18.46.18.7v16.07c0 .51-.22.9-.65 1.17s-.88.27-1.35.03c-.82-.44-1.68-.79-2.58-1.03s-1.82-.37-2.75-.37c-1 0-1.98.13-2.93.38s-1.86.64-2.73 1.15c-.24.13-.5.24-.78.32s-.57.12-.88.12z'
        fill={active ? 'url(#g_guide)' : '#FFFFFF'} />
      <defs><linearGradient id='g_guide' x1='18.7' y1='-0.3' x2='15.1' y2='16.3' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  feedback: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M7 22V11M2 13v7c0 1.1.9 2 2 2h13.43c1.48 0 2.74-1.08 2.96-2.54l1.08-7c.28-1.82-1.13-3.46-2.97-3.46H14V4.47C14 3.1 12.9 2 11.53 2c-.32 0-.61.19-.74.49l-3.52 7.92c-.16.36-.52.59-.91.59H4c-1.1 0-2 .9-2 2z'
        stroke={active ? 'url(#g_fb)' : '#FFFFFF'} strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
      <defs><linearGradient id='g_fb' x1='12' y1='2' x2='12' y2='22' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  notification: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z'
        fill={active ? 'url(#g_notif)' : '#FFFFFF'} />
      <defs><linearGradient id='g_notif' x1='18' y1='2.5' x2='6' y2='22' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
  support: (active) => (
    <svg className='w-4 h-4' viewBox='0 0 27 24' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M13.33 24c-.38 0-.69-.13-.95-.38S12 23.04 12 22.67c0-.38.13-.69.38-.95s.57-.38.95-.38h9.34v-9.47c0-2.6-.91-4.81-2.72-6.62S15.93 2.53 13.33 2.53s-4.81.91-6.62 2.72S4 9.27 4 11.87v6.8c0 .38-.13.69-.38.95s-.57.38-.95.38c-.73 0-1.36-.26-1.88-.78S0 18.07 0 17.33v-2.66c0-.47.12-.91.35-1.32s.56-.74.98-.98l.1-1.77c.18-1.51.62-2.91 1.32-4.2s1.58-2.41 2.63-3.37C6.44 2.07 7.65 1.33 9.02.8 10.38.27 11.82 0 13.33 0c1.51 0 2.94.27 4.3.8 1.36.53 2.57 1.27 3.63 2.22 1.07.94 1.94 2.06 2.63 3.35s1.13 2.69 1.33 4.2l.1 1.73c.42.2.75.5.98.9s.35.82.35 1.27v3.06c0 .44-.12.86-.35 1.26s-.56.7-.98.9V21.33c0 .73-.26 1.36-.78 1.88S23.4 24 22.67 24h-9.34zM9.33 14.67c-.38 0-.69-.13-.95-.38s-.38-.57-.38-.95.13-.69.38-.95.57-.38.95-.38.69.13.95.38.38.57.38.95-.13.69-.38.95-.57.38-.95.38zm8 0c-.38 0-.69-.13-.95-.38s-.38-.57-.38-.95.13-.69.38-.95.57-.38.95-.38.69.13.95.38.38.57.38.95-.13.69-.38.95-.57.38-.95.38zM5.37 12.6c-.16-2.36.55-4.38 2.13-6.07s3.54-2.53 5.9-2.53c1.98 0 3.72.63 5.22 1.88s2.41 2.86 2.72 4.82c-2.02-.02-3.88-.57-5.58-1.63s-3-2.51-3.92-4.33c-.36 1.78-1.11 3.36-2.25 4.75s-2.55 2.43-4.22 3.12z'
        fill={active ? 'url(#g_sup)' : '#FFFFFF'} />
      <defs><linearGradient id='g_sup' x1='17' y1='-0.3' x2='11.8' y2='18.4' gradientUnits='userSpaceOnUse'>
        <stop stopColor='#DC7CEF' /><stop offset='0.52' stopColor='#4495EB' /><stop offset='1' stopColor='#66CCE5' />
      </linearGradient></defs>
    </svg>
  ),
}

// Visual NIA wordmark used under the bot logo in prod.
function NiaWordmark() {
  return (
    <svg className='-mt-0.5' width='40' height='15' viewBox='0 0 68 27' fill='none' xmlns='http://www.w3.org/2000/svg'>
      <path d='M26.29 26.76h-8.54L6.87 5.64v21.12H0V0h8.72l10.66 20.99V0h6.91v26.76z' fill='#fff' />
      <path d='M37.61 26.76h-6.91V0h6.91v26.76z' fill='#fff' />
      <path d='M68 26.76H48.62c-4.93 0-6.91-1.91-6.91-8.03v-2.75c0-6.08 1.85-7.99 6.91-7.99h12.42V6.75c0-1.78-.8-2.71-2.42-2.71H42.54V0h18.59C66.15 0 68 2 68 7.99v18.78zM61.04 22.73V12.03H50.95c-1.59 0-2.33.75-2.33 2.27v6.43c0 1.33.75 2 2.29 2h10.13z' fill='#fff' />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Nav item button — used for both active (chat/agents) and disabled placeholders.
// ---------------------------------------------------------------------------
function NavButton({ label, icon, active, disabled, onClick, badge }) {
  return (
    <Tooltip title={label} placement='right'>
      <button
        type='button'
        onClick={disabled ? undefined : onClick}
        aria-pressed={active}
        aria-disabled={disabled || undefined}
        className='relative w-12 h-12 flex items-center justify-center transition-all'
        style={{
          opacity: disabled ? 0.78 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <div className='relative z-10 flex items-center justify-center w-6 h-6'>
          {icon}
        </div>
        {badge && badge > 0 && (
          <span className='absolute top-1 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C21020] text-white text-[9px] font-semibold flex items-center justify-center z-20'>
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </button>
    </Tooltip>
  )
}

NavButton.propTypes = {
  label: PropTypes.string,
  icon: PropTypes.node,
  active: PropTypes.bool,
  disabled: PropTypes.bool,
  onClick: PropTypes.func,
  badge: PropTypes.number,
}

// ---------------------------------------------------------------------------
// Main layout
// ---------------------------------------------------------------------------
export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const onAgents = location.pathname === routes.USER_AGENTS
  const onChat = location.pathname === routes.USER_CHAT

  // Order matches the prod sidebar in the screenshot.
  const items = useMemo(
    () => [
      { key: 'teams', label: 'Teams', icon: 'teams', disabled: true },
      { key: 'agents', label: 'Agents', icon: 'agents', onClick: () => navigate(routes.USER_AGENTS), active: onAgents },
      { key: 'chat', label: 'Chat', icon: 'chat', onClick: () => navigate(routes.USER_CHAT), active: onChat },
      { key: 'workspace', label: 'Workspace', icon: 'workspace', disabled: true },
      { key: 'guide', label: 'Guide', icon: 'guide', disabled: true },
      { key: 'feedback', label: 'Feedback', icon: 'feedback', disabled: true },
      { key: 'notification', label: 'Notifications', icon: 'notification', disabled: true, badge: 18 },
      { key: 'support', label: 'Support', icon: 'support', disabled: true },
    ],
    [navigate, onAgents, onChat]
  )

  const activeIndex = items.findIndex(i => i.active)

  useEffect(() => {
    if (onAgents) {
      dispatch(setCurrentActiveTabforSwitch('agents'))
      dispatch(setActiveSidebarContent('agents'))
      dispatch(setNewConversations(true))
      dispatch(setMessageToEmptyForChat(true))
      dispatch(setCurrentActiveSession(null))
    } else if (onChat) {
      dispatch(setCurrentActiveTabforSwitch('chat'))
      dispatch(setActiveSidebarContent('chat'))
    }
  }, [onAgents, onChat, dispatch])

  return (
    <div className='flex h-screen w-screen overflow-hidden bg-[#F6F6FD]'>
      {/* Sidebar */}
      <aside className='relative w-14 h-screen bg-[#5C53C0] flex flex-col text-white select-none z-50'>
        {/* Brand */}
        <div className='flex flex-col items-center pt-2 mb-6 justify-center'>
          <img src={nia_bot_logo} alt='NIA' className='w-10 h-10 rounded-lg' />
          <NiaWordmark />
        </div>

        {/* Items + animated bubble */}
        <div className='relative z-10 flex flex-col items-center flex-1'>
          {/* White carve bubble pinned to active item */}
          {activeIndex >= 0 && (
            <svg
              className='absolute -right-[1px] w-[49px] h-[82px] transition-all duration-300 ease-in-out pointer-events-none'
              style={{ top: `${activeIndex * 48 + 24 - 41}px` }}
              viewBox='0 0 96 165'
              fill='none'
              xmlns='http://www.w3.org/2000/svg'
            >
              <path d='M0 84.7603C0 121.404 96 132.226 96 165V0C96 32.774 0 48.1164 0 84.7603Z' fill='#F6F6FD' />
            </svg>
          )}

          {items.map((it) => (
            <NavButton
              key={it.key}
              label={it.label}
              active={!!it.active}
              disabled={!!it.disabled}
              onClick={it.onClick}
              badge={it.badge}
              icon={ICONS[it.icon] ? ICONS[it.icon](!!it.active) : null}
            />
          ))}
        </div>

        {/* Profile avatar (bottom) */}
        <div className='py-2 flex flex-col items-center'>
          <div className='w-9 h-9 rounded-full bg-gradient-to-br from-[#DC7CEF] via-[#4495EB] to-[#66CCE5] p-[2px]'>
            <div className='w-full h-full rounded-full bg-white flex items-center justify-center text-[10px] font-semibold text-[#5C53C0]'>
              AC
            </div>
          </div>
        </div>
      </aside>

      <main className='flex-1 overflow-hidden bg-[#F6F6FD]'>
        <Chatbot />
      </main>
    </div>
  )
}
