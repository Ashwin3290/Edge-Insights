import React, { useEffect, useState, useRef } from 'react'
import PropTypes from 'prop-types'
import { Tabs, Collapse, Tooltip, Spin, Button, Drawer } from 'antd'
import { useDispatch, useSelector } from 'react-redux'
import {
  bulkDeleteNotifications,
  fetchAllActualNotifications,
  readOrDeleteNotification
} from '../../redux/features/notifications/notificationsSaga'


import { CSSTransition, TransitionGroup } from 'react-transition-group'
import { CloseOutlined, LoadingOutlined, LinkOutlined, DownloadOutlined, EyeOutlined } from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { BellOff } from 'lucide-react'
import { URL } from '../../utils/constants'
import { postService } from '../../Services'

// Fade animation durations (milliseconds)
const ANIMATION_DURATION = 350

const getPresignedUrl = async (att) => {
  try {
    if (!att.s3_key) return null
    let safeAction = att.action || 'view'
    if (safeAction !== 'download' && safeAction !== 'view') {
      safeAction = 'view'
    }
    const payload = {
      action: safeAction,
      documents: [{ key: att.s3_key }]
    }
    const response = await postService(`${URL}/generate-s3-presigned-urls`, payload)
    if (response?.data?.data) {
      return response.data.data.documents[0]?.url
    }
    return null
  } catch (error) {
    console.error('Presigned URL error:', error)
    return null
  }
}
const groupNotifsByDate = (notifs) => {
  const groups = {}
  const now = new Date()
  notifs.forEach(n => {
    const date = new Date(n.created_at)
    let key = 'Other'
    if (date.toDateString() === now.toDateString()) key = 'Today'
    else if (
      date.toDateString() ===
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1
      ).toDateString()
    )
      key = 'Yesterday'
    else if (
      date > new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)
    )
      key = 'This Week'
    else if (
      date > new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14)
    )
      key = 'Last Week'
    groups[key] = groups[key] || []
    groups[key].push(n)
  })
  return groups
}

const formatLinkLabel = (children, href) => {
  if (typeof children === 'string' && children === href) {
    try {
      const u = new URL(href)
      const isRoot = u.pathname === '/'
      const pathTruncation = u.pathname.length > 20 ? '…' : ''
      const pathToDisplay = u.pathname.slice(0, 20) + pathTruncation
      const truncatedPath = isRoot ? '' : pathToDisplay
      return u.hostname + truncatedPath
    } catch {
      return href.slice(0, 30) + (href.length > 30 ? '…' : '')
    }
  }
  return children
}

const MarkdownLink = ({ node: _node, children, href, ...props }) => {
  const label = formatLinkLabel(children, href)
  return (
    <a href={href} className="text-blue-500 hover:underline" target="_blank" rel="noopener noreferrer" title={href} {...props}>
      {label}
    </a>
  )
}

MarkdownLink.propTypes = {
  node: PropTypes.object,
  children: PropTypes.node,
  href: PropTypes.string,
}

const MarkdownStrong = ({ node: _node, ...props }) => (
  <span className="font-bold text-[#26215B]" {...props} />
)

MarkdownStrong.propTypes = {
  node: PropTypes.object,
}

const notifMarkdownComponents = {
  p: 'span',
  strong: MarkdownStrong,
  a: MarkdownLink,
}

