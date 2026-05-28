import React, { useEffect, useRef, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { Tooltip, Select, DatePicker, message, Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { postService } from '../../../Services';
import { URL } from '../../../utils/constants';
import MarkdownRenderer from '../../chats/components/utility/MarkdownRenderer';
import { mascotFace as NiaMascot_face } from '../../../utils/brandAssets';
import { fetchWorkspaceLiveModeConversation } from '../../../redux/features/workspace/workspaceActions';
import { appendLiveModeMessages } from '../../../redux/features/workspace/workspaceSlice';
import websocketService from '../../../utils/websocketService';

// Matches both standard (s3.amazonaws.com) and regional (s3.ap-south-1.amazonaws.com) S3 URLs
const S3_REGEX = /\.s3[^.]*\.amazonaws\.com\/([^?]+)/;

const getFileKey = (file) => {
    if (!file) return null;
    if (file.key) return file.key;
    const url = typeof file === 'string' ? file : (file.file_url || file.url || '');
    if (!url) return null;
    const match = S3_REGEX.exec(url);
    return match ? match[1] : null;
};

const getRelativeTimeDisplay = (diffInSeconds, istDate, timeOptions) => {
    if (diffInSeconds < 60) {
        return 'just now';
    }
    if (diffInSeconds < 3600) {
        return `${Math.floor(diffInSeconds / 60)}m ago`;
    }

    const istDateStr = istDate.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata'
    });
    const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const istNowStr = istNow.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata'
    });

    if (istDateStr === istNowStr) {
        return `Today at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`;
    }

    const yesterday = new Date(istNow);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata'
    });

    if (istDateStr === yesterdayStr) {
        return `Yesterday at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`;
    }

    if (diffInSeconds < 7 * 24 * 3600) {
        return `${istDate.toLocaleDateString('en-IN', {
            weekday: 'short',
            timeZone: 'Asia/Kolkata'
        })} at ${istDate.toLocaleTimeString('en-IN', timeOptions)}`;
    }

    return null;
};

const formatTime = (timestamp) => {
    if (!timestamp) {
        return '';
    }
    try {
        const date = new Date(timestamp);
        const istDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const diffInSeconds = Math.floor((istNow - istDate) / 1000);

        const timeOptions = {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Kolkata'
        };

        const relativeDisplay = getRelativeTimeDisplay(diffInSeconds, istDate, timeOptions);
        if (relativeDisplay) {
            return relativeDisplay;
        }

        return istDate.toLocaleDateString('en-IN', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Kolkata'
        });
    } catch {
        return '';
    }
};

const getUserColor = (name = '') => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (name.codePointAt(i) ?? 0) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash % 360);
    return `hsl(${hue}, 60%, 45%)`;
};


function renderOmittedTag(omittedValues) {
    return (
        <span className='bg-[#EAE8FF] text-[#2E2E49] text-xs font-medium p-1 rounded-full'>
            {omittedValues.length} Selected
        </span>
    );
}

