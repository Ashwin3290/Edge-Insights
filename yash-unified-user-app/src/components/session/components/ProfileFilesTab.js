import React, { useEffect, useState, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Table, Input, Tabs, Tooltip, message, Spin } from 'antd'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { SearchOutlined } from '@ant-design/icons'
import { getAllAttachmentsByAgent, getAttachmentsByAgent, getUserArchivedAttachments, restoreS3Attachments } from '../../../redux/features/chat/chatActions'
import CustomPagination from '../../workspace/ui/CustomPagination'
import { postService } from '../../../Services'
import { URL } from '../../../utils/constants'

const ViewIcon = () => (
    <svg width="15" height="15" viewBox="0 0 22 15" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10.725 12C11.975 12 13.0375 11.5625 13.9125 10.6875C14.7875 9.8125 15.225 8.75 15.225 7.5C15.225 6.25 14.7875 5.1875 13.9125 4.3125C13.0375 3.4375 11.975 3 10.725 3C9.475 3 8.4125 3.4375 7.5375 4.3125C6.6625 5.1875 6.225 6.25 6.225 7.5C6.225 8.75 6.6625 9.8125 7.5375 10.6875C8.4125 11.5625 9.475 12 10.725 12ZM10.725 10.2C9.975 10.2 9.3375 9.9375 8.8125 9.4125C8.2875 8.8875 8.025 8.25 8.025 7.5C8.025 6.75 8.2875 6.1125 8.8125 5.5875C9.3375 5.0625 9.975 4.8 10.725 4.8C11.475 4.8 12.1125 5.0625 12.6375 5.5875C13.1625 6.1125 13.425 6.75 13.425 7.5C13.425 8.25 13.1625 8.8875 12.6375 9.4125C12.1125 9.9375 11.475 10.2 10.725 10.2ZM10.725 15C8.49167 15 6.45417 14.4 4.6125 13.2C2.77083 12 1.31667 10.4167 0.25 8.45C0.166667 8.3 0.104167 8.14583 0.0625 7.9875C0.0208333 7.82917 0 7.66667 0 7.5C0 7.33333 0.0208333 7.17083 0.0625 7.0125C0.104167 6.85417 0.166667 6.7 0.25 6.55C1.31667 4.58333 2.77083 3 4.6125 1.8C6.45417 0.6 8.49167 0 10.725 0C12.9583 0 14.9958 0.6 16.8375 1.8C18.6792 3 20.1333 4.58333 21.2 6.55C21.2833 6.7 21.3458 6.85417 21.3875 7.0125C21.4292 7.17083 21.45 7.33333 21.45 7.5C21.45 7.66667 21.4292 7.82917 21.3875 7.9875C21.3458 8.14583 21.2833 8.3 21.2 8.45C20.1333 10.4167 18.6792 12 16.8375 13.2C14.9958 14.4 12.9583 15 10.725 15ZM10.725 13C12.6083 13 14.3375 12.5042 15.9125 11.5125C17.4875 10.5208 18.6917 9.18333 19.525 7.5C18.6917 5.81667 17.4875 4.47917 15.9125 3.4875C14.3375 2.49583 12.6083 2 10.725 2C8.84167 2 7.1125 2.49583 5.5375 3.4875C3.9625 4.47917 2.75833 5.81667 1.925 7.5C2.75833 9.18333 3.9625 10.5208 5.5375 11.5125C7.1125 12.5042 8.84167 13 10.725 13Z" fill="currentColor"/>
    </svg>
)
const ViewInChatIcon = () => (
    <svg width="15" height="15" viewBox="0 0 20 19" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 16L1.7 18.3C1.38333 18.6167 1.02083 18.6875 0.6125 18.5125C0.204167 18.3375 0 18.025 0 17.575V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H18C18.55 0 19.0208 0.195833 19.4125 0.5875C19.8042 0.979167 20 1.45 20 2V14C20 14.55 19.8042 15.0208 19.4125 15.4125C19.0208 15.8042 18.55 16 18 16H4ZM3.15 14H18V2H2V15.125L3.15 14ZM5 12H11C11.2833 12 11.5208 11.9042 11.7125 11.7125C11.9042 11.5208 12 11.2833 12 11C12 10.7167 11.9042 10.4792 11.7125 10.2875C11.5208 10.0958 11.2833 10 11 10H5C4.71667 10 4.47917 10.0958 4.2875 10.2875C4.09583 10.4792 4 10.7167 4 11C4 11.2833 4.09583 11.5208 4.2875 11.7125C4.47917 11.9042 4.71667 12 5 12ZM5 9H15C15.2833 9 15.5208 8.90417 15.7125 8.7125C15.9042 8.52083 16 8.28333 16 8C16 7.71667 15.9042 7.47917 15.7125 7.2875C15.5208 7.09583 15.2833 7 15 7H5C4.71667 7 4.47917 7.09583 4.2875 7.2875C4.09583 7.47917 4 7.71667 4 8C4 8.28333 4.09583 8.52083 4.2875 8.7125C4.47917 8.90417 4.71667 9 5 9ZM5 6H15C15.2833 6 15.5208 5.90417 15.7125 5.7125C15.9042 5.52083 16 5.28333 16 5C16 4.71667 15.9042 4.47917 15.7125 4.2875C15.5208 4.09583 15.2833 4 15 4H5C4.71667 4 4.47917 4.09583 4.2875 4.2875C4.09583 4.47917 4 4.71667 4 5C4 5.28333 4.09583 5.52083 4.2875 5.7125C4.47917 5.90417 4.71667 6 5 6Z" fill="currentColor"/>
    </svg>
)
const DownloadIcon = () => (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M8 11.575C7.86667 11.575 7.74167 11.5542 7.625 11.5125C7.50833 11.4708 7.4 11.4 7.3 11.3L3.7 7.7C3.5 7.5 3.40417 7.26667 3.4125 7C3.42083 6.73333 3.51667 6.5 3.7 6.3C3.9 6.1 4.1375 5.99583 4.4125 5.9875C4.6875 5.97917 4.925 6.075 5.125 6.275L7 8.15V1C7 0.716667 7.09583 0.479167 7.2875 0.2875C7.47917 0.0958333 7.71667 0 8 0C8.28333 0 8.52083 0.0958333 8.7125 0.2875C8.90417 0.479167 9 0.716667 9 1V8.15L10.875 6.275C11.075 6.075 11.3125 5.97917 11.5875 5.9875C11.8625 5.99583 12.1 6.1 12.3 6.3C12.4833 6.5 12.5792 6.73333 12.5875 7C12.5958 7.26667 12.5 7.5 12.3 7.7L8.7 11.3C8.6 11.4 8.49167 11.4708 8.375 11.5125C8.25833 11.5542 8.13333 11.575 8 11.575ZM2 16C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V12C0 11.7167 0.0958333 11.4792 0.2875 11.2875C0.479167 11.0958 0.716667 11 1 11C1.28333 11 1.52083 11.0958 1.7125 11.2875C1.90417 11.4792 2 11.7167 2 12V14H14V12C14 11.7167 14.0958 11.4792 14.2875 11.2875C14.4792 11.0958 14.7167 11 15 11C15.2833 11 15.5208 11.0958 15.7125 11.2875C15.9042 11.4792 16 11.7167 16 12V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2Z" fill="currentColor"/>
    </svg>
)
const DeleteIcon = () => (
    <svg width="15" height="15" viewBox="0 0 16 18" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3 18C2.45 18 1.97917 17.8042 1.5875 17.4125C1.19583 17.0208 1 16.55 1 16V3C0.716667 3 0.479167 2.90417 0.2875 2.7125C0.0958333 2.52083 0 2.28333 0 2C0 1.71667 0.0958333 1.47917 0.2875 1.2875C0.479167 1.09583 0.716667 1 1 1H5C5 0.716667 5.09583 0.479167 5.2875 0.2875C5.47917 0.0958333 5.71667 0 6 0H10C10.2833 0 10.5208 0.0958333 10.7125 0.2875C10.9042 0.479167 11 0.716667 11 1H15C15.2833 1 15.5208 1.09583 15.7125 1.2875C15.9042 1.47917 16 1.71667 16 2C16 2.28333 15.9042 2.52083 15.7125 2.7125C15.5208 2.90417 15.2833 3 15 3V16C15 16.55 14.8042 17.0208 14.4125 17.4125C14.0208 17.8042 13.55 18 13 18H3ZM13 3H3V16H13V3ZM8 10.9L9.9 12.8C10.0833 12.9833 10.3167 13.075 10.6 13.075C10.8833 13.075 11.1167 12.9833 11.3 12.8C11.4833 12.6167 11.575 12.3833 11.575 12.1C11.575 11.8167 11.4833 11.5833 11.3 11.4L9.4 9.5L11.3 7.6C11.4833 7.41667 11.575 7.18333 11.575 6.9C11.575 6.61667 11.4833 6.38333 11.3 6.2C11.1167 6.01667 10.8833 5.925 10.6 5.925C10.3167 5.925 10.0833 6.01667 9.9 6.2L8 8.1L6.1 6.2C5.91667 6.01667 5.68333 5.925 5.4 5.925C5.11667 5.925 4.88333 6.01667 4.7 6.2C4.51667 6.38333 4.425 6.61667 4.425 6.9C4.425 7.18333 4.51667 7.41667 4.7 7.6L6.6 9.5L4.7 11.4C4.51667 11.5833 4.425 11.8167 4.425 12.1C4.425 12.3833 4.51667 12.6167 4.7 12.8C4.88333 12.9833 5.11667 13.075 5.4 13.075C5.68333 13.075 5.91667 12.9833 6.1 12.8L8 10.9Z" fill="currentColor"/>
    </svg>
)
const RestoreIcon = () => (
    <svg width="15" height="15" viewBox="0 0 12 15" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4.275 6.5625C4.4875 6.3375 4.74375 6.15625 5.04375 6.01875C5.34375 5.88125 5.6625 5.8125 6 5.8125C6.675 5.8125 7.25 6.05 7.725 6.525C8.2 7 8.4375 7.575 8.4375 8.25C8.4375 8.925 8.2 9.5 7.725 9.975C7.25 10.45 6.675 10.6875 6 10.6875C5.55 10.6875 5.14063 10.575 4.77188 10.35C4.40313 10.125 4.1125 9.83125 3.9 9.46875C3.825 9.33125 3.71563 9.24063 3.57188 9.19688C3.42813 9.15313 3.2875 9.1625 3.15 9.225C3 9.2875 2.89688 9.39688 2.84063 9.55313C2.78438 9.70938 2.8 9.85625 2.8875 9.99375C3.1875 10.5438 3.6125 10.9844 4.1625 11.3156C4.7125 11.6469 5.325 11.8125 6 11.8125C6.975 11.8125 7.8125 11.4625 8.5125 10.7625C9.2125 10.0625 9.5625 9.225 9.5625 8.25C9.5625 7.275 9.2125 6.4375 8.5125 5.7375C7.8125 5.0375 6.975 4.6875 6 4.6875C5.525 4.6875 5.08125 4.775 4.66875 4.95C4.25625 5.125 3.8875 5.3625 3.5625 5.6625V5.0625C3.5625 4.9 3.50938 4.76563 3.40313 4.65938C3.29688 4.55313 3.1625 4.5 3 4.5C2.8375 4.5 2.70313 4.55313 2.59688 4.65938C2.49063 4.76563 2.4375 4.9 2.4375 5.0625V7.125C2.4375 7.2875 2.49063 7.42188 2.59688 7.52813C2.70313 7.63438 2.8375 7.6875 3 7.6875H5.0625C5.225 7.6875 5.35938 7.63438 5.46563 7.52813C5.57188 7.42188 5.625 7.2875 5.625 7.125C5.625 6.9625 5.57188 6.82813 5.46563 6.72188C5.35938 6.61563 5.225 6.5625 5.0625 6.5625H4.275ZM1.5 15C1.0875 15 0.734375 14.8531 0.440625 14.5594C0.146875 14.2656 0 13.9125 0 13.5V1.5C0 1.0875 0.146875 0.734375 0.440625 0.440625C0.734375 0.146875 1.0875 0 1.5 0H6.88125C7.08125 0 7.27188 0.0375 7.45313 0.1125C7.63438 0.1875 7.79375 0.29375 7.93125 0.43125L11.5688 4.06875C11.7063 4.20625 11.8125 4.36563 11.8875 4.54688C11.9625 4.72813 12 4.91875 12 5.11875V13.5C12 13.9125 11.8531 14.2656 11.5594 14.5594C11.2656 14.8531 10.9125 15 10.5 15H1.5ZM1.5 13.5H10.5V5.1375L6.8625 1.5H1.5V13.5Z" fill="currentColor"/>
    </svg>
)

