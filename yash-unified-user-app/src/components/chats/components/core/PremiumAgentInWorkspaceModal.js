import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import * as Icons from 'lucide-react'
import { Modal, Button, Tooltip } from 'antd'
import { useSelector, useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { fetchListOfWorkspaces, fetchListOfSessionByWorkspace, getWorkspaceConverstionsBySessionId, fetchActivityThread } from '../../../../redux/features/workspace/workspaceActions'
import { setCurrentActiveWorkspace, setCurrentActiveWorkspaceSession, setCurrentActiveWorkspaceAgent, setNewWorkspaceConversation, setPendingWorkspaceTab } from '../../../../redux/features/workspace/workspaceSlice'
import { setActiveSidebarContent, setCurrentActiveTabforSwitch, setCurrentActiveAgent } from '../../../../redux/features/chat/chatSlice'

const AVATAR_COLORS = [
  'bg-[#12B8ED]',
  'bg-[#C46DD8]',
  'bg-[#C7F7D3]',
  'bg-[#FFB84D]',
  'bg-[#FF6B6B]',
]

function MemberAvatar({ member, index }) {
  const initials = member.name
    ? member.name.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2)
    : 'U'
  const color = AVATAR_COLORS[index % AVATAR_COLORS.length]
  const profilePic = member.profile_pic

  return (
    <div className='w-10 h-10 rounded-full border-2 border-white -ml-2 first:ml-0 overflow-hidden flex-shrink-0'>
      {profilePic ? (
        <>
          <img
            src={`data:image/jpeg;base64,${profilePic}`}
            alt={member.name}
            className='w-full h-full object-cover'
            onError={e => {
              e.target.style.display = 'none'
              e.target.nextElementSibling.style.display = 'flex'
            }}
          />
          <div
            className={`w-full h-full rounded-full ${color} items-center justify-center text-white font-bold text-xs`}
            style={{ display: 'none' }}
          >
            {initials}
          </div>
        </>
      ) : (
        <div className={`w-full h-full rounded-full ${color} flex items-center justify-center text-white font-bold text-xs`}>
          {initials}
        </div>
      )}
    </div>
  )
}

MemberAvatar.propTypes = {
  member: PropTypes.object.isRequired,
  index: PropTypes.number.isRequired,
}

