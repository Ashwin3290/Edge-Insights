import React, { useState, useCallback } from 'react'
import {
    getAgentCards,
    masterFilterAgents,
    stopSpeech
} from '../../redux/features/chat/chatActions'
import {
    setActiveSidebarContent,
    setCurrentActiveAgent,
    setCurrentActiveSession,
    setCurrentActiveTabforSwitch,
    setNewConversations
} from '../../redux/features/chat/chatSlice'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { mascotFaceUrl } from '../../utils/brandAssets'

const HandIcon = () => (
    <svg width="18" height="18" viewBox="0 0 23 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fillRule="evenodd" clipRule="evenodd" d="M21.1056 12C21.6579 12 22.1056 12.4477 22.1056 13C22.1056 15.3869 21.1574 17.6761 19.4696 19.364C17.7818 21.0518 15.4926 22 13.1056 22C12.5533 22 12.1056 21.5523 12.1056 21C12.1056 20.4477 12.5533 20 13.1056 20C14.9621 20 16.7426 19.2625 18.0554 17.9497C19.3681 16.637 20.1056 14.8565 20.1056 13C20.1056 12.4477 20.5533 12 21.1056 12Z" fill="rgba(255,255,255,0.85)" />
        <path fillRule="evenodd" clipRule="evenodd" d="M12.9843 6.87868C13.5469 6.31607 14.31 6 15.1056 6C15.9013 6 16.6643 6.31607 17.2269 6.87868C17.7896 7.44129 18.1056 8.20435 18.1056 9V10C18.1056 10.5523 17.6579 11 17.1056 11C16.5533 11 16.1056 10.5523 16.1056 10V9C16.1056 8.73478 16.0003 8.48043 15.8127 8.29289C15.6252 8.10536 15.3708 8 15.1056 8C14.8404 8 14.5861 8.10536 14.3985 8.29289C14.211 8.48043 14.1056 8.73478 14.1056 9C14.1056 9.55228 13.6579 10 13.1056 10C12.5533 10 12.1056 9.55228 12.1056 9C12.1056 8.20435 12.4217 7.44129 12.9843 6.87868Z" fill="rgba(255,255,255,0.85)" />
        <path fillRule="evenodd" clipRule="evenodd" d="M8.98431 5.87868C9.54691 5.31607 10.31 5 11.1056 5C11.9013 5 12.6643 5.31607 13.2269 5.87868C13.7896 6.44129 14.1056 7.20435 14.1056 8V9C14.1056 9.55228 13.6579 10 13.1056 10C12.5533 10 12.1056 9.55228 12.1056 9V8C12.1056 7.73478 12.0003 7.48043 11.8127 7.29289C11.6252 7.10536 11.3708 7 11.1056 7C10.8404 7 10.5861 7.10536 10.3985 7.29289C10.211 7.48043 10.1056 7.73478 10.1056 8V9C10.1056 9.55228 9.65791 10 9.10563 10C8.55334 10 8.10563 9.55228 8.10563 9V8C8.10563 7.20435 8.4217 6.44129 8.98431 5.87868Z" fill="rgba(255,255,255,0.85)" />
        <path fillRule="evenodd" clipRule="evenodd" d="M4.9843 0.87868C5.54691 0.31607 6.30998 0 7.10563 0C7.90127 0 8.66434 0.31607 9.22694 0.87868C9.78955 1.44129 10.1056 2.20435 10.1056 3V8.5C10.1056 9.05228 9.65791 9.5 9.10563 9.5C8.55334 9.5 8.10563 9.05228 8.10563 8.5V3C8.10563 2.73478 8.00027 2.48043 7.81273 2.29289C7.62519 2.10536 7.37084 2 7.10563 2C6.84041 2 6.58605 2.10536 6.39852 2.29289C6.21098 2.48043 6.10563 2.73478 6.10563 3V13C6.10563 13.5523 5.65791 14 5.10563 14C4.55334 14 4.10563 13.5523 4.10563 13V3C4.10563 2.20435 4.4217 1.44129 4.9843 0.87868Z" fill="rgba(255,255,255,0.85)" />
        <path fillRule="evenodd" clipRule="evenodd" d="M19.1056 9C18.8404 9 18.586 9.10536 18.3985 9.29289C18.2109 9.48043 18.1056 9.73478 18.1056 10C18.1056 10.5523 17.6579 11 17.1056 11C16.5533 11 16.1056 10.5523 16.1056 10C16.1056 9.20435 16.4216 8.44129 16.9843 7.87868C17.5469 7.31607 18.3099 7 19.1056 7C19.9012 7 20.6643 7.31607 21.2269 7.87868C21.7895 8.44129 22.1056 9.20435 22.1056 10L22.1056 13C22.1056 15.3869 21.1574 17.6761 19.4696 19.364C17.7818 21.0518 15.4926 22 13.1056 22H11.1056C8.03676 22 6.08478 21.0322 4.41085 19.3695C4.41005 19.3687 4.40926 19.3679 4.40847 19.3671L0.808465 15.7671C0.796451 15.7551 0.784745 15.7428 0.773358 15.7302C0.257261 15.1586 -0.0192615 14.4104 0.00104411 13.6406C0.0213496 12.8707 0.336928 12.1382 0.882438 11.5946C1.42795 11.051 2.16161 10.738 2.93152 10.7205C3.70142 10.7029 4.4486 10.982 5.01836 11.5002C5.03006 11.5108 5.0415 11.5217 5.05268 11.5329L6.81268 13.2929C7.2032 13.6834 7.2032 14.3166 6.81268 14.7071C6.42215 15.0976 5.78899 15.0976 5.39847 14.7071L3.65811 12.9668C3.47014 12.8024 3.22725 12.7142 2.97717 12.7199C2.72054 12.7258 2.47598 12.8301 2.29415 13.0113C2.11231 13.1925 2.00712 13.4367 2.00035 13.6933C1.99377 13.9429 2.08077 14.1856 2.2438 14.374L5.82029 17.9505C5.82069 17.9509 5.82109 17.9513 5.82149 17.9517C7.12725 19.2483 8.57516 20 11.1056 20H13.1056C14.9621 20 16.7426 19.2625 18.0554 17.9497C19.3681 16.637 20.1056 14.8565 20.1056 13L20.1056 10C20.1056 9.73478 20.0002 9.48043 19.8127 9.29289C19.6251 9.10536 19.3708 9 19.1056 9Z" fill="rgba(255,255,255,0.85)" />
    </svg>
)