// ─── Presigned URL helpers ────────────────────────────────────────────────────

const getPresignedUrl = async (key) => {
    if (!key || typeof key !== 'string') return null
    try {
        const res = await postService(`${URL}/generate-s3-presigned-urls`, { action: 'view', documents: [{ key }] })
        return res?.data?.data?.documents?.[0]?.url || null
    } catch { return null }
}

const getPresignedDownloadUrl = async (key) => {
    if (!key || typeof key !== 'string') return null
    try {
        const res = await postService(`${URL}/generate-s3-presigned-urls`, { action: 'download', documents: [{ key }] })
        return res?.data?.data?.documents?.[0]?.url || null
    } catch { return null }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

const formatDate = (d) => {
    if (!d) return 'N/A'
    return new Date(d).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true })
}

const daysRemainingToArchive = (createdAt, archiveDays = 30) => {
    if (!createdAt) return '—'
    const diff = Math.ceil((new Date(createdAt).getTime() + archiveDays * 86400000 - Date.now()) / 86400000)
    if (diff <= 0) return 'Archived'
    return `${diff} day${diff !== 1 ? 's' : ''}`
}

const truncateMiddle = (str, maxLen = 28) => {
    if (!str || str.length <= maxLen) return str
    const keep = Math.floor((maxLen - 3) / 2)
    return `${str.slice(0, keep)}...${str.slice(str.length - keep)}`
}