function WorkspaceCard({ ws, isSelected, onSelect }) {
  const memberCount = ws.members?.length || 0

  return (
    <button
      type='button'
      onClick={() => onSelect(ws)}
      className='bg-white py-2.5 px-3 w-full flex flex-col gap-2 text-left transition-all cursor-pointer overflow-hidden'
      style={{
        borderRadius: 16,
        ...(isSelected
          ? {
            background: 'linear-gradient(white, white) padding-box, linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%) border-box',
            border: '3px solid transparent',
          }
          : {
            border: '1px solid #DEE4EE',
          }
        ),
      }}
    >
      {/* Member Avatars Section */}
      <div className='flex items-center justify-between gap-3'>
        <div className='flex items-center'>
          {ws.members?.slice(0, 5).map((member, index) => (
            <MemberAvatar key={member.user_id} member={member} index={index} />
          ))}
          {memberCount > 5 && (
            <span className='w-10 h-10 rounded-full bg-[#E8E6F7] flex items-center justify-center text-[#5C53C0] font-semibold text-[10px] border-2 border-white -ml-2 flex-shrink-0'>
              +{memberCount - 5}
            </span>
          )}
        </div>
        <span className='text-[14px] text-[#717196] font-normal whitespace-nowrap'>
          ({memberCount}) Users
        </span>
      </div>

      {/* Workspace Name */}
      <Tooltip title={ws.name}>
        <div className='font-semibold text-[#414167] text-[20px] leading-tight truncate w-full mt-1'>
          {ws.name}
        </div>
      </Tooltip>

      {/* Workspace Details Section */}
      <div className='flex flex-col gap-0.5'>
        <div className='text-xs text-[#717196] font-normal w-full overflow-hidden text-ellipsis whitespace-nowrap'>
          {new Date(ws.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          {ws.expires_at && ` to ${new Date(ws.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
        </div>
        <div className='text-xs text-[#717196] font-normal w-full overflow-hidden text-ellipsis whitespace-nowrap'>
          Owner: {ws.owner_email}
        </div>
      </div>

      {/* Status badge at bottom */}
      {ws.is_expired ? (
        <span className='self-start px-2 py-[0.5] text-[10px] font-semibold bg-[#FFEDD9] text-[#DA6D00] rounded-full whitespace-nowrap'>
          Expired
        </span>
      ) : (
        <span className='self-start px-2 py-[0.5] text-[10px] font-semibold bg-[#CFFFE2] text-[#0C774A] rounded-full whitespace-nowrap'>
          Active
        </span>
      )}
    </button>
  )
}

WorkspaceCard.propTypes = {
  ws: PropTypes.object.isRequired,
  isSelected: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
}

function PremiumAgentModal({ agent, onClose, onContinue }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { currentActiveTeams } = useSelector(state => state.chat)
  const allListOfWorkspace = useSelector(state => state.workspace.allListOfWorkspace?.data) || []
  const loading = useSelector(state => state.workspace.allListOfWorkspace?.loading)
  const [selectedWorkspace, setSelectedWorkspace] = useState(null)
  const [continuing, setContinuing] = useState(false)

  useEffect(() => {
    if (agent && currentActiveTeams?.team_id) {
      dispatch(fetchListOfWorkspaces({
        teamId: currentActiveTeams.team_id,
        userId: localStorage.getItem('user_id'),
        agentId: agent.agent_id,
      }))
    }
  }, [agent, currentActiveTeams?.team_id, dispatch])

  useEffect(() => {
    if (!agent) setSelectedWorkspace(null)
  }, [agent])

  if (!agent) return null

  const handleContinue = async () => {
    if (!selectedWorkspace) return
    setContinuing(true)
    try {
      dispatch(setCurrentActiveWorkspaceAgent(agent))
      dispatch(setCurrentActiveWorkspace(selectedWorkspace))
      dispatch(setCurrentActiveTabforSwitch('workspace'))
      dispatch(setActiveSidebarContent('workspace'))
      localStorage.setItem('secondarySidebarOpen', 'true')

      const result = await dispatch(fetchListOfSessionByWorkspace({
        workspaceId: selectedWorkspace.id,
        teamId: selectedWorkspace.team_id,
      })).unwrap()

      const sessions = result?.data?.items
      if (sessions?.length > 0) {
        const sortedSessions = [...sessions].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
        const firstSession = sortedSessions[0]
        const optimisticSession = {
          ...firstSession,
          session_id: firstSession.id,
          workspace: { workspace_id: selectedWorkspace.id, name: selectedWorkspace.name },
        }
        dispatch(setCurrentActiveWorkspaceSession(optimisticSession))
        if (firstSession.agent) dispatch(setCurrentActiveWorkspaceAgent({ ...firstSession.agent, microWebsiteUrl: firstSession.agent?.microWebsiteUrl || agent?.microWebsiteUrl }))

        try {
          const sessionResult = await dispatch(getWorkspaceConverstionsBySessionId(firstSession.id)).unwrap()
          const sessionData = {
            ...sessionResult?.data?.data,
            agent_enabled_in_workspace: firstSession.agent_enabled_in_workspace,
            session_id: firstSession.id,
            workspace: { workspace_id: selectedWorkspace.id, name: selectedWorkspace.name },
          }
          dispatch(setCurrentActiveWorkspaceSession(sessionData))
          if (sessionData?.agent) {
            dispatch(setCurrentActiveAgent(sessionData.agent))
            dispatch(fetchActivityThread({ workspaceId: selectedWorkspace.id }))
          }
        } catch (e) {
          console.error('Error fetching session conversations:', e)
        }
      } else {
        dispatch(setNewWorkspaceConversation(true))
        dispatch(setCurrentActiveAgent(agent))
        dispatch(fetchActivityThread({ workspaceId: selectedWorkspace.id }))
      }

      const premiumTabKey = `premium-agent-${agent.agent_id}`
      dispatch(setPendingWorkspaceTab(premiumTabKey))
      navigate('/workspace', { state: { defaultTab: premiumTabKey } })
      onContinue?.(selectedWorkspace, agent)
      onClose()
    } finally {
      setContinuing(false)
    }
  }

  return (
    <Modal
      open={!!agent}
      onCancel={onClose}
      footer={null}
      centered
      width={620}
    >
      <div className='flex flex-col gap-3 py-2'>
        {/* Title */}
        <div>
          <div className='text-xl font-semibold text-[#10101D]'>
            Choose a Workspace
          </div>
          <div className='text-xs mt-2 font-medium text-[#717196]'>
            &apos;{agent.agent_name}&apos; is available in multiple workspaces. Select one to continue
          </div>
        </div>

        {/* Workspace cards grid */}
        <div className='grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 min-h-[150px] max-h-72 overflow-y-auto pr-1'>
          {loading && Array.from({ length: 2 }, (_, i) => `skeleton-${i}`).map((skeletonKey) => (
            <div
              key={skeletonKey}
              className='bg-white rounded-xl p-3 flex flex-col gap-2 border-2 border-[#EAE8FF] animate-pulse'
            >
              <div className='flex items-center justify-between'>
                <div className='flex'>
                  {['a', 'b', 'c'].map(j => <div key={j} className='w-8 h-8 rounded-full border-2 border-white bg-gray-200 -ml-2 first:ml-0' />)}
                </div>
                <div className='h-3 w-14 bg-gray-200 rounded' />
              </div>
              <div className='h-4 bg-gray-200 rounded w-3/4' />
              <div className='h-3 bg-gray-100 rounded w-full' />
              <div className='h-3 bg-gray-100 rounded w-2/3' />
              <div className='h-4 bg-gray-200 rounded w-12' />
            </div>
          ))}

          {!loading && allListOfWorkspace.length === 0 && (
            <div className='col-span-full py-8 text-center text-gray-400 text-sm'>No workspaces found</div>
          )}

          {!loading && allListOfWorkspace.map(ws => (
            <WorkspaceCard
              key={ws.id}
              ws={ws}
              isSelected={selectedWorkspace?.id === ws.id}
              onSelect={setSelectedWorkspace}
            />
          ))}
        </div>

        {/* Footer buttons */}
        <div className='flex items-center justify-end gap-3 mt-2'>
          <Button
            onClick={onClose}
            icon={<Icons.X size={16} color='#585880' />}
            className='min-w-[100px] h-[32px] border-[2px] border-[#5C53C0] text-[#5C53C0] rounded-2xl transition-all duration-200 font-medium text-sm hover:bg-[#3E3696]/5'
          >
            Cancel
          </Button>
          <Button
            onClick={handleContinue}
            loading={continuing}
            icon={continuing ? null : <Icons.Check size={16} />}
            disabled={!selectedWorkspace || continuing}
            className='min-w-[100px] h-[32px] rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#5C53C0] !border-[#5C53C0] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed'
          >
            {continuing ? 'Opening...' : 'Continue'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

PremiumAgentModal.propTypes = {
  agent: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onContinue: PropTypes.func,
}

export default PremiumAgentModal
