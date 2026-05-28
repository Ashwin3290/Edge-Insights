import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Button, Modal } from "antd";
import { useDispatch, useSelector } from 'react-redux';
import MarkdownRenderer from "../chats/components/utils/MarkdownRenderer";
import {
    markAgentResponseRead,
    markAgentEventRead,
    clearAgentResponses,
    clearAgentEvents
} from "../../redux/features/notifications/notificationsSlice";
import { setCurrentActiveAgent, setCurrentActiveSession, setCurrentActiveTeams } from "../../redux/features/chat/chatSlice";
import { getConverstionsBySessionId } from "../../redux/features/chat/chatActions";
import { fetchAllActualNotifications } from "../../redux/features/notifications/notificationsSaga";
import { useNiaNotification } from "../../context/NotificationContext";

const SCROLLABLE_THRESHOLD = 5;

const NotificationItem = ({ notif, isAgentResponse, dispatch }) => {
    const handleRead = () => {
        if (isAgentResponse) {
            dispatch(markAgentResponseRead(notif.id));
        } else {
            dispatch(markAgentEventRead(notif.id));
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleRead();
        }
    };

    const unreadBorderClass = isAgentResponse
        ? "font-semibold border-l-4 border-blue-400"
        : "font-semibold border-l-4 border-yellow-400";

    const unreadDotClass = isAgentResponse
        ? "bg-blue-400 group-hover:bg-blue-600"
        : "bg-yellow-400 group-hover:bg-yellow-600";

    return (
        <li>
            <button
                type="button"
                className={`group flex flex-col space-y-1 cursor-pointer bg-white rounded-lg shadow-sm border border-gray-200 hover:bg-gray-50 transition p-3 w-full text-left ${notif.read ? "" : unreadBorderClass}`}
                onClick={handleRead}
                onKeyDown={handleKeyDown}
            >
                <div className="flex flex-col gap-1">
                    <span className="text-sm text-gray-800 break-words">
                        {isAgentResponse ? (
                            <MarkdownRenderer
                                text={
                                    notif?.response?.content
                                    ?? notif?.data?.messages?.[1]?.content
                                    ?? notif?.data?.messages?.[0]?.content
                                    ?? notif?.message
                                }
                            />
                        ) : (notif.message || notif?.response?.content)}
                    </span>
                    <span className="text-xs text-gray-500">
                        {new Date(notif.timestamp).toLocaleString()}
                    </span>
                </div>
                {notif.read ? null : (
                    <span
                        className={`w-2 h-2 rounded-full ${unreadDotClass} inline-block self-end transition`}
                        title="Unread"
                    />
                )}
            </button>
        </li>
    );
};

NotificationItem.propTypes = {
    notif: PropTypes.object.isRequired,
    isAgentResponse: PropTypes.bool,
    dispatch: PropTypes.func.isRequired,
};

const NotificationList = ({ notifications = [], loading, isAgentResponse }) => {
    const dispatch = useDispatch();

    // Sort notifications by sent_at descending (latest first)
    const sortedNotifications = notifications
        .slice()
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-6">
                <img
                    src="https://cdn-icons-png.flaticon.com/512/5956/5956467.png"
                    alt="Loading notifications"
                    className="w-12 h-12 mb-3 opacity-60"
                />
                <p className="text-gray-500 text-base">Loading notifications...</p>
            </div>
        );
    }

    if (!sortedNotifications.length) {
        return (
            <div className="flex flex-col items-center justify-center py-6">
                <img
                    src="https://cdn-icons-png.flaticon.com/512/5956/5956467.png"
                    alt="No notifications"
                    className="w-12 h-12 mb-3 opacity-60"
                />
                <p className="text-gray-500 text-base">No notifications yet.</p>
            </div>
        );
    }

    const listClass = sortedNotifications.length > SCROLLABLE_THRESHOLD
        ? "space-y-4 max-h-[260px] mt-3 overflow-y-auto pr-4 notification-list-scrollable"
        : "space-y-4 mt-3";

    return (
        <ul className={listClass} aria-label="Notification list">
            {sortedNotifications.map((notif) => (
                <NotificationItem
                    key={notif.id}
                    notif={notif}
                    isAgentResponse={isAgentResponse}
                    dispatch={dispatch}
                />
            ))}
        </ul>
    );
};

