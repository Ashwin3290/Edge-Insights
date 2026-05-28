import React, { useState } from "react";
import PropTypes from "prop-types";
import { Button, Modal, Tooltip, Badge } from "antd";
import { Bell } from "lucide-react";
import { useDispatch, useSelector } from 'react-redux';
import MarkdownRenderer from "../chats/components/util/MarkdownRenderer";
import {
    markAgentResponseRead,
    markAgentEventRead,
    clearAgentResponses,
    clearAgentEvents
} from "../../../redux/features/notifications/notificationsSlice";

const SCROLLABLE_THRESHOLD = 5;

const EmptyNotifications = () => (
    <div className="flex flex-col items-center justify-center py-6">
        <img
            src="https://cdn-icons-png.flaticon.com/512/5956/5956467.png"
            alt="No notifications"
            className="w-12 h-12 mb-3 opacity-60"
        />
        <p className="text-gray-500 text-base">No notifications yet.</p>
    </div>
);

const NotificationList = ({ notifications, loading, isAgentResponse, dispatch }) => {
    if (loading) return <EmptyNotifications />;
    if (notifications.length > 0) {
        const handleClick = (notifId) => {
            if (isAgentResponse) {
                dispatch(markAgentResponseRead(notifId));
            } else {
                dispatch(markAgentEventRead(notifId));
            }
        };
        return (
            <ul
                className={
                    notifications.length > SCROLLABLE_THRESHOLD
                        ? "space-y-4 max-h-[260px] mt-3 overflow-y-auto pr-4 notification-list-scrollable"
                        : "space-y-4"
                }
            >
                {notifications.map((notif) => (
                    <li key={notif.id}>
                        <button
                            type="button"
                            className={`flex flex-col space-y-1 w-full text-left bg-transparent border-none p-0 ${notif.read ? "" : "font-semibold"}`}
                            onClick={() => handleClick(notif.id)}
                        >
                            <div className="flex flex-col">
                                <span className="text-[10px] text-gray-800">
                                    {isAgentResponse
                                        ? (
                                            <MarkdownRenderer
                                                text={
                                                    notif?.response?.content
                                                    ?? notif?.data?.messages?.[1]?.content
                                                    ?? notif?.data?.messages?.[0]?.content
                                                    ?? notif?.message
                                                }
                                            />
                                        )
                                        : (notif.message || notif?.response?.content)
                                    }
                                </span>
                                <span className="text-xs text-gray-500">{notif.sent_at}</span>
                            </div>
                            {!notif.read && (
                                <span className="w-2 h-2 rounded-full bg-red-500 inline-block" title="Unread"></span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>
        );
    }
    return <EmptyNotifications />;
};

NotificationList.propTypes = {
    notifications: PropTypes.array.isRequired,
    loading: PropTypes.bool,
    isAgentResponse: PropTypes.bool,
    dispatch: PropTypes.func.isRequired,
};

const Notification = () => {
    const dispatch = useDispatch();
    const agentResponseNotifications = useSelector(state => state.notifications.agentResponses);
    const agentEventNotifications = useSelector(state => state.notifications.agentEvents);
    const loadingResponse = useSelector(state => state.notifications.loadingResponse);
    const loadingEvent = useSelector(state => state.notifications.loadingEvent);

    const [isAgentResponseModalOpen, setIsAgentResponseModalOpen] = useState(false);
    const [isAgentEventModalOpen, setIsAgentEventModalOpen] = useState(false);

    const unreadResponseCount = agentResponseNotifications.filter(n => !n.read).length;
    const unreadEventCount = agentEventNotifications.filter(n => !n.read).length;

    const closeAgentResponseModal = () => setIsAgentResponseModalOpen(false);
    const closeAgentEventModal = () => setIsAgentEventModalOpen(false);

    return (
        <>
            {/* Agent Event Bell */}
            <Tooltip placement="topRight" title="Agent Events ">
                <button
                    type="button"
                    onClick={() => setIsAgentEventModalOpen(true)}
                    aria-label="Agent Events"
                    className="fixed top-4 right-24 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-pink-600 to-purple-500 text-white shadow-2xl outline-none transition-all duration-300 focus-visible:ring-4 focus-visible:ring-orange-300 z-50"
                >
                    <Bell className="h-5 w-5" />
                    <Badge
                        count={unreadEventCount}
                        size="small"
                        offset={[-4, 4]}
                        style={{
                            backgroundColor: "#ff4d4f",
                            boxShadow: "0 0 0 1px white",
                        }}
                        className=" absolute -top-3 -right-2 animate-pulse"
                    ></Badge>
                </button>
            </Tooltip>

            {/* Agent Response Bell */}
            <Tooltip placement="topRight" title="Agent Responses">
                <button
                    type="button"
                    onClick={() => setIsAgentResponseModalOpen(true)}
                    aria-label="Agent Responses"
                    className="fixed top-4 right-[138px] flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-green-500 text-white shadow-2xl outline-none transition-all duration-300 focus-visible:ring-4 focus-visible:ring-green-300 z-50"
                >
                    <Bell className="h-5 w-5" />
                    <Badge
                        count={unreadResponseCount}
                        size="small"
                        offset={[-4, 4]}
                        style={{
                            backgroundColor: "#52c41a",
                            boxShadow: "0 0 0 1px white",
                        }}
                        className=" text-green-500 absolute -top-3 -right-2 animate-pulse"
                    ></Badge>
                </button>
            </Tooltip>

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
                    <Button
                        key="close"
                        onClick={closeAgentResponseModal}
                        className="!px-3 !py-1 !h-8 !text-sm !border-gray-300 !text-gray-700 hover:!border-gray-400 hover:!text-gray-800 transition-all duration-300"
                    >
                        Close
                    </Button>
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
                <NotificationList notifications={agentResponseNotifications} loading={loadingResponse} isAgentResponse={true} dispatch={dispatch} />
                <div className="flex justify-between mt-2 mb-0">
                    <Button
                        size="small"
                        onClick={() => dispatch(clearAgentResponses())}
                        className="!px-2 !py-1 !h-6 !text-xs !border-gray-300 !text-gray-700"
                    >
                        Clear All
                    </Button>
                </div>
            </Modal>

            {/* Agent Event Modal */}
            <Modal
                title={
                    <div className="flex items-center gap-2">
                        <span className="text-2xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
                            Agent Events
                        </span>
                    </div>
                }
                open={isAgentEventModalOpen}
                onCancel={closeAgentEventModal}
                closable={false}
                footer={
                    <Button
                        key="close"
                        onClick={closeAgentEventModal}
                        className="!px-3 !py-1 !h-8 !text-sm !border-gray-300 !text-gray-700 hover:!border-gray-400 hover:!text-gray-800 transition-all duration-300"
                    >
                        Close
                    </Button>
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
                <NotificationList notifications={agentEventNotifications} loading={loadingEvent} isAgentResponse={false} dispatch={dispatch} />
                <div className="flex justify-between mt-2 mb-0">
                    <Button
                        size="small"
                        onClick={() => dispatch(clearAgentEvents())}
                        className="!px-2 !py-1 !h-6 !text-xs !border-gray-300 !text-gray-700"
                    >
                        Clear All
                    </Button>
                </div>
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

export default Notification;



import { eventChannel } from 'redux-saga';
import { put, take, call, takeLatest, cancelled } from 'redux-saga/effects';
import {
    addAgentResponse,
    addAgentEvent,
    setNotificationError,
    fetchAgentNotifications,
} from './notificationsSlice';
import { URL } from "../../../util/constants";

// Create eventChannel for SSE
function createSSEChannel(userId) {
    return eventChannel(emitter => {
        const url = `${URL}/stream/${userId}`;
        const eventSource = new globalThis.EventSource(url);

        eventSource.onmessage = function (event) {
            try {
                const data = JSON.parse(event.data);
                emitter(data);
            } catch (e) {
                emitter(new Error(e));
            }
        };

        eventSource.onerror = function (error) {
            emitter(new Error(error));
        };

        // Unsubscribe
        return () => {
            eventSource.close();
        };
    });
}

function* notificationSSEWorker() {
    try {
        const userId = localStorage.getItem("user_id");
        if (!userId) return;

        const channel = yield call(createSSEChannel, userId);

        try {
            while (true) {
                const notif = yield take(channel);
                if (notif instanceof Error) {
                    yield put(setNotificationError(notif.message || "Streaming failed"));
                } else if (notif.type === "agent-response") {
                    yield put(addAgentResponse(notif));
                } else if (notif.type === "agent-event") {
                    yield put(addAgentEvent(notif));
                }
            }
        } finally {
            if (yield cancelled()) {
                channel.close();
            }
        }
    } catch (error) {
        yield put(setNotificationError(error.message));
    }
}

export function* watchNotificationSSE() {
    yield takeLatest(fetchAgentNotifications.type, notificationSSEWorker);
}
