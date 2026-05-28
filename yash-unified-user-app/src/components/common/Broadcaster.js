import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Button, message, Tooltip } from 'antd';
import { DownloadOutlined, EyeOutlined, CloseOutlined } from '@ant-design/icons';
import { dismissNotification } from '../../redux/features/notifications/notificationsSaga';
import { useNiaNotification } from '../../context/NotificationContext';
import { useDispatch, useSelector } from 'react-redux';
import { removeBroadcast } from '../../redux/features/notifications/notificationsSlice';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { postService } from '../../Services';
import { URL } from '../../utils/constants';

const NOTIFICATION_STYLE = `
    .ant-notification-notice {
        border-radius: 12px !important;
        padding: 16px 20px !important;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05) !important;
        border: 1px solid #F1F5F9 !important;
    }
    .ant-notification-notice-message {
        margin-bottom: 4px !important;
        margin-left: 12px !important;
    }
    .ant-notification-notice-description {
        margin-left: 12px !important;
    }
    .ant-notification-notice-close {
        top: 12px !important;
        right: 12px !important;
        color: #94A3B8 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: auto !important;
        height: auto !important;
        padding: 4px 6px !important;
    }
    .ant-notification-notice-close:hover {
        color: #64748B !important;
    }
    .ant-notification-notice-with-icon .ant-notification-notice-message,
    .ant-notification-notice-with-icon .ant-notification-notice-description {
        margin-left: 36px !important;
    }
    .ant-notification-notice-icon {
        font-size: 22px !important;
    }
`;

const MarkdownStrong = ({ node: _node, ...props }) => <span className="font-bold text-slate-700" {...props} />;
MarkdownStrong.propTypes = { node: PropTypes.object };

const MarkdownLink = ({ node: _node, ...props }) => <a className="text-indigo-600 hover:underline" target="_blank" rel="noopener noreferrer" {...props} />;
MarkdownLink.propTypes = { node: PropTypes.object };

const MARKDOWN_COMPONENTS = { p: 'span', strong: MarkdownStrong, a: MarkdownLink };

const BroadcastMarkdown = ({ text }) => (
    <div className="mt-1">
        <div className="text-[12px] text-slate-600 leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                {text}
            </ReactMarkdown>
        </div>
    </div>
);

BroadcastMarkdown.propTypes = {
    text: PropTypes.string,
};

const NotificationCloseIcon = () => (
    <div className="flex items-center gap-1 text-[#94A3B8] hover:text-[#64748B] transition-colors mt-0.5" title="Close Notification">
        <CloseOutlined style={{ fontSize: '14px' }} />
    </div>
);

function truncateLabel(label, maxLen = 20) {
    if (!label) return null;
    return label.length > maxLen ? `${label.substring(0, maxLen)}...` : label;
}

function buildNotificationBtn({ notif, ignoreButton, handleAttachmentClick }) {
    if (notif.attachments?.length > 0) {
        const att = notif.attachments[0];
        const isDownload = att.action?.toLowerCase() === "download";
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                <Tooltip title={att.label || "Attachment"} zIndex={9999}>
                    <Button
                        type="primary"
                        size="small"
                        shape="round"
                        icon={isDownload ? <DownloadOutlined /> : <EyeOutlined />}
                        onClick={() => handleAttachmentClick(att)}
                        style={{
                            backgroundColor: '#6A0DAD',
                            borderColor: '#6A0DAD',
                            fontWeight: 600,
                            boxShadow: '0 2px 8px rgba(106, 13, 173, 0.3)',
                            maxWidth: '200px'
                        }}
                    >
                        <span className="truncate">{truncateLabel(att.label) || "Attachment"}</span>
                    </Button>
                </Tooltip>
                {ignoreButton}
            </div>
        );
    }

    if (notif.links?.length > 0) {
        const link = notif.links[0];
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                <Tooltip title={link.label || 'Open Link'} zIndex={9999}>
                    <Button
                        type="primary"
                        size="small"
                        shape="round"
                        onClick={() => globalThis.open(link.url, '_blank')}
                        style={{
                            backgroundColor: '#6A0DAD',
                            borderColor: '#6A0DAD',
                            fontWeight: 600,
                            boxShadow: '0 2px 8px rgba(106, 13, 173, 0.3)',
                            maxWidth: '200px'
                        }}
                    >
                        <span className="truncate">{truncateLabel(link.label) || 'Open Link'}</span>
                    </Button>
                </Tooltip>
                {ignoreButton}
            </div>
        );
    }

    if (ignoreButton) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                {ignoreButton}
            </div>
        );
    }

    return <></>;
}

const DismissButton = ({ notifId, notificationId, uniqueId, dispatch, close }) => (
    <Button
        size="small"
        type="default"
        shape="round"
        onClick={() => {
            dispatch(dismissNotification(notificationId || notifId));
            close(uniqueId);
        }}
        style={{ marginLeft: 8 }}
    >
        Dismiss
    </Button>
);

DismissButton.propTypes = {
    notifId: PropTypes.string,
    notificationId: PropTypes.string,
    uniqueId: PropTypes.string,
    dispatch: PropTypes.func,
    close: PropTypes.func,
};

const NotificationDescription = ({ text }) => (
    <BroadcastMarkdown text={text} />
);

NotificationDescription.propTypes = {
    text: PropTypes.string,
};

const Broadcaster = () => {
    const { notify, close } = useNiaNotification();
    const dispatch = useDispatch();
    const broadcastQueue = useSelector(state => state.notifications.broadcastQueue);
    const activeNotifications = useRef(new Set());

    const handleAttachmentClick = async (att) => {
        try {
            message.loading({ content: 'Preparing file...', key: 'fileProgress' });

            const action = att.action?.toLowerCase() || 'view';

            const result = await postService(`${URL}/generate-s3-presigned-urls`, {
                action: action,
                documents: [{ key: att.s3_key }]
            });

            if (result?.data?.data?.documents?.length > 0) {
                message.success({ content: 'File ready', key: 'fileProgress', duration: 1 });
                globalThis.open(result.data.data.documents[0].url, '_blank');
            } else {
                throw new Error('No URL generated');
            }
        } catch (error) {
            console.error("Failed to generate presigned URL", error);
            message.error({ content: 'Failed to access file.', key: 'fileProgress', duration: 3 });
        }
    };

    useEffect(() => {
        if (!broadcastQueue?.length) return;

        broadcastQueue.forEach((notif) => {
            const uniqueId = notif.notificationId || notif.id || Date.now().toString();

            if (activeNotifications.current.has(uniqueId)) return;

            activeNotifications.current.add(uniqueId);

            const isDismissible = notif.schedule_type === 'RECURRING' && notif.is_dismissible;
            const ignoreButton = isDismissible ? (
                <DismissButton
                    notifId={notif.id}
                    notificationId={notif.notification_id}
                    uniqueId={uniqueId}
                    dispatch={dispatch}
                    close={close}
                />
            ) : null;

            const btn = buildNotificationBtn({ notif, ignoreButton, handleAttachmentClick });

            notify({
                title: notif.title || "Announcement",
                description: (
                    <NotificationDescription text={notif.message || notif.text || "New message received"} />
                ),
                key: uniqueId,
                btn,
                closeIcon: <NotificationCloseIcon />,
                onClose: () => {
                    activeNotifications.current.delete(uniqueId);
                    if (removeBroadcast) {
                        dispatch(removeBroadcast(uniqueId));
                    }
                }
            });
        });
    }, [broadcastQueue, notify, dispatch]);

    return <style>{NOTIFICATION_STYLE}</style>;
};

export default Broadcaster;