const NotifLinkItem = ({ link, notifId, idx }) => (
  <Tooltip title={link.label || link.url} key={`link-${notifId}-${idx}`}>
    <a href={link.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
      <Button
        size="small"
        className="text-[11px] bg-white text-[#5C53C0] border border-[#5C53C0] hover:!bg-[#F3F0FF] hover:!text-[#5C53C0] hover:!border-[#5C53C0] flex items-center justify-center shadow-none w-7 h-7 rounded-md p-0"
      >
        <LinkOutlined className="text-[13px]" />
      </Button>
    </a>
  </Tooltip>
)

NotifLinkItem.propTypes = {
  link: PropTypes.object.isRequired,
  notifId: PropTypes.string,
  idx: PropTypes.number,
}

const getAttachmentIcon = (isLoading, isDownload) => {
  if (isLoading) return null;
  return isDownload ? <DownloadOutlined className="text-[12px]" /> : <EyeOutlined className="text-[12px]" />;
};

const NotifAttachmentItem = ({ att, notifId, idx, loadingAttachments, setLoadingAttachments }) => {
  const attKey = `att-${notifId}-${idx}`
  const isLoading = loadingAttachments[attKey]
  const isDownload = att.action === 'download'

  const handleClick = async (e) => {
    e.stopPropagation()
    setLoadingAttachments(prev => ({ ...prev, [attKey]: true }))
    try {
      const url = await getPresignedUrl(att)
      if (url) {
        globalThis.open(url, '_blank', 'noopener,noreferrer')
      }
    } finally {
      setLoadingAttachments(prev => ({ ...prev, [attKey]: false }))
    }
  }

  const icon = getAttachmentIcon(isLoading, isDownload);

  return (
    <Tooltip title={att.label || 'Attachment'} key={attKey}>
      <Button
        size="small"
        className="text-[11px] bg-white text-[#5C53C0] border border-[#5C53C0] hover:!bg-[#F3F0FF] hover:!text-[#5C53C0] hover:!border-[#5C53C0] flex items-center justify-center shadow-none w-6 h-6 rounded p-0"
        loading={isLoading}
        onClick={handleClick}
      >
        {icon}
      </Button>
    </Tooltip>
  )
}

NotifAttachmentItem.propTypes = {
  att: PropTypes.object.isRequired,
  notifId: PropTypes.string,
  idx: PropTypes.number,
  loadingAttachments: PropTypes.object.isRequired,
  setLoadingAttachments: PropTypes.func.isRequired,
}

const titleMarkdownComponents = { p: 'span' }

function renderNotifLinks(links, notifId) {
  return links.map((link, idx) => (
    <NotifLinkItem key={`link-${notifId}-${idx}`} link={link} notifId={notifId} idx={idx} />
  ))
}

function renderNotifAttachments(attachments, notifId, loadingAttachments, setLoadingAttachments) {
  return attachments.map((att, idx) => (
    <NotifAttachmentItem
      key={`att-${notifId}-${idx}`}
      att={att}
      notifId={notifId}
      idx={idx}
      loadingAttachments={loadingAttachments}
      setLoadingAttachments={setLoadingAttachments}
    />
  ))
}

const NotifItem = ({ notif, onDelete, onOptimisticRead, loadingAttachments, setLoadingAttachments, dispatch }) => {
  const isUnread = notif.status === 'unread'
  const buttonClass = isUnread
    ? 'bg-[#F6F6FD] border-l-4 border-[#5C53C0] '
    : 'bg-white border-l-4 border-transparent'
  const links = notif.links || notif.payload?.links || []
  const attachments = notif.attachments || notif.payload?.attachments || []
  const hasActions = links.length > 0 || attachments.length > 0

  const handleDeleteClick = (e) => {
    e.stopPropagation()
    onDelete(notif.id)
  }

  const handleClick = () => {
    if (isUnread) {
      onOptimisticRead(notif.id)
      dispatch(readOrDeleteNotification({ notificationId: notif.id, read: true, deleted: false }))
        .catch((error) => { console.error('Failed to mark as read:', error) })
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${buttonClass} px-0 w-full text-left flex flex-col gap-2 cursor-pointer hover:opacity-80 transition-all duration-200`}
        onClick={handleClick}
      >
        <div className='flex flex-col gap-1 pl-3'>
          <div className='flex justify-between items-center w-full'>
            <span className='font-semibold text-[#3C3B69] text-xs flex-1 pr-2 min-w-0 overflow-hidden break-words'>
              <ReactMarkdown components={titleMarkdownComponents} remarkPlugins={[remarkGfm]}>
                {notif.title || 'Notification'}
              </ReactMarkdown>
            </span>
            <div className='flex items-center gap-2 shrink-0'>
              <span className='text-[10px] text-[#717196] font-medium whitespace-nowrap'>
                {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <button
                type="button"
                className='cursor-pointer text-gray-400 hover:text-red-500 transition-colors p-1 mr-2 bg-transparent border-none'
                onClick={handleDeleteClick}
              >
                <CloseOutlined style={{ fontSize: '12px' }} />
              </button>
            </div>
          </div>
          <div className='text-[13px] text-[#26215B] font-light markdown-body break-words overflow-hidden'>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={notifMarkdownComponents}>
              {notif.message || notif.data?.text || 'No further details.'}
            </ReactMarkdown>
          </div>
          {hasActions && (
            <div className='flex flex-wrap gap-2 justify-end pr-2 pb-1'>
              {renderNotifLinks(links, notif.id)}
              {renderNotifAttachments(attachments, notif.id, loadingAttachments, setLoadingAttachments)}
            </div>
          )}
        </div>
      </button>
      <div className="border-b border-[#DEE4EE]"></div>
    </>
  )
}

NotifItem.propTypes = {
  notif: PropTypes.object.isRequired,
  onDelete: PropTypes.func.isRequired,
  onOptimisticRead: PropTypes.func.isRequired,
  loadingAttachments: PropTypes.object.isRequired,
  setLoadingAttachments: PropTypes.func.isRequired,
  dispatch: PropTypes.func.isRequired,
}

const ActualNotificationList = ({
  notifications,
  loading,
  onDelete,
  isRefreshing,
  onClearActiveTab,
  optimisticReads,
  onOptimisticRead,
  optimisticDeletes
}) => {
  const [activeTab, setActiveTab] = React.useState(null)
  const [loadingAttachments, setLoadingAttachments] = React.useState({})
  const dispatch = useDispatch()
  const notifsArray = Array.isArray(notifications) ? notifications : []

  // Apply optimistic reads to notifications and filter deleted ones
  const optimisticNotifications = notifsArray
    .filter(n => !optimisticDeletes.has(n.id))
    .map(notif => ({
      ...notif,
      status: optimisticReads.has(notif.id) ? 'read' : notif.status
    }))

  // Descending by time
  const sorted = optimisticNotifications
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  // Group notifications by date
  const groupByDate = groupNotifsByDate

  // Tab items: dynamically from notification types
  const typeLabels = {
    // "invite": "Invite",
    'budget-alert': 'Budget Alert',
    'agent-response': 'Agent Response',
    'user-info': 'User Info'
  }
  const uniqueTypes = Array.from(new Set(sorted.map(n => n.type)))
  const tabItems = uniqueTypes.map(type => ({
    key: type,
    label: typeLabels[type] || type,
    notifications: sorted.filter(n => n.type === type)
  }))

  // Set initial active tab
  React.useEffect(() => {
    if (tabItems.length > 0 && !activeTab) {
      const firstTab = tabItems[0]
      setActiveTab(firstTab.key)
      onClearActiveTab(firstTab.notifications.map(n => n.id))
    }
  }, [tabItems, activeTab, onClearActiveTab])

  const handleTabChange = (key) => {
    setActiveTab(key)
    const selectedTab = tabItems.find(tab => tab.key === key)
    if (selectedTab) {
      onClearActiveTab(selectedTab.notifications.map(n => n.id))
    }
  }

  if ((loading || isRefreshing) && sorted.length === 0) {
    return (
      <div className='h-full flex items-center justify-center'>
        <Spin />
      </div>
    )
  }

  if (sorted.length === 0) {
    return (
      <div className='h-full flex flex-col items-center justify-center gap-3'>
        <div className='w-16 h-16 rounded-full bg-[#F3F0FF] flex items-center justify-center mb-2'>
          <BellOff className='text-[#5C53C0] w-7 h-7' />
        </div>
        <div className='flex flex-col items-center gap-1'>
          <span className='text-[#3E3696] font-semibold text-sm'>
            No notifications yet
          </span>
          <span className='text-[#717196] text-xs font-normal'>
            We'll notify you when something arrives
          </span>
        </div>
      </div>
    )
  }

  return (
    <Tabs
      defaultActiveKey={tabItems[0]?.key}
      onChange={handleTabChange}
      className='mb-0 h-full flex flex-col [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-4 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#26215B] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#5C53C0] [&_.ant-tabs-content-holder]:!flex-1 [&_.ant-tabs-content-holder]:!mt-4 [&_.ant-tabs-content]:!h-full [&_.ant-tabs-tabpane]:!h-full [&_.ant-tabs-tab-btn]:!pb-2'
    >
      {tabItems.map(tab => (
        <Tabs.TabPane tab={tab.label} key={tab.key}>
          <div className='h-[calc(100%-20px)] overflow-y-auto overflow-x-hidden relative bg-white [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400 [&::-webkit-scrollbar-track]:bg-transparent'>
            {(loading || isRefreshing) && (
              <div className='absolute inset-0 z-10 bg-white/50 flex items-center justify-center'>
                <Spin />
              </div>
            )}
            {Object.entries(groupByDate(tab.notifications)).map(
              ([group, notifs]) => (
                <Collapse
                  key={group}
                  defaultActiveKey={[group]}
                  expandIconPosition='end'
                  className=' bg-[#F3F0FF] rounded-[12px] border-none [&_.ant-collapse-header]:!bg-[#EAE8FF] [&_.ant-collapse-header]:!text-[#3C3B69] [&_.ant-collapse-header]:!font-semibold [&_.ant-collapse-header]:!text-xs [&_.ant-collapse-header]:!px-3 [&_.ant-collapse-header]:!py-0.5 [&_.ant-collapse-header]:!border-none [&_.ant-collapse-header]:!w-full [&_.ant-collapse-header]:!flex [&_.ant-collapse-header]:!items-center [&_.ant-collapse-expand-icon]:!text-[#5C53C0] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-t-[0px] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-b-[0px] [&_.ant-collapse-item:not(.ant-collapse-item-active)_.ant-collapse-header]:!rounded-t-[0px] [&_.ant-collapse-item:not(.ant-collapse-item-active)_.ant-collapse-header]:!rounded-b-[0px]'
                >
                  <Collapse.Panel header={<span>{group}</span>} key={group}>
                    <TransitionGroup className='flex flex-col gap-1'>
                      {notifs.map(notif => (
                        <CSSTransition
                          key={notif.id}
                          timeout={ANIMATION_DURATION}
                          classNames='notification-item'
                        >
                          <NotifItem
                            notif={notif}
                            onDelete={onDelete}
                            onOptimisticRead={onOptimisticRead}
                            loadingAttachments={loadingAttachments}
                            setLoadingAttachments={setLoadingAttachments}
                            dispatch={dispatch}
                          />
                        </CSSTransition>
                      ))}
                    </TransitionGroup>
                  </Collapse.Panel>
                </Collapse>
              )
            )}
          </div>
        </Tabs.TabPane>
      ))}
    </Tabs>
  )
}

const DrawerClearButton = ({ isClearing, activeTabNotificationIds, onClearAll }) => {
  const isClearDisabled = isClearing || activeTabNotificationIds.length === 0
  const clearBtnClass = isClearDisabled ? 'text-gray-400 cursor-not-allowed' : 'text-[#3F95FF] hover:text-[#2B7CE6]'
  const clearBtnLabel = isClearing ? 'Clearing...' : 'Clear All'
  return (
    <button
      disabled={isClearDisabled}
      onClick={onClearAll}
      className={`text-xs font-medium transition-colors flex items-center gap-1 ${clearBtnClass}`}
    >
      {isClearing && <LoadingOutlined spin />}
      {clearBtnLabel}
    </button>
  )
}

DrawerClearButton.propTypes = {
  isClearing: PropTypes.bool,
  activeTabNotificationIds: PropTypes.array,
  onClearAll: PropTypes.func,
}

const ActualNotification = ({ isOpen: externalIsOpen, onClose: externalOnClose }) => {
  const dispatch = useDispatch()

  // Determine if externally controlled
  const isControlled = externalIsOpen !== undefined;

  // Track optimistically read notifications
  const [optimisticReads, setOptimisticReads] = useState(new Set())
  const [optimisticDeletes, setOptimisticDeletes] = useState(new Set())

  const { loading } = useSelector(
    state => state.notifications.allActualNotifications
  )
  const notifications = useSelector(
    state => state.notifications.allActualNotifications.data
  ) || []

  // Used to track if we are refreshing for new data, not initial mount
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isClearing, setIsClearing] = useState(false)

  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [expanded, setExpanded] = useState([])
  const [activeTabNotificationIds, setActiveTabNotificationIds] = useState([])
  const firstLoad = useRef(true)

  // Use external control if provided
  const drawerOpen = isControlled ? externalIsOpen : isDrawerOpen

  const handleCloseDrawer = () => {
    if (isControlled && externalOnClose) {
      externalOnClose()
    } else {
      setIsDrawerOpen(false)
    }
  }

  // Fetch notifications
  useEffect(() => {
    dispatch(fetchAllActualNotifications())
  }, [dispatch])

  // Watch drawer open: if opened, refresh, mark first load
  useEffect(() => {
    if (drawerOpen && firstLoad.current) {
      firstLoad.current = false
      dispatch(fetchAllActualNotifications())
    }
  }, [drawerOpen, dispatch])

  // Clear optimistic reads when data refreshes
  useEffect(() => {
    if (!loading && !isRefreshing) {
      setOptimisticReads(new Set())
      setOptimisticDeletes(new Set())
    }
  }, [notifications, loading, isRefreshing])

  // Start "refresh" animation when reload triggered for new data
  const triggerRefresh = () => {
    setIsRefreshing(true)
    const clearRefreshing = () => setTimeout(() => setIsRefreshing(false), 350)
    setTimeout(() => {
      dispatch(fetchAllActualNotifications()).finally(clearRefreshing)
    }, 100)
  }

  // Handler for optimistic read
  const handleOptimisticRead = (id) => {
    setOptimisticReads(prev => new Set([...prev, id]))
  }

  // Handler to expand/collapse a notification
  const handleExpand = id => {
    const notif = notifications.find(n => n.id === id)
    setExpanded(prev =>
      prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id]
    )
    // Mark as read if unread
    if (notif?.status === 'unread') {
      handleOptimisticRead(id)
      dispatch(
        readOrDeleteNotification({
          notificationId: id,
          read: true,
          deleted: false
        })
      )
    }
  }

  // Delete handler
  const handleDelete = id => {
    setOptimisticDeletes(prev => new Set([...prev, id]))
    dispatch(bulkDeleteNotifications({ notification_ids: [id] }))
      .unwrap()
      .catch((err) => { console.error("Failed to delete notification:", err) })
  }

  const handleClearAll = () => {
    if (activeTabNotificationIds.length === 0) return
    setIsClearing(true)
    setOptimisticDeletes(prev => new Set([...prev, ...activeTabNotificationIds]))
    dispatch(bulkDeleteNotifications({ notification_ids: activeTabNotificationIds }))
      .unwrap()
      .then(triggerRefresh)
      .catch((err) => { console.error("Failed to clear notifications:", err) })
      .finally(() => { setIsClearing(false) })
  }

  // Callback to handle active tab notification IDs
  const handleActiveTabChange = (notificationIds) => {
    setActiveTabNotificationIds(notificationIds)
  }

  return (
    <>
      <Drawer
        title={
          <div className='flex justify-between items-center w-full pt-2'>
            <span className='font-semibold text-2xl text-[#3E3696] pb-1'>
              Notifications
            </span>
            <div className='flex items-center gap-3'>
              <DrawerClearButton
                isClearing={isClearing}
                activeTabNotificationIds={activeTabNotificationIds}
                onClearAll={handleClearAll}
              />
              <button
                type="button"
                onClick={handleCloseDrawer}
                className='cursor-pointer text-[#6F6D8A] hover:text-[#3E3696] transition-colors flex items-center justify-center p-1 bg-transparent border-none'
              >
                <CloseOutlined style={{ fontSize: '16px' }} />
              </button>
            </div>
          </div>
        }
        placement='right'
        open={drawerOpen}
        closable={false}
        onClose={handleCloseDrawer}
        width={300}
        className='[&_.ant-drawer-content-wrapper]:!bg-transparent [&_.ant-drawer-content]:!bg-transparent [&_.ant-drawer-wrapper-body]:!bg-transparent [&_.ant-drawer-content]:!overflow-hidden [&_.ant-drawer-content]:!rounded-l-[16px] [&_.ant-drawer-header]:!rounded-tl-[16px] [&_.ant-drawer-header]:!border-b [&_.ant-drawer-header]:!border-[#F2F2F2] [&_.ant-drawer-body]:!rounded-bl-[16px] [&_.ant-drawer-body]:!py-6 [&_.ant-drawer-close]:!right-4 [&_.ant-drawer-close]:!top-4 [&_.ant-drawer-close]:!float-right [&_.ant-drawer-close]:!p-2'
      >
        <ActualNotificationList
          notifications={notifications}
          loading={loading || isClearing}
          onDelete={handleDelete}
          onExpand={handleExpand}
          expandedIds={expanded}
          setExpanded={setExpanded}
          onCloseModal={handleCloseDrawer}
          isRefreshing={isRefreshing}
          triggerRefresh={triggerRefresh}
          onClearActiveTab={handleActiveTabChange}
          optimisticReads={optimisticReads}
          onOptimisticRead={handleOptimisticRead}
          optimisticDeletes={optimisticDeletes}
        />
      </Drawer>
      <style>{`
                .ant-drawer-content {
                    border-radius: 16px 0 0 16px !important;
                }
                .ant-drawer-header {
                    border-radius: 16px 0 0 0 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                }
                .ant-drawer-body {
                    border-radius: 0 0 0 16px !important;
                }

                .ant-drawer .ant-drawer-body {
                padding: 0 12px !important;
                }

                .notification-item-exit {
                    max-height: 200px;
                    opacity: 1;
                }
                .notification-item-exit-active {
                    max-height: 0;
                    opacity: 0;
                    margin-top: 0;
                    margin-bottom: 0;
                    padding-top: 0;
                    padding-bottom: 0;
                    overflow: hidden;
                    transition: all 350ms ease-out;
                }
            `}</style>
    </>
  )
}

ActualNotificationList.propTypes = {
  notifications: PropTypes.array,
  loading: PropTypes.bool,
  onDelete: PropTypes.func,
  isRefreshing: PropTypes.bool,
  onClearActiveTab: PropTypes.func,
  optimisticReads: PropTypes.object,
  onOptimisticRead: PropTypes.func,
  optimisticDeletes: PropTypes.object,
};

ActualNotification.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};

export default ActualNotification