const LiveMode = () => {
    const dispatch = useDispatch();
    const {
        currentActiveWorkspace,
        currentActiveWorkspaceAgent,
        workspaceDetails
    } = useSelector(state => state.workspace);
    const workspaceDetailsData = workspaceDetails?.data;

    const workspaceLiveModeConversationData = useSelector(state => state.workspace.workspaceLiveModeConversation?.data) || [];
    const workspaceLiveModeConversationLoading = useSelector(state => state.workspace.workspaceLiveModeConversation?.loading) || false;
    const workspaceLiveModeConversationError = useSelector(state => state.workspace.workspaceLiveModeConversation?.error);
    const cursor = useSelector(state => state.workspace.workspaceLiveModeConversation?.cursor);
    const hasMore = useSelector(state => state.workspace.workspaceLiveModeConversation?.hasMore);
    const triggerWorkspaceLiveMode = useSelector(state => state.notifications.triggerWorkspaceLiveMode?.data) || [];
    const workspacePresence = useSelector(state => state.notifications.workspacePresence?.data);
    const workspaceTyping = useSelector(state => state.notifications.workspaceTyping?.data) || [];
    const messagesEndRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const [isAtBottom, setIsAtBottom] = React.useState(true);
    const [unreadCount, setUnreadCount] = React.useState(0);
    const prevDataLengthRef = useRef(0);
    const isFirstLoadRef = useRef(true);
    const prevScrollHeightRef = useRef(0);
    const prevFirstMessageIdRef = useRef(null);
    const processedNotificationsRef = useRef(new Set()); // Track processed notifications to prevent infinite loops
    const heartbeatIntervalRef = useRef(null); // For presence heartbeat

    // User filter state (for server-side filtering)
    const [selectedUserFilter, setSelectedUserFilter] = React.useState([]);
    // Date filter state
    const [dateRange, setDateRange] = React.useState(null);

    // Search state
    const [searchQuery, setSearchQuery] = React.useState('');

    // Filter Panel State
    const [showFilterPanel, setShowFilterPanel] = React.useState(false);

    const filterPanelRef = useRef(null);
    const filterToggleRef = useRef(null);

    // Handle click outside to close filter panel
    useEffect(() => {
        function handleClickOutside(event) {
            // Check if click is inside an Ant Design dropdown/picker portal
            const isAntPopup = event.target.closest('.ant-select-dropdown') ||
                event.target.closest('.ant-picker-dropdown') ||
                event.target.closest('.ant-dropdown');

            if (isAntPopup) return;

            if (
                filterPanelRef.current &&
                !filterPanelRef.current.contains(event.target) &&
                !filterToggleRef.current?.contains(event.target)
            ) {
                setShowFilterPanel(false);
            }
        }

        if (showFilterPanel) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showFilterPanel]);

    // Pull to Refresh state
    const [pullDistance, setPullDistance] = React.useState(0);
    const pullStartYRef = useRef(0);
    const isPullingRef = useRef(false);

    // Scroll Navigation State
    const [showUpArrow, setShowUpArrow] = React.useState(false);
    const [showDownArrow, setShowDownArrow] = React.useState(false);

    const scrollToTop = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const scrollToBottom = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTo({
                top: scrollContainerRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    };

    const handleScroll = (e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.target;

        // Check for scroll arrows
        setShowUpArrow(scrollTop > 100);
        setShowDownArrow(scrollHeight - scrollTop - clientHeight > 100);

        // Check if user is at the bottom
        const atBottom = Math.abs(scrollHeight - scrollTop - clientHeight) < 50;
        setIsAtBottom(atBottom);
        if (atBottom) {
            setUnreadCount(0);
        }

        // Infinite Scroll (Load More when nearing top)
        if (scrollTop < 50 && workspaceLiveModeConversationLoading === false && hasMore && isFirstLoadRef.current === false) {
            // Debounce load more
            if (prevScrollHeightRef.current === 0 || Math.abs(prevScrollHeightRef.current - scrollHeight) > 100) { // simple check to prevent multi-trigger
                loadMore();
            }
        }

        // Pull to refresh logic is handled in touch events, but we reset here if needed
    };
    useEffect(() => {
        const startPresenceHeartbeat = (workspaceId) => {
            // Send initial heartbeat immediately
            websocketService.sendPresenceHeartbeat(workspaceId);
            console.log('[LiveMode] Started presence heartbeat for workspace:', workspaceId);

            // Set up interval to send heartbeat every 30 seconds
            heartbeatIntervalRef.current = setInterval(() => {
                websocketService.sendPresenceHeartbeat(workspaceId);
                console.log('[LiveMode] Sent presence heartbeat');
            }, 30000); // 30 seconds
        };

        const stopPresenceHeartbeat = () => {
            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = null;
                console.log('[LiveMode] Stopped presence heartbeat');
            }
        };

        // Start heartbeat when workspace is available
        if (currentActiveWorkspace?.id) {
            startPresenceHeartbeat(currentActiveWorkspace.id);
        }

        // Cleanup on unmount or when workspace/agent changes
        return () => {
            stopPresenceHeartbeat();
        };
    }, [currentActiveWorkspace?.id, currentActiveWorkspaceAgent?.agent_id]);

    // Fetch workspace live mode conversation when workspace, agent, user filter, or date filter changes
    useEffect(() => {
        // Use workspace ID
        if (currentActiveWorkspace?.id) {
            console.log('Fetching live mode conversation for workspace:', currentActiveWorkspace.id, 'agent:', currentActiveWorkspaceAgent?.agent_id, 'userId:', selectedUserFilter, 'dateRange:', dateRange);
            dispatch(fetchWorkspaceLiveModeConversation({
                workspaceId: currentActiveWorkspace.id,
                // agentId: currentActiveWorkspaceAgent.agent_id,
                size: -1,
                order: 'desc',
                cursor: null,
                append: false,
                userIds: selectedUserFilter, // Pass the selected user IDs for filtering
                fromDate: dateRange ? dateRange[0].format('YYYY-MM-DD HH:mm:ss') : null,
                toDate: dateRange ? dateRange[1].format('YYYY-MM-DD HH:mm:ss') : null
            }));
        }
    }, [dispatch, currentActiveWorkspace?.id, currentActiveWorkspaceAgent?.agent_id, selectedUserFilter, dateRange]);

    const loadMore = () => {
        if (cursor && !workspaceLiveModeConversationLoading && hasMore) {
            dispatch(fetchWorkspaceLiveModeConversation({
                workspaceId: currentActiveWorkspace.id,
                // agentId: currentActiveWorkspaceAgent.agent_id,
                size: 10,
                order: 'desc',
                cursor: cursor,
                append: true,
                userIds: selectedUserFilter,
                fromDate: dateRange ? dateRange[0].format('YYYY-MM-DD HH:mm:ss') : null,
                toDate: dateRange ? dateRange[1].format('YYYY-MM-DD HH:mm:ss') : null
            }));
        }
    };

    // Pull to Refresh Handlers
    const handleTouchStart = (e) => {
        if (scrollContainerRef.current?.scrollTop === 0) {
            pullStartYRef.current = e.targetTouches[0].clientY;
            isPullingRef.current = true;
        }
    };

    const handleTouchMove = (e) => {
        if (!isPullingRef.current || !scrollContainerRef.current) return;

        const currentY = e.targetTouches[0].clientY;
        const diff = currentY - pullStartYRef.current; // Positive if pulling down

        if (scrollContainerRef.current.scrollTop === 0 && diff > 0) {
            // Prevent default scroll behavior if convenient, but tough in React passive listeners
            setPullDistance(Math.min(diff * 0.4, 80)); // Dampen and cap
        } else {
            setPullDistance(0);
            isPullingRef.current = false;
        }
    };

    const handleTouchEnd = () => {
        if (pullDistance > 40 && hasMore && workspaceLiveModeConversationLoading === false) {
            loadMore();
        }
        setPullDistance(0);
        isPullingRef.current = false;
    };

    // Wheel support for desktop "overscroll" detection
    const handleWheel = (e) => {
        if (scrollContainerRef.current?.scrollTop === 0) {
            // e.deltaY is negative when scrolling UP (pulling down content)
            if (e.deltaY < 0 && workspaceLiveModeConversationLoading === false && hasMore) {
                // Determine if it's an "overscroll"
                // This is a heuristic. 
                // We can't easily detect "gesture" end on wheel.
                // So we will just use a debounce or accumulator.
                // Simpler: If they scroll UP while at 0, we treat it as a pull command if sufficiently strong.
                // But this might be too sensitive.
                // Let's rely on a small accumulator
                setPullDistance(prev => {
                    const newDist = prev + Math.abs(e.deltaY * 0.5);
                    if (newDist > 50) {
                        loadMore();
                        return 0; // Reset after trigger
                    }
                    return Math.min(newDist, 60);
                });

                // Reset pull distance if they stop scrolling (debounce)
                if (globalThis.pullResetTimer) clearTimeout(globalThis.pullResetTimer);
                globalThis.pullResetTimer = setTimeout(() => setPullDistance(0), 200);
            }
        } else {
            setPullDistance(0);
        }
    };



    // Auto-scroll logic
    useEffect(() => {
        if (!workspaceLiveModeConversationData) return;

        // If first load, scroll to bottom
        if (isFirstLoadRef.current && workspaceLiveModeConversationData.length > 0) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
            isFirstLoadRef.current = false;
            prevDataLengthRef.current = workspaceLiveModeConversationData.length;
            return;
        }

        // Check if new messages arrived (by comparing length)
        if (workspaceLiveModeConversationData.length > prevDataLengthRef.current) {

            if (isAtBottom) {
                // If at bottom, auto-scroll to new content
                setTimeout(() => {
                    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
            }
            // Logic for unread count moved to WebSocket trigger to be more specific
        }

        prevDataLengthRef.current = workspaceLiveModeConversationData.length;

    }, [workspaceLiveModeConversationData, isAtBottom]);

    // Handle scroll position maintenance when leading history
    React.useLayoutEffect(() => {
        if (!workspaceLiveModeConversationData || workspaceLiveModeConversationData.length === 0) return;

        const currentFirstMsg = workspaceLiveModeConversationData[0];
        const currentFirstId = currentFirstMsg?.message_id;

        // If we have a previous ID, and it's different (implies prepend), adjust scroll
        if (prevFirstMessageIdRef.current && currentFirstId !== prevFirstMessageIdRef.current && scrollContainerRef.current) {
            const newScrollHeight = scrollContainerRef.current.scrollHeight;
            const scrollDiff = newScrollHeight - prevScrollHeightRef.current;

            if (scrollDiff > 0) {
                scrollContainerRef.current.scrollTop += scrollDiff;
            }
        }

        // Update refs for next render
        prevFirstMessageIdRef.current = currentFirstId;
        if (scrollContainerRef.current) {
            prevScrollHeightRef.current = scrollContainerRef.current.scrollHeight;
        }
    }, [workspaceLiveModeConversationData]);



    // Transform API conversation data to display format
    const allMessages = useMemo(() => {
        if (!workspaceLiveModeConversationData || workspaceLiveModeConversationData.length === 0) {
            return [];
        }

        return workspaceLiveModeConversationData.map((msg, index) => ({
            id: msg.message_id || index,
            sender: msg.sender, // API returns 'user' or 'bot' directly
            text: msg.content || '',
            timestamp: msg.timestamp || msg.created_at || new Date().toISOString(),
            user: msg.user ? {
                id: msg.user.user_id,
                name: msg.user.name,
                email: msg.user.email
            } : null,
            files: msg.attachments || [],
            sessionId: msg.session_id,
            responseStatus: msg.response_status,
            activityType: msg.activity_type,
            details: msg.details,
            entityType: msg.entity_type,
            entity: msg.entity
        }));
    }, [workspaceLiveModeConversationData]);


    // Get active users from WebSocket presence data
    // Filter to show only users for the current workspace
    const activeUsers = useMemo(() => {
        if (
            workspacePresence &&
            workspacePresence.workspace_id === currentActiveWorkspace?.id &&
            Array.isArray(workspacePresence.users)
        ) {
            return workspacePresence.users;
        }
        return [];
    }, [workspacePresence, currentActiveWorkspace?.id]);


    // Get users who are currently typing in this workspace
    // Filter out stale typing indicators (older than 5 seconds)
    const typingUsers = useMemo(() => {
        const now = Date.now();
        const currentUserId = localStorage.getItem('user_id');
        return workspaceTyping
            .filter(t =>
                t.workspace_id === currentActiveWorkspace?.id &&
                t.is_typing &&
                (now - t.timestamp) < 5000 && // Only show if typing indicator is less than 5 seconds old
                t.user_id !== currentUserId // Don't show own typing indicator
            )
            .map(t => ({
                user_id: t.user_id,
                name: t.user_name || 'Someone'
            }));
    }, [workspaceTyping, currentActiveWorkspace?.id]);





    const clearAllFilters = () => {
        setSelectedUserFilter(null);
        setDateRange(null);
    };

    const truncateMiddle = (name, maxLen = 26) => {
        if (!name || name.length <= maxLen) return name;
        const dotIdx = name.lastIndexOf('.');
        const ext = dotIdx > 0 ? name.slice(dotIdx) : '';
        const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
        const keep = Math.max(4, Math.floor((maxLen - 3 - ext.length) / 2));
        return `${base.slice(0, keep)}...${base.slice(-keep)}${ext}`;
    };

    const getPresignedUrl = async (key, action = 'view') => {
        if (!key || typeof key !== 'string') {
            console.warn('Invalid key provided to getPresignedUrl:', key)
            return null
        }
        try {
            const response = await postService(`${URL}/generate-s3-presigned-urls`, {
                action,
                documents: [{ key }]
            })
            const url = response?.data?.data?.documents?.[0]?.url
            if (!url) {
                console.warn('No URL found in response:', response)
                return null
            }
            return url
        } catch (error) {
            console.error('Presigned URL error:', error)
            return null
        }
    }

    const handleFileClick = React.useCallback(async (file, action = 'view') => {
        try {
            if (!file) { message.error('Invalid file'); return; }
            const key = getFileKey(file);
            const fileName = typeof file === 'object' ? (file.file_name || file.name || 'file') : 'file';
            if (!key) {
                const directUrl = typeof file === 'string' ? file : (file.file_url || file.url);
                if (directUrl) { globalThis.open(directUrl, '_blank'); return; }
                message.error('Unable to handle file');
                return;
            }
            const url = await getPresignedUrl(key, action);
            if (!url) { message.error('Unable to open file'); return; }
            if (action === 'download') {
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                a.remove();
            } else if (/^https?:\/\//i.test(url)) {
                globalThis.open(url, '_blank');
            }
        } catch (error) {
            console.error('Error handling file:', error);
            message.error('Error opening file');
        }
    }, []);

    // WebSocket trigger received - append messages directly to the conversation
    useEffect(() => {
        if (triggerWorkspaceLiveMode.length === 0 || !currentActiveWorkspace?.id) return;

        const latestNotif = triggerWorkspaceLiveMode[triggerWorkspaceLiveMode.length - 1];

        // Create a unique key for this notification to prevent reprocessing
        const notifKey = latestNotif.timestamp ||
            latestNotif.id ||
            `${latestNotif.workspace_id}_${latestNotif.agent_id}_${triggerWorkspaceLiveMode.length}`;

        if (processedNotificationsRef.current.has(notifKey)) return;
        if (latestNotif.workspace_id !== currentActiveWorkspace.id) return;
        if (!latestNotif.response) return;

        console.log('[LiveMode] WebSocket trigger received, appending messages:', latestNotif.response);

        // Mark as processed BEFORE dispatching to prevent re-entry
        processedNotificationsRef.current.add(notifKey);
        dispatch(appendLiveModeMessages(latestNotif.response));

        // Use current value of isAtBottom without adding it to dependencies
        if (!isAtBottom) {
            const count = Array.isArray(latestNotif.response) ? latestNotif.response.length : 1;
            setUnreadCount(prev => prev + count);
        }
        // Note: isAtBottom is intentionally not in dependencies to prevent re-runs
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [triggerWorkspaceLiveMode, currentActiveWorkspace?.id, currentActiveWorkspaceAgent?.agent_id, dispatch]);

    return (
        <div className="h-full bg-white flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-3 py-2 flex-shrink-0 bg-white relative z-20">
                {/* Title Row */}
                {/* <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="relative">
                            <Radio size={16} className="text-[#5C53C0]" />
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        </div>
                        <span className="font-semibold text-[#3E3696] text-lg">History</span>
                    </div>
                    <span className="text-[10px] text-[#717196] bg-[#EAE8FF] px-1.5 py-0.5 rounded-full font-medium">
                        {allMessages.length}
                    </span>
                </div> */}
                {/* Search and Filter Row */}
                <div className="flex items-center gap-2 relative">
                    <div className='flex flex-1 rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
                        <Input
                            placeholder="Search conversations..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            allowClear
                            prefix={<SearchOutlined className='text-[#585880] text-lg font-semibold mr-2 ml-2' />}
                            className='flex-1 w-full h-8 !border-0 !shadow-none rounded-[11px] [&_input::placeholder]:text-[#A4A3BE] [&.ant-input-affix-wrapper-focused]:!bg-[#EAE8FF] [&.ant-input-affix-wrapper-focused_input]:!bg-[#EAE8FF]'
                        />
                    </div>
                    <div className='rounded-xl p-px flex-shrink-0'
                        style={{ background: showFilterPanel ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}
                    >
                        <button
                            ref={filterToggleRef}
                            type='button'
                            className={`p-2 rounded-[11px] transition-colors ${showFilterPanel ? 'bg-[#EAE8FF]' : 'bg-white hover:bg-[#DDD8FF]'}`}
                            aria-label='Filter conversations'
                            onClick={() => setShowFilterPanel(prev => !prev)}
                        >
                            <span className='relative'>
                                <svg width="14" height="14" viewBox="0 0 17 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M7.02059 16C6.73725 16 6.49975 15.9042 6.30809 15.7125C6.11642 15.5208 6.02059 15.2833 6.02059 15V9L0.220588 1.6C-0.0294118 1.26667 -0.0669118 0.916667 0.108088 0.55C0.283088 0.183333 0.587255 0 1.02059 0H15.0206C15.4539 0 15.7581 0.183333 15.9331 0.55C16.1081 0.916667 16.0706 1.26667 15.8206 1.6L10.0206 9V15C10.0206 15.2833 9.92476 15.5208 9.73309 15.7125C9.54142 15.9042 9.30392 16 9.02059 16H7.02059ZM8.02059 8.3L12.9706 2H3.07059L8.02059 8.3Z" fill="#3C3394" />
                                </svg>
                                {(selectedUserFilter?.length > 0 || dateRange) && (
                                    <span className='absolute -top-1 -right-1 w-1.5 h-1.5 bg-red-500 rounded-full block' />
                                )}
                            </span>
                        </button>
                    </div>
                    {/* Filter Panel Dropdown */}
                    {showFilterPanel && (
                        <div ref={filterPanelRef} className='absolute right-0 top-full bg-white border border-gray-200 rounded-2xl shadow-lg p-2.5 mt-1 w-72 z-[9999]'>
                            <div className='flex items-center gap-2 mb-1'>
                                <svg width="12" height="12" viewBox="0 0 22 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M12.0124 11.7227C12.0722 11.08 12.3378 10.4706 12.7741 9.98828L19.9967 2H1.99967L9.22428 9.98828C9.72287 10.5395 9.99933 11.2567 9.99967 12V18.001L11.9987 19H11.9997V12L12.0124 11.7227ZM13.9997 19L13.9958 19.127C13.977 19.4236 13.8919 19.713 13.7467 19.9736C13.5809 20.2715 13.3413 20.5218 13.0514 20.7012C12.7615 20.8805 12.4301 20.9826 12.0895 20.998C11.7916 21.0115 11.4951 20.9584 11.2213 20.8428L11.1051 20.7891L9.10514 19.7891C8.77281 19.6229 8.49281 19.3678 8.29752 19.0518C8.12667 18.7752 8.02692 18.4616 8.00455 18.1387L7.99967 18V12C7.99944 11.7524 7.90699 11.5137 7.74088 11.3301L0.515292 3.34082V3.33984C0.256145 3.05271 0.085934 2.69642 0.0250576 2.31445C-0.0357573 1.93257 0.0145268 1.54089 0.171542 1.1875C0.328599 0.834121 0.585618 0.534043 0.909823 0.323242C1.23396 0.112564 1.6121 0.000188871 1.99869 0H20.0016L20.1462 0.00585938C20.4818 0.0309683 20.8063 0.140461 21.0895 0.325195C21.4131 0.536314 21.6693 0.836193 21.8258 1.18945C21.9823 1.54264 22.0332 1.93396 21.9723 2.31543C21.9113 2.6969 21.7409 3.05301 21.4821 3.33984L21.4811 3.34082L14.2585 11.3301H14.2575C14.0914 11.5137 13.9999 11.7525 13.9997 12V19Z" fill="#585880" />
                                </svg>
                                <span className='font-semibold text-[#10101D] text-xs flex-1'>Filter</span>
                                <button
                                    type='button'
                                    className='text-[#5C53C0] text-xs cursor-pointer hover:underline bg-transparent border-none p-0'
                                    onClick={clearAllFilters}
                                >
                                    Clear
                                </button>
                                <button
                                    type='button'
                                    aria-label='Close filter panel'
                                    className='bg-transparent border-none p-0 cursor-pointer'
                                    onClick={() => setShowFilterPanel(false)}
                                >
                                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path fillRule="evenodd" clipRule="evenodd" d="M13.7071 0.292893C14.0976 0.683417 14.0976 1.31658 13.7071 1.70711L1.70711 13.7071C1.31658 14.0976 0.683417 14.0976 0.292893 13.7071C-0.0976311 13.3166 -0.0976311 12.6834 0.292893 12.2929L12.2929 0.292893C12.6834 -0.0976311 13.3166 -0.0976311 13.7071 0.292893Z" fill="#3C3394" />
                                        <path fillRule="evenodd" clipRule="evenodd" d="M0.292893 0.292893C0.683417 -0.0976311 1.31658 -0.0976311 1.70711 0.292893L13.7071 12.2929C14.0976 12.6834 14.0976 13.3166 13.7071 13.7071C13.3166 14.0976 12.6834 14.0976 12.2929 13.7071L0.292893 1.70711C-0.0976311 1.31658 -0.0976311 0.683417 0.292893 0.292893Z" fill="#3C3394" />
                                    </svg>
                                </button>
                            </div>
                            <div className='rounded-2xl p-2.5'>
                                <div className='text-[10px] text-[#10101D] font-medium mb-2'>
                                    Use the Filters below to find a Specific Conversation
                                </div>
                                <div className='flex flex-col gap-2'>
                                    <div className='rounded-[11px] p-[2px] bg-[#DEE4EE] [&:has(.ant-select-focused)]:bg-gradient-to-br [&:has(.ant-select-focused)]:from-[#DC7CEF] [&:has(.ant-select-focused)]:via-[#4495EB] [&:has(.ant-select-focused)]:to-[#66CCE5]'>
                                        <div className='bg-white rounded-[9px] px-2 py-1'>
                                            <div className='text-[10px] font-medium text-[#414167]'>Select User</div>
                                            <Select
                                                mode="multiple"
                                                placeholder="Choose users"
                                                value={selectedUserFilter}
                                                onChange={(value) => setSelectedUserFilter(value)}
                                                options={workspaceDetailsData?.members?.map(member => ({
                                                    value: member.user_id,
                                                    label: `${member.first_name} ${member.last_name}`
                                                }))}
                                                filterOption={(input, option) =>
                                                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                                }
                                                showSearch
                                                maxTagCount={0}
                                                maxTagPlaceholder={renderOmittedTag}
                                                popupMatchSelectWidth={false}
                                                suffixIcon={<ChevronDown size={16} className='text-[#3C3394]' />}
                                                variant="borderless"
                                                className='w-full [&_.ant-select-selector]:!px-0 [&_.ant-select-selection-item]:!bg-[#EAE8FF] [&_.ant-select-selection-item]:!text-[#3C3B69] [&_.ant-select-selection-item]:!rounded-full [&_.ant-select-selection-item]:!border-0 [&_.ant-select-selection-placeholder]:!text-[#414167] [&_.ant-select-arrow]:!top-auto [&_.ant-select-arrow]:!bottom-2 [&_.ant-select-arrow]:!translate-y-0 [&_.ant-select-arrow]:!text-[#3C3394]'
                                            />
                                        </div>
                                    </div>
                                    <div className='rounded-[11px] p-[2px] bg-[#DEE4EE] [&:has(.ant-picker-focused)]:bg-gradient-to-br [&:has(.ant-picker-focused)]:from-[#DC7CEF] [&:has(.ant-picker-focused)]:via-[#4495EB] [&:has(.ant-picker-focused)]:to-[#66CCE5]'>
                                        <div className='bg-white rounded-[9px] px-2 py-1'>
                                            <div className='text-[10px] font-medium text-[#414167]'>Select Date</div>
                                            <DatePicker.RangePicker
                                                className='w-full !border-0 !shadow-none !bg-transparent p-0 [&_.ant-picker-input_input::placeholder]:!text-[#414167] [&_.ant-picker-input_input]:!text-xs [&_.ant-picker-input_input]:!font-medium'
                                                onChange={(dates) => setDateRange(dates)}

                                                value={dateRange}
                                                showTime
                                                format="YYYY-MM-DD HH:mm"
                                                allowClear
                                                variant="borderless"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>


            {/* Active Users Bar */}
            {activeUsers.length > 0 && (
                <div className="px-4 py-2 border-b border-gray-100 bg-white flex items-center gap-2 "    >
                    {/* Online count */}
                    <span className="text-[14px] font-normal text-[#717196] flex-shrink-0">
                        {activeUsers.length} Online
                    </span>

                    {/* Overlapping Avatars */}
                    <div className="flex items-center">
                        {activeUsers.slice(0, 6).map((user, idx) => {
                            const fullName = user.name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'User';
                            const nameParts = fullName.split(' ').filter(Boolean);
                            const initials = nameParts.length >= 2
                                ? `${nameParts[0].charAt(0)}${nameParts[nameParts.length - 1].charAt(0)}`.toUpperCase()
                                : (nameParts[0]?.charAt(0) || '?').toUpperCase();

                            return (
                                <Tooltip
                                    key={user.user_id || idx}
                                    title={fullName}
                                    placement="top"
                                    mouseEnterDelay={0.3}
                                >
                                    <div
                                        className="relative flex-shrink-0 cursor-pointer hover:z-10 hover:scale-110 transition-transform"
                                        style={{ marginLeft: idx === 0 ? 0 : -6, zIndex: idx }}
                                    >
                                        <div
                                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-bold"
                                            style={{
                                                backgroundColor: getUserColor(fullName),
                                                boxShadow: '0 0 0 2px #4ade80, 0 0 0 3.5px white',
                                            }}
                                        >
                                            {user.profile_picture ? (
                                                <img
                                                    src={user.profile_picture}
                                                    alt={fullName}
                                                    className="w-full h-full rounded-full object-cover"
                                                />
                                            ) : (
                                                initials
                                            )}
                                        </div>
                                    </div>
                                </Tooltip>
                            );
                        })}

                        {activeUsers.length > 6 && (
                            <Tooltip title={`${activeUsers.length - 6} more online`} placement="top">
                                <div
                                    className="relative flex-shrink-0 w-6 h-6 rounded-full bg-[#E8E4FF] flex items-center justify-center text-[#7C3AED] text-[8px] font-bold cursor-pointer"
                                    style={{ marginLeft: -6, zIndex: 6, boxShadow: '0 0 0 2px #4ade80, 0 0 0 3.5px white' }}
                                >
                                    +{activeUsers.length - 6}
                                </div>
                            </Tooltip>
                        )}
                    </div>
                </div>
            )}

            {/* Messages Container Wrapper */}
            <div className="flex-1 relative overflow-hidden">
                {/* Background Watermark - Fixed in center */}
                {/* <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none z-0"
                >
                    <img
                        src={NiaFullMascot}
                        alt=""
                        className="w-80 h-80 object-contain opacity-10"
                        // style={{ transform: 'scaleX(-1)' }} // Mirror the mascot
                        aria-hidden="true"
                    />
                </div> */}

                {/* Scrollable Messages */}
                <div
                    ref={scrollContainerRef}
                    onScroll={handleScroll}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onWheel={handleWheel}
                    className="h-full overflow-y-auto overflow-x-hidden scrollbar-thin-light p-2 space-y-3 relative z-10"
                >
                    {/* Pull Indicator */}
                    <div
                        className="w-full flex items-center justify-center overflow-hidden transition-all duration-200 ease-out"
                        style={{ height: workspaceLiveModeConversationLoading ? '40px' : `${pullDistance}px`, opacity: pullDistance > 0 || workspaceLiveModeConversationLoading ? 1 : 0 }}
                    >
                        <div className="flex items-center gap-2 text-xs text-[#5C53C0] font-medium bg-[#F3F1FF] px-3 py-1.5 rounded-full">
                            {workspaceLiveModeConversationLoading ? (
                                <>
                                    <Loader2 size={12} className="animate-spin" />
                                    Loading history...
                                </>
                            ) : (
                                <>
                                    {pullDistance > 40 ? 'Release to load' : 'Pull down for history'}
                                </>
                            )}
                        </div>
                    </div>
                    {/* Loading State */}
                    {/* Loading State - Only show full loader if no messages */}
                    {workspaceLiveModeConversationLoading && allMessages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full gap-3">
                            <Loader2 className="w-6 h-6 text-[#5C53C0] animate-spin" />
                            <span className="text-sm text-[#717196]">Loading conversations...</span>
                        </div>
                    )}

                    {/* Error State */}
                    {workspaceLiveModeConversationError && !workspaceLiveModeConversationLoading && (
                        <div className="flex flex-col items-center justify-center h-full gap-2">
                            <div className="text-red-500 text-sm">Failed to load conversations</div>
                            <button
                                onClick={() => {
                                    if (currentActiveWorkspace?.id) {
                                        dispatch(fetchWorkspaceLiveModeConversation({
                                            workspaceId: currentActiveWorkspace.id,
                                            // agentId: currentActiveWorkspaceAgent.agent_id,
                                            size: 10,
                                            order: 'desc',
                                            cursor: null,
                                            append: false,
                                            userIds: selectedUserFilter,
                                            fromDate: dateRange ? dateRange[0].format('YYYY-MM-DD HH:mm:ss') : null,
                                            toDate: dateRange ? dateRange[1].format('YYYY-MM-DD HH:mm:ss') : null
                                        }));
                                    }
                                }}
                                className="text-[#5C53C0] text-sm underline hover:text-[#3E3696]"
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {/* Empty State */}
                    {!workspaceLiveModeConversationLoading && !workspaceLiveModeConversationError && allMessages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full gap-3">
                            <img src={NiaMascot_face} alt="Nia" className="w-12 h-12 opacity-50" />
                            <div className="text-center">
                                <div className="text-sm text-[#717196] font-medium">No conversations yet</div>
                                <div className="text-xs text-[#9A99AF] mt-1">
                                    {currentActiveWorkspace && currentActiveWorkspaceAgent
                                        ? "Start a conversation to see it here"
                                        : "Select a workspace and agent to view conversations"}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Messages */}
                    {/* Top Sentinel Removed - Using Pull Gesture instead */}

                    {/* Messages */}
                    {!workspaceLiveModeConversationError && allMessages.map((msg) => {
                        if (msg.activityType === 'agent_activity' && msg.details) {
                            return (
                                <div key={msg.id} className="flex flex-col items-center w-full my-1">
                                    <div className="flex items-start gap-2.5 bg-[#F3F1FF] border border-[#C8C3F0] rounded-2xl px-3.5 py-2.5 max-w-[90%] w-full">
                                        <div className="flex-shrink-0 mt-0.5">
                                            <img src={NiaMascot_face} alt="Nia" className="w-6 h-6 rounded-full" />
                                        </div>
                                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                            {msg.details.title && (
                                                <span className="text-xs font-semibold text-[#3C3394] leading-snug">{msg.details.title}</span>
                                            )}
                                            {msg.details.message && (
                                                <span className="text-[11px] text-[#585880] leading-snug">{msg.details.message}</span>
                                            )}
                                            {msg.entityType === 'DOCUMENT_LIST' && msg.entity?.documents?.length > 0 && (
                                                <div className="flex flex-col gap-1 mt-1.5">
                                                    {msg.entity.documents.map((doc, dIdx) => (
                                                        <div
                                                            key={doc.id || dIdx}
                                                            className="flex items-center gap-2 bg-white border border-[#C8C3F0] px-2.5 py-1.5 rounded-xl"
                                                        >
                                                            <button
                                                                type="button"
                                                                className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                                                                onClick={() => handleFileClick({ key: doc.file_url, file_name: doc.file_name })}
                                                                title="Click to view"
                                                            >
                                                                <svg width="10" height="13" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M2 20C1.45 20 0.979167 19.8042 0.5875 19.4125C0.195833 19.0208 0 18.55 0 18V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H9.175C9.44167 0 9.69583 0.05 9.9375 0.15C10.1792 0.25 10.3917 0.391667 10.575 0.575L15.425 5.425C15.6083 5.60833 15.75 5.82083 15.85 6.0625C15.95 6.30417 16 6.55833 16 6.825V18C16 18.55 15.8042 19.0208 15.4125 19.4125C15.0208 19.8042 14.55 20 14 20H2ZM9 6V2H2V18H14V7H10C9.71667 7 9.47917 6.90417 9.2875 6.7125C9.09583 6.52083 9 6.28333 9 6Z" fill="#585880" />
                                                                </svg>
                                                                <span className="text-[11px] font-medium text-[#2E2E49] truncate" title={doc.file_name}>{truncateMiddle(doc.file_name, 30) || 'file'}</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleFileClick({ key: doc.file_url, file_name: doc.file_name }, 'download')}
                                                                className="flex items-center justify-center text-[#5C53C0] hover:text-[#3C3394] transition flex-shrink-0"
                                                                title="Download"
                                                            >
                                                                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M8 11.575C7.86667 11.575 7.74167 11.5542 7.625 11.5125C7.50833 11.4708 7.4 11.4 7.3 11.3L3.7 7.7C3.5 7.5 3.40417 7.26667 3.4125 7C3.42083 6.73333 3.51667 6.5 3.7 6.3C3.9 6.1 4.1375 5.99583 4.4125 5.9875C4.6875 5.97917 4.925 6.075 5.125 6.275L7 8.15V1C7 0.716667 7.09583 0.479167 7.2875 0.2875C7.47917 0.0958333 7.71667 0 8 0C8.28333 0 8.52083 0.0958333 8.7125 0.2875C8.90417 0.479167 9 0.716667 9 1V8.15L10.875 6.275C11.075 6.075 11.3125 5.97917 11.5875 5.9875C11.8625 5.99583 12.1 6.1 12.3 6.3C12.4833 6.5 12.5792 6.73333 12.5875 7C12.5958 7.26667 12.5 7.5 12.3 7.7L8.7 11.3C8.6 11.4 8.49167 11.4708 8.375 11.5125C8.25833 11.5542 8.13333 11.575 8 11.575ZM2 16C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V12C0 11.7167 0.0958333 11.4792 0.2875 11.2875C0.479167 11.0958 0.716667 11 1 11C1.28333 11 1.52083 11.0958 1.7125 11.2875C1.90417 11.4792 2 11.7167 2 12V14H14V12C14 11.7167 14.0958 11.4792 14.2875 11.2875C14.4792 11.0958 14.7167 11 15 11C15.2833 11 15.5208 11.0958 15.7125 11.2875C15.9042 11.4792 16 11.7167 16 12V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2Z" fill="#3C3394" />
                                                                </svg>
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            <span className="text-[9px] text-[#9A99AF] mt-0.5">{formatTime(msg.timestamp)}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        }

                        const isBot = msg.sender === 'bot' || msg.sender === 'assistant';
                        const isUser = msg.sender === 'user';

                        // Use user?.name from API response
                        const userName = msg.user?.name ?? 'User';
                        // Generate initials from full name (e.g., "Tarun Jaiswal" -> "TJ")
                        const nameParts = (msg.user?.name ?? '').split(' ');
                        const initials = nameParts.length >= 2
                            ? `${nameParts[0].charAt(0)}${nameParts[nameParts.length - 1].charAt(0)}`.toUpperCase()
                            : (nameParts[0]?.charAt(0) ?? '?').toUpperCase();

                        return (
                            <div key={msg.id} className={`flex flex-col w-full ${isBot ? 'items-start' : 'items-end'}`}>
                                {/* Sender Name & Time */}
                                <div className={`text-[10px] text-[#717196] flex items-center gap-1 mb-1`}>
                                    <span className="font-medium">{isBot ? 'NIA' : userName}</span>
                                    <span className=" font-normal">{formatTime(msg.timestamp)}</span>
                                </div>

                                {/* Avatar + Bubble row */}
                                <div className={`flex w-full ${isBot ? 'justify-start' : 'justify-end'}`}>
                                    {/* Bot Avatar with Tooltip */}
                                    {isBot && (
                                        <Tooltip
                                            title="NIA"
                                            placement="right"
                                            mouseEnterDelay={0.3}
                                            rootClassName="nia-tooltip"
                                        >
                                            <img
                                                src={NiaMascot_face}
                                                alt="Nia"
                                                className="w-8 h-8 rounded-full flex-shrink-0 mt-0 mr-2 cursor-pointer"
                                            />
                                        </Tooltip>
                                    )}

                                    {/* Message Content Container */}
                                    <div className={`flex flex-col space-y-1 max-w-[80%] ${isBot ? 'items-start' : 'items-end'}`}>

                                        {/* Attached Files (for user messages) */}
                                        {isUser && msg.files && msg.files.length > 0 && (
                                            <div className="flex flex-col gap-1.5">
                                                {msg.files.map((file, fIdx) => (
                                                    <button
                                                        type="button"
                                                        key={file.file_url || file.file_name || fIdx}
                                                        className="flex items-center gap-2.5 bg-[#EAE8FF] px-3 py-2.5 rounded-2xl text-sm font-semibold text-[#26215B] cursor-pointer hover:bg-[#E4E0FF] transition-colors max-w-xs"
                                                        onClick={() => handleFileClick(file)}
                                                        title={file.file_url ? 'Click to view file' : file.file_name}
                                                    >
                                                        <svg width="9" height="15" viewBox="0 0 13 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                            <path d="M12.5 13.75C12.5 15.4833 11.8917 16.9583 10.675 18.175C9.45833 19.3917 7.98333 20 6.25 20C4.51667 20 3.04167 19.3917 1.825 18.175C0.608333 16.9583 0 15.4833 0 13.75V4.5C0 3.25 0.4375 2.1875 1.3125 1.3125C2.1875 0.4375 3.25 0 4.5 0C5.75 0 6.8125 0.4375 7.6875 1.3125C8.5625 2.1875 9 3.25 9 4.5V13.25C9 14.0167 8.73333 14.6667 8.2 15.2C7.66667 15.7333 7.01667 16 6.25 16C5.48333 16 4.83333 15.7333 4.3 15.2C3.76667 14.6667 3.5 14.0167 3.5 13.25V5C3.5 4.71667 3.59583 4.47917 3.7875 4.2875C3.97917 4.09583 4.21667 4 4.5 4C4.78333 4 5.02083 4.09583 5.2125 4.2875C5.40417 4.47917 5.5 4.71667 5.5 5V13.25C5.5 13.4667 5.57083 13.6458 5.7125 13.7875C5.85417 13.9292 6.03333 14 6.25 14C6.46667 14 6.64583 13.9292 6.7875 13.7875C6.92917 13.6458 7 13.4667 7 13.25V4.5C6.98333 3.8 6.7375 3.20833 6.2625 2.725C5.7875 2.24167 5.2 2 4.5 2C3.8 2 3.20833 2.24167 2.725 2.725C2.24167 3.20833 2 3.8 2 4.5V13.75C1.98333 14.9333 2.39167 15.9375 3.225 16.7625C4.05833 17.5875 5.06667 18 6.25 18C7.41667 18 8.40833 17.5875 9.225 16.7625C10.0417 15.9375 10.4667 14.9333 10.5 13.75V5C10.5 4.71667 10.5958 4.47917 10.7875 4.2875C10.9792 4.09583 11.2167 4 11.5 4C11.7833 4 12.0208 4.09583 12.2125 4.2875C12.4042 4.47917 12.5 4.71667 12.5 5V13.75Z" fill="#3C3394" />
                                                        </svg>
                                                        <span className="text-xs font-semibold text-[#2E2E49] flex-1" title={file.file_name || 'file'}>
                                                            {truncateMiddle(file.file_name) || 'file'}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Message Bubble - Match ChatComponent/WorkspaceChatbot styling */}
                                        <div
                                            className={`px-3 py-2 max-w-[100%] text-sm rounded-2xl break-normal whitespace-pre-wrap leading-relaxed ${isBot
                                                ? 'bg-white text-gray-800 border border-[#DEE4EE]'
                                                : 'bg-[#EAE8FF] text-[#26215B] '
                                                }`}
                                        >
                                            {isBot ? (
                                                <div className="prose prose-sm max-w-none">
                                                    <MarkdownRenderer text={msg.text || ''} />
                                                </div>
                                            ) : (
                                                <span>{msg.text || ''}</span>
                                            )}
                                        </div>

                                        {/* Bot Response Files */}
                                        {isBot && msg.files && msg.files.length > 0 && (
                                            <div className="flex flex-col gap-1.5 mt-1">
                                                {msg.files.map((file, fIdx) => (
                                                    <div
                                                        key={file.id ?? file.file_url ?? file.file_name ?? fIdx}
                                                        className="flex items-center gap-2.5 bg-[#FFFFFF] border border-[#DEE4EE] px-3 py-2.5 rounded-2xl max-w-xs"
                                                    >
                                                        <button
                                                            type="button"
                                                            className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                                                            onClick={() => handleFileClick(file)}
                                                            title="Click to view file"
                                                        >
                                                            <svg width="12" height="18" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                <path d="M2 20C1.45 20 0.979167 19.8042 0.5875 19.4125C0.195833 19.0208 0 18.55 0 18V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H9.175C9.44167 0 9.69583 0.05 9.9375 0.15C10.1792 0.25 10.3917 0.391667 10.575 0.575L15.425 5.425C15.6083 5.60833 15.75 5.82083 15.85 6.0625C15.95 6.30417 16 6.55833 16 6.825V18C16 18.55 15.8042 19.0208 15.4125 19.4125C15.0208 19.8042 14.55 20 14 20H2ZM9 6V2H2V18H14V7H10C9.71667 7 9.47917 6.90417 9.2875 6.7125C9.09583 6.52083 9 6.28333 9 6Z" fill="#585880" />
                                                            </svg>
                                                            <span className="text-xs font-semibold text-[#2E2E49]" title={file.file_name || 'file'}>
                                                                {truncateMiddle(file.file_name) || 'file'}
                                                            </span>
                                                        </button>
                                                        {file.file_url && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleFileClick(file, 'download')}
                                                                className="flex items-center justify-center text-[#5C53C0] hover:text-[#3C3394] transition flex-shrink-0"
                                                                title="Download File"
                                                            >
                                                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M8 11.575C7.86667 11.575 7.74167 11.5542 7.625 11.5125C7.50833 11.4708 7.4 11.4 7.3 11.3L3.7 7.7C3.5 7.5 3.40417 7.26667 3.4125 7C3.42083 6.73333 3.51667 6.5 3.7 6.3C3.9 6.1 4.1375 5.99583 4.4125 5.9875C4.6875 5.97917 4.925 6.075 5.125 6.275L7 8.15V1C7 0.716667 7.09583 0.479167 7.2875 0.2875C7.47917 0.0958333 7.71667 0 8 0C8.28333 0 8.52083 0.0958333 8.7125 0.2875C8.90417 0.479167 9 0.716667 9 1V8.15L10.875 6.275C11.075 6.075 11.3125 5.97917 11.5875 5.9875C11.8625 5.99583 12.1 6.1 12.3 6.3C12.4833 6.5 12.5792 6.73333 12.5875 7C12.5958 7.26667 12.5 7.5 12.3 7.7L8.7 11.3C8.6 11.4 8.49167 11.4708 8.375 11.5125C8.25833 11.5542 8.13333 11.575 8 11.575ZM2 16C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V12C0 11.7167 0.0958333 11.4792 0.2875 11.2875C0.479167 11.0958 0.716667 11 1 11C1.28333 11 1.52083 11.0958 1.7125 11.2875C1.90417 11.4792 2 11.7167 2 12V14H14V12C14 11.7167 14.0958 11.4792 14.2875 11.2875C14.4792 11.0958 14.7167 11 15 11C15.2833 11 15.5208 11.0958 15.7125 11.2875C15.9042 11.4792 16 11.7167 16 12V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2Z" fill="#3C3394" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* User Avatar with Initials */}
                                    {isUser && (
                                        <Tooltip
                                            title={userName}
                                            placement="left"
                                            mouseEnterDelay={0.3}
                                        >
                                            <div
                                                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-semibold flex-shrink-0 mt-0 ml-2 cursor-pointer"
                                                style={{ backgroundColor: getUserColor(userName) }}
                                            >
                                                {initials}
                                            </div>
                                        </Tooltip>
                                    )}
                                </div>{/* end Avatar + Bubble row */}
                            </div>
                        );
                    })}



                    <div ref={messagesEndRef} />

                    {/* Scroll to Bottom / New Messages Button */}
                    {!isAtBottom && unreadCount > 0 && (
                        <div className="sticky bottom-4 w-full flex justify-center pointer-events-none">
                            <button
                                type="button"
                                onClick={scrollToBottom}
                                className="pointer-events-auto bg-[#3E3696] text-white rounded-full px-4 py-2 shadow-lg hover:bg-[#2e2870] transition-all flex items-center gap-2 text-xs font-medium animate-in fade-in slide-in-from-bottom-2"
                            >
                                <span className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-[10px] font-bold">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                                <span>New messages</span>
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M19 12l-7 7-7-7" /></svg>
                            </button>
                        </div>
                    )}
                </div>

                {/* Scroll Navigation Arrows */}
                {(showUpArrow || showDownArrow) && (
                    <div className='absolute right-4 bottom-5 flex flex-col space-y-2 z-20 pointer-events-auto'>
                        {showUpArrow && (
                            <Tooltip title="Scroll to top" placement="left">
                                <button
                                    onClick={scrollToTop}
                                    className='bg-[#5C53C0] backdrop-blur-sm border border-[#5C53C0] rounded-full p-1.5 shadow-lg hover:bg-[#4a42a0] hover:shadow-xl transition-all duration-200 text-white'
                                >
                                    <ChevronUp size={14} />
                                </button>
                            </Tooltip>
                        )}
                        {showDownArrow && (
                            <Tooltip title="Scroll to bottom" placement="left">
                                <button
                                    onClick={scrollToBottom}
                                    className='bg-[#5C53C0] backdrop-blur-sm border border-[#5C53C0] rounded-full p-1.5 shadow-lg hover:bg-[#4a42a0] hover:shadow-xl transition-all duration-200 text-white'
                                >
                                    <ChevronDown size={14} />
                                </button>
                            </Tooltip>
                        )}
                    </div>
                )}
                {/* End Scrollable Messages */}
            </div>
            {/* End Messages Container Wrapper */}

            {/* Read-only Footer */}
            <div className="px-3 py-2 border-t border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                {/* Typing Indicator */}
                {typingUsers.length > 0 && (
                    <div className="flex items-center gap-2 mb-2 py-1.5 px-2 bg-[#F3F1FF] rounded-lg">
                        <div className="flex -space-x-1">
                            {typingUsers.slice(0, 3).map((user, idx) => {
                                const nameParts = (user.name || '').split(' ').filter(Boolean);
                                const initials = nameParts.length >= 2
                                    ? `${nameParts[0].charAt(0)}${nameParts[nameParts.length - 1].charAt(0)}`.toUpperCase()
                                    : (nameParts[0]?.charAt(0) || '?').toUpperCase();
                                return (
                                    <div
                                        key={user.user_id || idx}
                                        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-medium ring-2 ring-white"
                                        style={{ backgroundColor: getUserColor(user.name) }}
                                        title={user.name}
                                    >
                                        {initials}
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex items-center gap-1">
                            <span className="text-[10px] text-[#5C53C0] font-medium">
                                {typingUsers.length === 1 && `${typingUsers[0].name} is typing`}
                                {typingUsers.length === 2 && `${typingUsers[0].name} and ${typingUsers[1].name} are typing`}
                                {typingUsers.length > 2 && `${typingUsers[0].name} and ${typingUsers.length - 1} others are typing`}
                            </span>
                            <div className="flex gap-0.5">
                                <span className="w-1 h-1 bg-[#5C53C0] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <span className="w-1 h-1 bg-[#5C53C0] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <span className="w-1 h-1 bg-[#5C53C0] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </div>
                    </div>
                )}

                {/* Read-only Notice */}
                <div className="flex items-center justify-center gap-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-[10px] text-[#717196]">
                        Read-only • Viewing live workspace conversations
                    </span>
                </div>
            </div>
        </div>
    );
};

export default LiveMode;