// ─── Table header ─────────────────────────────────────────────────────────────

const TableHeaderCell = (props) => (
    <th {...props} style={{ backgroundColor: '#EAE8FF', color: '#4A3B7A', fontWeight: 600, border: 'none', padding: '10px 16px', fontSize: '13px' }} />
)
const tableComponents = { header: { cell: TableHeaderCell } }

// ─── Agent accordion group ────────────────────────────────────────────────────

const AgentGroup = ({ agentData, isArchived }) => {
    const dispatch = useDispatch()
    const [expanded, setExpanded] = useState(false)
    const [page, setPage] = useState(1)
    // Match the size the API used for this agent's initial batch so page boundaries align
    const [pageSize, setPageSize] = useState(agentData.pagination?.size || 10)
    const [viewingId, setViewingId] = useState(null)
    const [downloadingId, setDownloadingId] = useState(null)
    const [selectedRowKeys, setSelectedRowKeys] = useState([])

    const agentId = agentData.agent_id
    const agentName = agentData.agent_name || agentData.name || 'Unknown Agent'
    const initialFiles = agentData.attachments || agentData.files || []

    // Compound key separates archived vs uploaded data for the same agent
    const stateKey = `${agentId}_${isArchived ? 'archived' : 'uploaded'}`
    const agentEntry = useSelector(s => s.chat.attachmentsByAgent?.byAgentId?.[stateKey])
    const agentLoading = agentEntry?.loading ?? false

    // Prefer the freshest pagination total (post-fetch); fall back to initial load value
    const total = agentEntry?.pagination?.total ?? agentData.pagination?.total ?? agentData.total ?? initialFiles.length

    useEffect(() => {
        if (!expanded || !agentId) return
        dispatch(getAttachmentsByAgent({ agentId, page, size: pageSize, archived: isArchived }))
    }, [expanded, agentId, page, pageSize, isArchived, dispatch])

    // Use server-paginated data once available; fall back to the initial batch from allAttachmentsByAgent
    const displayFiles = expanded && agentId && agentEntry?.data?.length > 0
        ? agentEntry.data
        : initialFiles

    const paged = useMemo(() => {
        return displayFiles.map((f, i) => ({
            key: f.id || i,
            sno: (page - 1) * pageSize + i + 1,
            fileName: f.file_name || f.filename || f.s3_key?.split('/').pop() || 'Unknown',
            isUserFile: f.sender === 'user',
            isBotFile: f.sender === 'bot',
            dateShared: formatDate(f.created_at || f.updated_at),
            daysToArchive: f.archive_in?.label || daysRemainingToArchive(f.created_at),
            daysToDelete: f.deletion_in?.label || '—',
            file: f,
        }))
    }, [displayFiles, page, pageSize])

    const handleView = async (file) => {
        const key = file.s3_key || file.file_url
        setViewingId(file.id)
        const url = await getPresignedUrl(key)
        setViewingId(null)
        if (url) globalThis.open(url, '_blank')
        else message.error('Unable to generate view link.')
    }

    const handleDownload = async (file) => {
        const key = file.s3_key || file.file_url
        const name = file.file_name || file.filename || 'download'
        setDownloadingId(file.id)
        const url = await getPresignedDownloadUrl(key)
        setDownloadingId(null)
        if (url) {
            const link = document.createElement('a')
            link.href = url
            link.download = name
            document.body.appendChild(link)
            link.click()
            link.remove()
        } else {
            message.error('Unable to generate download link.')
        }
    }

    const handleRestore = async (file) => {
        try {
            await dispatch(restoreS3Attachments({ attachmentIds: [file.id] })).unwrap()
            message.success('File restored successfully')
        } catch {
            message.error('Failed to restore file')
        }
    }

    return (
        <div className='rounded-xl overflow-hidden border border-[#E8E8F0]'>
            {/* Group header */}
            <button
                type='button'
                onClick={() => setExpanded(v => !v)}
                className={`w-full flex items-center justify-between px-4 py-3 cursor-pointer border-none select-none transition-colors ${expanded ? 'bg-[#EAE8FF]' : 'bg-[#F6F6FD] hover:bg-[#EEECFF]'}`}
            >
                <div className='flex items-center gap-2.5'>
                    {/* Folder icon */}
                    <svg width='18' height='16' viewBox='0 0 22 19' fill='none' xmlns='http://www.w3.org/2000/svg'>
                        <path d='M5 12.0001L6.5 9.1001C6.66307 8.77624 6.91112 8.5028 7.21761 8.30904C7.5241 8.11529 7.8775 8.0085 8.24 8.0001H19M19 8.0001C19.3055 7.99956 19.6071 8.06903 19.8816 8.20318C20.1561 8.33733 20.3963 8.53258 20.5836 8.77396C20.7709 9.01534 20.9004 9.29643 20.9622 9.59565C21.024 9.89487 21.0164 10.2043 20.94 10.5001L19.4 16.5001C19.2886 16.9317 19.0362 17.3136 18.6829 17.5854C18.3296 17.8571 17.8957 18.0031 17.45 18.0001H3C2.46957 18.0001 1.96086 17.7894 1.58579 17.4143C1.21071 17.0392 1 16.5305 1 16.0001V3.0001C1 2.46966 1.21071 1.96096 1.58579 1.58588C1.96086 1.21081 2.46957 1.0001 3 1.0001H6.9C7.23449 0.996817 7.56445 1.07748 7.8597 1.23472C8.15495 1.39195 8.40604 1.62072 8.59 1.9001L9.4 3.1001C9.58211 3.37663 9.83003 3.60362 10.1215 3.7607C10.413 3.91778 10.7389 4.00004 11.07 4.0001H17C17.5304 4.0001 18.0391 4.21081 18.4142 4.58588C18.7893 4.96096 19 5.46966 19 6.0001V8.0001Z' stroke='#585880' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' />
                    </svg>
                    <div className='text-left'>
                        <p className='text-sm font-semibold text-[#10101D] leading-tight m-0'>{agentName}</p>
                        <p className='text-[11px] text-[#717196] m-0'>{total} Document{total !== 1 ? 's' : ''}</p>
                    </div>
                </div>
                {expanded
                    ? <ChevronUp className='w-4 h-4 text-[#3C3394] flex-shrink-0' />
                    : <ChevronDown className='w-4 h-4 text-[#3C3394] flex-shrink-0' />}
            </button>

            {/* Group table */}
            {expanded && (
                <div>
                    <Table
                        loading={{ spinning: agentLoading, indicator: <Spin size='default' /> }}
                        dataSource={paged}
                        pagination={false}
                        size='small'
                        components={tableComponents}
                        scroll={{ x: 600 }}
                        rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys, columnWidth: 40 }}
                        className='[&_.ant-table-tbody>tr>td]:border-[#DEE4EE] [&_.ant-table-thead>tr>th]:border-none [&_.ant-table-thead>tr>th]:border-r-0 [&_.ant-table-thead>tr>th]:border-l-0 [&_.ant-table-tbody>tr:last-child>td]:border-b-0'
                    >
                        <Table.Column title='S.No.' dataIndex='sno' key='sno' width={64}
                            render={v => <div style={{ fontWeight: 500, color: '#3C3B69', padding: '8px 12px', textAlign: 'center' }}>{v}.</div>} />
                        <Table.Column title='File Name' dataIndex='fileName' key='fileName'
                            render={(v, record) => (
                                <Tooltip title={v} placement='topLeft'>
                                    <div style={{ fontWeight: 500, color: '#3C3B69', padding: '8px 16px', cursor: 'default', display: 'flex', alignItems: 'center', gap: 8 }}>
                                        {truncateMiddle(v)}
                                        {record.isUserFile && (
                                            <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', padding: '1px 7px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: '#EAE8FF', color: '#3C3394', lineHeight: '18px' }}>
                                                User
                                            </span>
                                        )}
                                        {record.isBotFile && (
                                            <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', padding: '1px 7px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: '#F0EFF8', color: '#717196', lineHeight: '18px' }}>
                                                Bot
                                            </span>
                                        )}
                                    </div>
                                </Tooltip>
                            )} />
                        <Table.Column title='Date & Time Shared' dataIndex='dateShared' key='dateShared' width={180}
                            render={v => <div style={{ fontWeight: 500, color: '#26215B', padding: '8px 16px' }}>{v}</div>} />
                        <Table.Column
                            title={isArchived ? 'Days remaining to Delete' : 'Days remaining to Archive'}
                            dataIndex={isArchived ? 'daysToDelete' : 'daysToArchive'}
                            key='daysRemaining'
                            width={220}
                            render={v => <div style={{ fontWeight: 500, color: '#26215B', padding: '8px 16px' }}>{v}</div>} />
                        <Table.Column title='Actions' key='actions' width={180}
                            render={(_, record) => (
                                <div className='flex items-center gap-3' style={{ padding: '4px 8px' }}>
                                    <Tooltip title='View'>
                                        <button onClick={() => handleView(record.file)} disabled={viewingId === record.file.id}
                                            className='flex items-center p-0 border-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'>
                                            {viewingId === record.file.id ? <Loader2 size={15} className='animate-spin' /> : <ViewIcon />}
                                        </button>
                                    </Tooltip>
                                    <Tooltip title='View in Chat'>
                                        <button disabled={!record.file.message_id}
                                            className='flex items-center p-0 border-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed'>
                                            <ViewInChatIcon />
                                        </button>
                                    </Tooltip>
                                    <Tooltip title='Download'>
                                        <button onClick={() => handleDownload(record.file)} disabled={downloadingId === record.file.id}
                                            className='flex items-center p-0 border-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'>
                                            {downloadingId === record.file.id ? <Loader2 size={15} className='animate-spin' /> : <DownloadIcon />}
                                        </button>
                                    </Tooltip>
                                    {isArchived ? (
                                        <Tooltip title='Restore'>
                                            <button onClick={() => handleRestore(record.file)}
                                                className='flex items-center gap-1 p-0 border-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer'>
                                                <RestoreIcon /><span className='text-xs font-medium text-[#5C53C0]'>Restore</span>
                                            </button>
                                        </Tooltip>
                                    ) : (
                                        <Tooltip title='Delete'>
                                            <button className='flex items-center p-0 border-none bg-transparent text-[#3C3394] hover:text-[#5C53C0] cursor-pointer'>
                                                <DeleteIcon />
                                            </button>
                                        </Tooltip>
                                    )}
                                </div>
                            )} />
                    </Table>
                    <CustomPagination
                        current={page}
                        total={total}
                        pageSize={pageSize}
                        onChange={setPage}
                        onPageSizeChange={(s) => { setPage(1); setPageSize(s) }}
                        pageSizeOptions={['5', '10', '20']}
                        className='pt-1 pb-2'
                    />
                </div>
            )}
        </div>
    )
}