const NewChat = ({ disableExpand = false }) => {
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const { currentActiveTeams } = useSelector(state => state.chat)
    const userId = localStorage.getItem('user_id')
    const [hovered, setHovered] = useState(false)
    const expanded = hovered && !disableExpand

    const handleStartNewSession = useCallback(() => {
        navigate('/agents')
        dispatch(setCurrentActiveTabforSwitch('agents'))
        dispatch(stopSpeech())
        dispatch(setNewConversations(true))
        dispatch(setCurrentActiveAgent(null))
        dispatch(setCurrentActiveSession(null))
        dispatch(
            getAgentCards({
                userId,
                teamId: currentActiveTeams?.team_id
            })
        )
        dispatch(masterFilterAgents())
        dispatch(setActiveSidebarContent('agents'))
    }, [dispatch, userId, currentActiveTeams?.team_id])

    return (
        <button
            onClick={handleStartNewSession}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            aria-label="Not sure which agent to choose? Ask NIA"
            className='relative inline-flex items-center overflow-hidden flex-shrink-0 border-none cursor-pointer'
            style={{
                height: '40px',
                maxWidth: expanded ? '340px' : '40px',
                minWidth: '40px',
                padding: expanded ? '4px 14px 4px 4px' : '4px',
                borderRadius: expanded ? '20px' : '22px 6px 22px 22px',
                background: expanded
                    ? 'linear-gradient(90deg, #5BC8E8 0%, #7B6EDB 50%, #C47AE8 80%, #D87CE8 100%)'
                    : 'linear-gradient(234.11deg, #DC7CEF 9.84%, #4495EB 54.23%, #66CCE5 95.34%)',
                boxShadow: expanded
                    ? '0 4px 16px rgba(92, 83, 192, 0.35)'
                    : '0px 3px 6px 0px rgba(92, 83, 192, 0.2)',
                transition: 'max-width 0.35s cubic-bezier(0.4,0,0.2,1), border-radius 0.35s ease, padding 0.25s ease, box-shadow 0.3s ease, background 0.3s ease',
            }}
        >
            {/* NIA mascot — always visible */}
            <img
                src={globalThis.location.origin + mascotFaceUrl}
                alt='NIA'
                className='relative z-10 flex-shrink-0 object-contain'
                style={{ width: '32px', height: '32px' }}
            />

            {/* Expanded label + hand icon */}
            <span
                className='relative z-10 flex items-center gap-1.5 overflow-hidden whitespace-nowrap'
                style={{
                    maxWidth: expanded ? '270px' : '0px',
                    opacity: expanded ? 1 : 0,
                    marginLeft: expanded ? '8px' : '0px',
                    transition: 'max-width 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.25s ease 0.1s, margin-left 0.25s ease',
                }}
            >
                <span className='text-white font-semibold text-sm leading-tight'>
                    Not sure which agent to choose? Ask NIA
                </span>
                <span
                    className='flex-shrink-0'
                    style={{
                        opacity: expanded ? 1 : 0,
                        transform: expanded ? 'translateY(0)' : 'translateY(4px)',
                        transition: 'opacity 0.2s ease 0.2s, transform 0.2s ease 0.2s',
                    }}
                >
                    <HandIcon />
                </span>
            </span>
        </button>
    )
}

export default NewChat
