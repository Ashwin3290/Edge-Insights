import React, { useState, useEffect } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Tabs, Tooltip } from 'antd'
import 'antd/dist/reset.css'
import CreateWorkSpace from '../management/CreateWorkSpace'
import { setCurrentActiveWorkspace } from '../../../redux/features/workspace/workspaceSlice'
import { fetchListOfSessionByWorkspace } from '../../../redux/features/workspace/workspaceActions'

const WorkspaceLandingComponent = () => {
  const dispatch = useDispatch()
  const [tab, setTab] = useState('created')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const { currentActiveTeams } = useSelector(state => state.chat)
  const allListOfWorkspace = useSelector(state => state.workspace.allListOfWorkspace?.data) || []
  const loading = useSelector(state => state.workspace.allListOfWorkspace?.loading)
  const { currentActiveWorkspace } = useSelector(state => state.workspace)

  useEffect(() => {
    if (currentActiveWorkspace?.id) {
      dispatch(
        fetchListOfSessionByWorkspace({
          workspaceId: currentActiveWorkspace.id,
          teamId: currentActiveWorkspace.team_id
        })
      )
    }
  }, [currentActiveWorkspace, dispatch])

  const sortWorkspaces = (workspaces) => {
    return [...workspaces].sort((a, b) => {
      // 1. Sort by Expiry: Active (false) comes before Expired (true)
      const aExpired = !!a.is_expired
      const bExpired = !!b.is_expired

      if (aExpired !== bExpired) {
        return aExpired ? 1 : -1
      }

      // 2. Sort by Created Date: Newest first
      // Handle missing or invalid dates safely
      const getTime = (dateStr) => {
        if (!dateStr) return 0
        const date = new Date(dateStr)
        return Number.isNaN(date.getTime()) ? 0 : date.getTime()
      }

      return getTime(b.created_at) - getTime(a.created_at)
    })
  }

  const userId = localStorage.getItem('user_id')
  const createdByYou = sortWorkspaces(allListOfWorkspace.filter(ws => ws.owner === userId))
  const sharedWithYou = sortWorkspaces(allListOfWorkspace.filter(
    ws =>
      ws.owner !== userId &&
      ws.members?.some(member => member.user_id === userId)
  ))

  const handleWorkspaceSelect = workspace => {
    if (currentActiveWorkspace?.id === workspace.id) {
      dispatch(setCurrentActiveWorkspace(null))
    } else {
      dispatch(setCurrentActiveWorkspace(workspace))
    }
  }

  // Workspace Card Component - Renders individual workspace card with members, name, dates, and owner info
  const renderWorkspaceCard = (ws) => (
    <button
      key={ws.id}
      type="button"
      onClick={() => handleWorkspaceSelect(ws)}
      className='bg-white py-2.5 px-3 w-full flex flex-col gap-2 transition cursor-pointer text-left overflow-hidden'
      style={{
        borderRadius: 16,
        ...(currentActiveWorkspace?.id === ws.id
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
      {/* Member Avatars Section - Shows first 5 members with overlapping circles */}
      <div className='flex items-center justify-between gap-3'>
        <div className='flex items-center'>
          {ws.members?.slice(0, 5).map((member, index) => {
            const initials = member.name
              ? member.name
                .split(' ')
                .map(n => n.charAt(0))
                .join('')
                .toUpperCase()
                .slice(0, 2)
              : 'U'
            const colors = [
              'bg-[#12B8ED]',
              'bg-[#C46DD8]',
              'bg-[#C7F7D3]',
              'bg-[#FFB84D]',
              'bg-[#FF6B6B]'
            ]
            const color = colors[index % colors.length]
            const profilePic = member.profile_pic

            return (
              <div
                key={member.user_id}
                className='w-10 h-10 rounded-full border-2 border-white -ml-2 first:ml-0 overflow-hidden flex-shrink-0'
              >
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
                      className={`w-full h-full rounded-full ${color} items-center justify-center text-white font-bold text-sm`}
                      style={{ display: 'none' }}
                    >
                      {initials}
                    </div>
                  </>
                ) : (
                  <div
                    className={`w-full h-full rounded-full ${color} flex items-center justify-center text-white font-bold text-sm`}
                  >
                    {initials}
                  </div>
                )}
              </div>
            )
          })}
          {ws.members && ws.members.length > 5 && (
            <span className='w-10 h-10 rounded-full bg-[#E8E6F7] flex items-center justify-center text-[#5C53C0] font-semibold text-[10px] border-2 border-white -ml-2 flex-shrink-0'>
              +{ws.members.length - 5}
            </span>
          )}
        </div>
        <span className='text-[14px] text-[#717196] font-normal whitespace-nowrap'>
          ({ws.members?.length || 0}) Users
        </span>
      </div>

      {/* Workspace Name */}
      <Tooltip title={ws.name}>
        <div className='font-semibold text-[#414167] text-[16px] leading-tight truncate w-full '>
          {ws.name}
        </div>
      </Tooltip>

      {/* Workspace Details Section - Date range and owner information */}
      <div className='flex flex-col gap-0.5'>
        <div className='text-xs text-[#717196] font-normal w-full overflow-hidden text-ellipsis whitespace-nowrap'>
          {new Date(ws.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          })}
          {ws.expires_at && ` to ${new Date(ws.expires_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          })}`}
        </div>
        <div className='text-xs text-[#717196] font-normal w-full overflow-hidden text-ellipsis whitespace-nowrap'>
          Owner: {ws.owner_email}
        </div>
      </div>

      {/* Status badge at bottom */}
      {ws.is_expired ? (
        <span className='self-start px-2 py-[0.5] text-[10px] font-semibold bg-[#FFE8EA] text-[#C52D30] rounded-full whitespace-nowrap'>
          Expired
        </span>
      ) : (
        <span className='self-start px-2 py-[0.5] text-[10px] font-semibold bg-[#CFFFE2] text-[#0C774A] rounded-full whitespace-nowrap'>
          Active
        </span>
      )}
    </button>
  )

  const renderSkeletonCard = (key) => (
    <div
      key={key}
      className='bg-white rounded-xl shadow-sm p-2 w-full flex flex-col gap-1 border border-[#EAE8FF] animate-pulse'
      style={{ borderWidth: 2 }}
    >
      {/* Member Avatars Skeleton */}
      <div className='flex items-center gap-0'>
        {[1, 2, 3].map((i) => (
          <div key={i} className='w-8 h-8 rounded-full border-2 border-white bg-gray-200'></div>
        ))}
      </div>

      {/* Title and Badge Skeleton */}
      <div className='flex items-center justify-between gap-2 mt-1'>
        <div className='h-5 bg-gray-200 rounded w-32'></div>
        <div className='h-4 bg-gray-200 rounded w-12'></div>
      </div>

      {/* Details Skeleton */}
      <div className='mt-2 space-y-1.5'>
        <div className='h-3 bg-gray-100 rounded w-full'></div>
        <div className='h-3 bg-gray-100 rounded w-3/4'></div>
      </div>
    </div>
  )

  return (
    <>
      <div className='relative flex flex-col flex-1 min-h-0 bg-[#F6F6FD]'>
        {/* Gradient Line at Top - full width */}
        <div className='absolute left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10'></div>

        <div className='w-full bg-white px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-4 flex-shrink-0 shadow-[0_4px_8px_rgba(0,0,0,0.06)]'>
          <div className="text-left sm:text-left">
            <div className='text-lg sm:text-xl font-medium text-[#10101D]'>

              Workspace
            </div>
            <div className='text-xs mt-2 font-medium text-[#717196]'>
              Set up your workspace, bring in sources, and work together with your team.
            </div>
          </div>
          <div className="flex-shrink-0">
            {currentActiveTeams?.can_create_workspace && (
              <button
                className='bg-[#5C53C0] text-white px-3 py-2 rounded-xl flex items-center gap-2 font-medium text-sm whitespace-nowrap'
                onClick={() => setIsCreateModalOpen(true)}
              >
                <svg
                  className='w-4 h-4 transition-all duration-300 flex-shrink-0 relative z-10'
                  viewBox='0 0 30 22'
                  fill='none'
                  xmlns='http://www.w3.org/2000/svg'
                >
                  <path
                    d='M0 20V16C0 15.2444 0.261111 14.6111 0.783333 14.1C1.30556 13.5889 1.93333 13.3333 2.66667 13.3333H7.03333C7.47778 13.3333 7.9 13.4444 8.3 13.6667C8.7 13.8889 9.02222 14.1889 9.26667 14.5667C9.91111 15.4333 10.7056 16.1111 11.65 16.6C12.5944 17.0889 13.6 17.3333 14.6667 17.3333C15.7556 17.3333 16.7722 17.0889 17.7167 16.6C18.6611 16.1111 19.4444 15.4333 20.0667 14.5667C20.3556 14.1889 20.6944 13.8889 21.0833 13.6667C21.4722 13.4444 21.8778 13.3333 22.3 13.3333H26.6667C27.4222 13.3333 28.0556 13.5889 28.5667 14.1C29.0778 14.6111 29.3333 15.2444 29.3333 16V20C29.3333 20.3778 29.2056 20.6944 28.95 20.95C28.6944 21.2056 28.3778 21.3333 28 21.3333H21.3333C20.9556 21.3333 20.6389 21.2056 20.3833 20.95C20.1278 20.6944 20 20.3778 20 20V18.3C19.2222 18.8556 18.3833 19.2778 17.4833 19.5667C16.5833 19.8556 15.6444 20 14.6667 20C13.7111 20 12.7778 19.85 11.8667 19.55C10.9556 19.25 10.1111 18.8222 9.33333 18.2667V20C9.33333 20.3778 9.20556 20.6944 8.95 20.95C8.69444 21.2056 8.37778 21.3333 8 21.3333H1.33333C0.955556 21.3333 0.638889 21.2056 0.383333 20.95C0.127778 20.6944 0 20.3778 0 20ZM14.6667 16C13.8222 16 13.0222 15.8056 12.2667 15.4167C11.5111 15.0278 10.8778 14.4889 10.3667 13.8C9.98889 13.2444 9.51667 12.8056 8.95 12.4833C8.38333 12.1611 7.76667 12 7.1 12C7.58889 11.1778 8.62222 10.5278 10.2 10.05C11.7778 9.57222 13.2667 9.33333 14.6667 9.33333C16.0667 9.33333 17.5556 9.57222 19.1333 10.05C20.7111 10.5278 21.7444 11.1778 22.2333 12C21.5889 12 20.9778 12.1611 20.4 12.4833C19.8222 12.8056 19.3444 13.2444 18.9667 13.8C18.4778 14.5111 17.8556 15.0556 17.1 15.4333C16.3444 15.8111 15.5333 16 14.6667 16ZM4 12C2.88889 12 1.94444 11.6111 1.16667 10.8333C0.388889 10.0556 0 9.11111 0 8C0 6.86667 0.388889 5.91667 1.16667 5.15C1.94444 4.38333 2.88889 4 4 4C5.13333 4 6.08333 4.38333 6.85 5.15C7.61667 5.91667 8 6.86667 8 8C8 9.11111 7.61667 10.0556 6.85 10.8333C6.08333 11.6111 5.13333 12 4 12ZM25.3333 12C24.2222 12 23.2778 11.6111 22.5 10.8333C21.7222 10.0556 21.3333 9.11111 21.3333 8C21.3333 6.86667 21.7222 5.91667 22.5 5.15C23.2778 4.38333 24.2222 4 25.3333 4C26.4667 4 27.4167 4.38333 28.1833 5.15C28.95 5.91667 29.3333 6.86667 29.3333 8C29.3333 9.11111 28.95 10.0556 28.1833 10.8333C27.4167 11.6111 26.4667 12 25.3333 12ZM14.6667 8C13.5556 8 12.6111 7.61111 11.8333 6.83333C11.0556 6.05556 10.6667 5.11111 10.6667 4C10.6667 2.86667 11.0556 1.91667 11.8333 1.15C12.6111 0.383333 13.5556 0 14.6667 0C15.8 0 16.75 0.383333 17.5167 1.15C18.2833 1.91667 18.6667 2.86667 18.6667 4C18.6667 5.11111 18.2833 6.05556 17.5167 6.83333C16.75 7.61111 15.8 8 14.6667 8Z'
                    fill='#FFFFFF'
                  />
                </svg>
                Create Workspace
              </button>
            )}
          </div>
        </div>

        <div className='flex flex-row flex-1 min-h-0'>
          <div className='flex-1 flex flex-col bg-[#f6f6fb] min-h-0'>
            <div className='flex-1 flex flex-col px-8  overflow-hidden'>
              {/* Tabs */}
              <div className='flex-1 flex flex-col overflow-hidden'>
                <Tabs
                  activeKey={tab}
                  onChange={setTab}
                  className='flex-1 flex flex-col overflow-hidden [&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-nav::before]:!hidden [&_.ant-tabs-nav-list]:!border-b [&_.ant-tabs-nav-list]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-4 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[14px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#3C3394] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#2E2E49] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-tab-btn]:!pb-2 [&_.ant-tabs-tab-btn]:!px-3 [&_.ant-tabs-content-holder]:!flex-1 [&_.ant-tabs-content-holder]:!overflow-hidden [&_.ant-tabs-content]:!h-full [&_.ant-tabs-tabpane]:!h-full'
                  items={[
                    {
                      key: 'created',
                      label: 'Created by You',
                      children: (
                        <div className='h-full overflow-y-auto pr-2 scrollbar-thin-light'>
                          <div className='grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 mt-2 pb-4'>
                            {loading && Array.from({ length: 6 }).map((_, index) => renderSkeletonCard(index))}
                            {!loading && createdByYou.length === 0 && (
                              <div className='col-span-full h-full flex items-center justify-center py-32'>
                                <span className='text-gray-400'>No workspaces found</span>
                              </div>
                            )}
                            {!loading && createdByYou.length > 0 && createdByYou.map(ws => renderWorkspaceCard(ws))}
                          </div>
                        </div>
                      )
                    },
                    {
                      key: 'shared',
                      label: 'Shared with You',
                      children: (
                        <div className='h-full overflow-y-auto pr-2 scrollbar-thin-light'>
                          <div className='grid grid-cols-2 xl:grid-cols-3 gap-4 mt-2 pb-4'>
                            {loading && Array.from({ length: 6 }).map((_, index) => renderSkeletonCard(index))}
                            {!loading && sharedWithYou.length === 0 && (
                              <div className='col-span-full h-full flex items-center justify-center py-32'>
                                <span className='text-gray-400'>No workspaces found</span>
                              </div>
                            )}
                            {!loading && sharedWithYou.length > 0 && sharedWithYou.map(ws => renderWorkspaceCard(ws))}
                          </div>
                        </div>
                      )
                    }
                  ]}
                />

              </div>
            </div>
          </div>
        </div>
        {/* Footer */}
        <div className='mt-2'>
          <div className='w-full text-center text-[10px] bg-[#E7E7F4] p-1 text-[#717196]'>
            Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights Reserved.
          </div>
        </div>
      </div>

      {/* Create Workspace Modal */}
      <CreateWorkSpace
        isModalOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </>
  )
}

export default WorkspaceLandingComponent