// ─── Main tab component ───────────────────────────────────────────────────────

const ProfileFilesTab = () => {
    const dispatch = useDispatch()

    const { agents: allAgents, total: agentTotal, hasMore: agentHasMore, loading: allLoading } = useSelector(s => s.chat.allAttachmentsByAgent)
    const { agents: archivedAgents, total: archivedTotal, hasMore: archivedHasMore, loading: archivedLoading } = useSelector(s => s.chat.userArchivedAttachments)

    const [activeTab, setActiveTab] = useState('uploaded')
    const [uploadedFilterType, setUploadedFilterType] = useState('all')
    const [archivedFilterType, setArchivedFilterType] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [uploadedPage, setUploadedPage] = useState(1)
    const [uploadedPageSize, setUploadedPageSize] = useState(10)
    const [archivedPage, setArchivedPage] = useState(1)
    const [archivedPageSize, setArchivedPageSize] = useState(10)

    // Uploaded tab — agent_page/agent_size control the outer agents list; page/size control files per agent
    useEffect(() => {
        if (activeTab !== 'uploaded') return
        dispatch(getAllAttachmentsByAgent({ agentPage: uploadedPage, agentSize: uploadedPageSize, filterType: uploadedFilterType }))
    }, [activeTab, uploadedPage, uploadedPageSize, uploadedFilterType, dispatch])

    // Archived tab — same params with archived=true
    useEffect(() => {
        if (activeTab !== 'archived') return
        dispatch(getUserArchivedAttachments({ agentPage: archivedPage, agentSize: archivedPageSize, filterType: archivedFilterType }))
    }, [activeTab, archivedPage, archivedPageSize, archivedFilterType, dispatch])

    const handleUploadedFilterChange = (type) => {
        setUploadedFilterType(type)
        setUploadedPage(1)
        setSearchQuery('')
    }

    const handleArchivedFilterChange = (type) => {
        setArchivedFilterType(type)
        setArchivedPage(1)
        setSearchQuery('')
    }

    const isArchived = activeTab === 'archived'
    const agents = isArchived ? archivedAgents : allAgents
    const loading = isArchived ? archivedLoading : allLoading
    const outerTotal = isArchived ? archivedTotal : agentTotal
    const outerHasMore = isArchived ? archivedHasMore : agentHasMore
    const outerPage = isArchived ? archivedPage : uploadedPage
    const outerPageSize = isArchived ? archivedPageSize : uploadedPageSize
    const setOuterPage = isArchived ? setArchivedPage : setUploadedPage
    const setOuterPageSize = isArchived ? setArchivedPageSize : setUploadedPageSize

    const filteredAgents = useMemo(() => {
        const q = searchQuery.toLowerCase()
        if (!q) return agents
        return agents
            .map(ag => ({
                ...ag,
                attachments: (ag.attachments || ag.files || []).filter(f =>
                    (f.file_name || f.filename || '').toLowerCase().includes(q) ||
                    (ag.agent_name || '').toLowerCase().includes(q) ||
                    formatDate(f.created_at || f.updated_at).toLowerCase().includes(q)
                )
            }))
            .filter(ag => ag.attachments.length > 0)
    }, [agents, searchQuery])

    return (
        <div className='flex flex-col h-full min-h-0 overflow-hidden'>
            {/* Title */}
            <h1 className='m-0 mb-3 text-[22px] font-semibold text-[#10101D] flex-shrink-0'>Files</h1>

            {/* Tabs + toolbar */}
            <div className='flex-shrink-0'>
                <Tabs
                    activeKey={activeTab}
                    onChange={(key) => { setActiveTab(key); setSearchQuery('') }}
                    tabBarExtraContent={
                        <div className='flex items-center gap-2 pb-1'>
                            <div className='w-64 rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
                                <Input
                                    placeholder='Search by Agent, File Name, Date'
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    allowClear
                                    prefix={<SearchOutlined className='text-[#585880] text-base font-semibold mr-1 ml-1' />}
                                    className='w-full h-8 !border-0 !shadow-none rounded-[11px] [&_input::placeholder]:text-[#A4A3BE] [&.ant-input-affix-wrapper-focused]:!bg-[#EAE8FF] [&.ant-input-affix-wrapper-focused_input]:!bg-[#EAE8FF]'
                                />
                            </div>
                        </div>
                    }
                    className='[&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-nav::before]:!hidden [&_.ant-tabs-nav-list]:!border-b [&_.ant-tabs-nav-list]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-0 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[14px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#3C3394] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#2E2E49] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-tab-btn]:!pb-2 [&_.ant-tabs-tab-btn]:!px-3'
                    items={[
                        { key: 'uploaded', label: 'Uploaded Files' },
                        { key: 'archived', label: 'Archived Files' },
                    ]}
                />
            </div>

            {/* Sub-filter tabs */}
            <div className='flex items-center gap-2 pb-3 flex-shrink-0'>
                {(isArchived ? [
                    { key: 'all', label: 'All' },
                    { key: 'embedding_archived_docs', label: 'Embedding Archived Docs' },
                ] : [
                    { key: 'all', label: 'All' },
                    { key: 'embedding_docs', label: 'Embedding Docs' },
                ]).map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => isArchived ? handleArchivedFilterChange(key) : handleUploadedFilterChange(key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            (isArchived ? archivedFilterType : uploadedFilterType) === key
                                ? 'bg-[#3C3394] text-white border-[#3C3394]'
                                : 'bg-white text-[#717196] border-[#DEE4EE] hover:border-[#3C3394] hover:text-[#3C3394]'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className='flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent'>
                {loading ? (
                    <div className='flex justify-center items-center py-16'>
                        <Spin size='default' />
                    </div>
                ) : filteredAgents.length === 0 ? (
                    <div className='flex flex-col items-center justify-center py-16 text-center'>
                        <div className='w-12 h-12 rounded-full bg-[#EAE8FF] flex items-center justify-center mb-3'>
                            <svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='#5C53C0' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                                <path d='M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z' />
                                <polyline points='13 2 13 9 20 9' />
                            </svg>
                        </div>
                        <p className='text-sm font-medium text-[#3E3696] m-0'>
                            {searchQuery ? 'No files match your search' : isArchived ? 'No archived files' : 'No uploaded files yet'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className='flex flex-col gap-3 py-1'>
                            {filteredAgents.map((ag, i) => (
                                <AgentGroup key={ag.agent_id || i} agentData={ag} isArchived={isArchived} />
                            ))}
                        </div>
                        {/* Outer pagination — pages through the agent list.
                            Derive a working total even if the API omits a top-level count:
                            • API gives total → use it directly
                            • API has has_next → add 1 so Next stays enabled
                            • Otherwise → clamp to current page so Next is disabled */}
                        <CustomPagination
                            current={outerPage}
                            total={
                                outerTotal > 0
                                    ? outerTotal
                                    : outerHasMore
                                        ? outerPage * outerPageSize + 1
                                        : outerPage * outerPageSize
                            }
                            pageSize={outerPageSize}
                            onChange={(p) => { setOuterPage(p) }}
                            onPageSizeChange={(s) => { setOuterPage(1); setOuterPageSize(s) }}
                            pageSizeOptions={['5', '10', '20']}
                            className='pt-3 pb-1'
                        />
                    </>
                )}
            </div>
        </div>
    )
}

export default ProfileFilesTab