const Notification = () => {
    const dispatch = useDispatch();
    const { notify, close } = useNiaNotification();
    const agentResponseNotifications = useSelector(state => state.notifications.agentResponses.data);
    const agentEventNotifications = useSelector(state => state.notifications.agentEvents.data);
    const loadingResponse = useSelector(state => state.notifications.agentResponses.loading);
    const loadingEvent = useSelector(state => state.notifications.agentEvents.loading);

    const [isAgentResponseModalOpen, setIsAgentResponseModalOpen] = useState(false);
    const [isAgentEventModalOpen, setIsAgentEventModalOpen] = useState(false);

    const closeAgentResponseModal = () => setIsAgentResponseModalOpen(false);
    const closeAgentEventModal = () => setIsAgentEventModalOpen(false);

    const prevAgentResponseCount = useRef(agentResponseNotifications.length);

    useEffect(() => {
        if (agentResponseNotifications.length > prevAgentResponseCount.current) {
            // Get the latest notification
            const latest = agentResponseNotifications[0]; // since you sort by latest first
            dispatch(fetchAllActualNotifications());
            if (latest && !latest.read) {
                // Move the session handling logic into a function to reuse it in notification button click
                const handleGoToSession = () => {
                    dispatch(getConverstionsBySessionId(latest?.data?.session_id))
                        .then((result) => {
                            dispatch(setCurrentActiveSession(result?.payload?.data?.data));
                            dispatch(setCurrentActiveAgent(result?.payload?.data?.data?.agent));
                            dispatch(setCurrentActiveTeams(result?.payload?.data?.data?.team));
                        })
                        .catch((error) => {
                            console.error("Error fetching conversations:", error);
                        });
                };

                const isAsyncOrInfo = (
                    latest?.agentType === "ASYNC_PROCESSING_AGENT" ||
                    latest?.type === "user-info" ||
                    latest?.type === "broadcast"
                );

                if (isAsyncOrInfo) {
                    const uniqueKey = `agent_resp_${latest.id || Date.now()}`;

                    notify({
                        title: latest?.title || "Your query has a response.",
                        description: latest?.message,
                        placement: "topRight",
                        duration: 15,
                        key: uniqueKey,
                        btn: (
                            <Button
                                type="primary"
                                size="small"
                                onClick={() => {
                                    handleGoToSession();
                                    close(uniqueKey);
                                }}
                            >
                                Go to session
                            </Button>
                        ),
                        onClick: () => {
                            handleGoToSession();
                            close(uniqueKey);
                        }
                    });
                }
            }
        }
        prevAgentResponseCount.current = agentResponseNotifications.length;
    }, [agentResponseNotifications]);

    return (
        <>
            {/* Agent Response Modal */}
            <Modal
                title={
                    <div className="flex items-center gap-2">
                        <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-green-600 bg-clip-text text-transparent">
                            Agent Responses
                        </span>
                    </div>
                }
                open={isAgentResponseModalOpen}
                onCancel={closeAgentResponseModal}
                closable={false}
                footer={
                    <div className="flex gap-2 justify-between">
                        <Button
                            size="small"
                            onClick={() => dispatch(clearAgentResponses())}
                            className="!px-2 !py-1 !h-6 !text-xs !border-gray-300 !text-gray-700"
                            disabled={agentResponseNotifications.length === 0}
                            danger
                        >
                            Clear All
                        </Button>
                        <Button
                            key="close"
                            onClick={closeAgentResponseModal}
                            className="!px-3 !py-1 !h-8 !text-sm !border-gray-300 !text-gray-700 hover:!border-gray-400 hover:!text-gray-800 transition-all duration-300"
                        >
                            Close
                        </Button>
                    </div>
                }
                width={400}
                centered
                maskClosable={true}
                className="notification-modal"
                styles={{
                    body: {
                        padding: "0 16px 16px 16px",
                        overflowY: "auto"
                    }
                }}
                style={{ borderRadius: "12px" }}
            >
                <NotificationList notifications={agentResponseNotifications} loading={loadingResponse} isAgentResponse={true} />
            </Modal>

            {/* Agent Event Modal (yellow themed) */}
            <Modal
                title={
                    <div className="flex items-center gap-2">
                        <span className="text-2xl font-bold bg-gradient-to-r from-yellow-600 to-orange-400 bg-clip-text text-transparent">
                            Agent Events
                        </span>
                    </div>
                }
                open={isAgentEventModalOpen}
                onCancel={closeAgentEventModal}
                closable={false}
                footer={
                    <div className="flex gap-2 justify-between">
                        <Button
                            size="small"
                            onClick={() => dispatch(clearAgentEvents())}
                            className="!px-2 !py-1 !h-6 !text-xs !border-gray-300 !text-gray-700"
                            disabled={agentEventNotifications.length === 0}
                            danger
                        >
                            Clear All
                        </Button>
                        <Button
                            key="close"
                            onClick={closeAgentEventModal}
                            className="!px-3 !py-1 !h-8 !text-sm !border-gray-300 !text-gray-700 hover:!border-gray-400 hover:!text-gray-800 transition-all duration-300"
                        >
                            Close
                        </Button>
                    </div>
                }
                width={400}
                centered
                maskClosable={true}
                className="notification-modal"
                styles={{
                    body: {
                        padding: "0 16px 16px 16px",
                        overflowY: "auto"
                    }
                }}
                style={{ borderRadius: "12px" }}
            >
                <NotificationList notifications={agentEventNotifications} loading={loadingEvent} isAgentResponse={false} />
            </Modal>

            <style>{`
                .notification-modal .ant-modal-content {
                    border-radius: 12px !important;
                    overflow: hidden;
                    box-shadow: 0 12px 36px -8px rgba(0, 0, 0, 0.12) !important;
                }
                .notification-modal .ant-modal-header {
                    border-bottom: 1px solid #e5e7eb !important;
                    padding: 16px !important;
                    background: linear-gradient(135deg, #ffe6f0 0%, #f3e8ff 100%) !important;
                }
                .notification-modal .ant-modal-footer {
                    border-top: 1px solid #e5e7eb !important;
                    padding: 10px 16px !important;
                    background: #ffe6f0 !important;
                }
                .notification-list-scrollable::-webkit-scrollbar {
                    width: 4px;
                    background: transparent;
                }
                .notification-list-scrollable::-webkit-scrollbar-thumb {
                    background: #a0aec0;
                    border-radius: 4px;
                }
                .notification-list-scrollable {
                    scrollbar-width: thin;
                    scrollbar-color: #a0aec0 transparent;
                }
            `}</style>
        </>
    );
};

NotificationList.propTypes = {
  notifications: PropTypes.array,
  loading: PropTypes.bool,
  isAgentResponse: PropTypes.bool,
};

export default Notification;
