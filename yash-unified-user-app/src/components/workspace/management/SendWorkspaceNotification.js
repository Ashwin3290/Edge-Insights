import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Modal, Input, Button, message } from 'antd';
import { Bell, Send, X } from 'lucide-react';
import { sendWorkspaceNotification } from '../../../redux/features/workspace/workspaceActions';

const { TextArea } = Input;

const SendWorkspaceNotification = () => {
    const dispatch = useDispatch();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [notificationMessage, setNotificationMessage] = useState('');
    const [isSending, setIsSending] = useState(false);

    const { currentActiveWorkspace } = useSelector((state) => state.workspace);

    const handleOpenModal = () => {
        setIsModalOpen(true);
        setNotificationMessage('');
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setNotificationMessage('');
    };

    const handleSendNotification = async () => {
        if (!notificationMessage.trim()) {
            message.warning('Please enter a notification message');
            return;
        }

        if (!currentActiveWorkspace?.id) {
            message.error('No active workspace selected');
            return;
        }

        setIsSending(true);
        try {
            const result = await dispatch(
                sendWorkspaceNotification({
                    workspaceId: currentActiveWorkspace.id,
                    message: notificationMessage.trim()
                })
            ).unwrap();

            if (result?.data?.success) {
                message.success('Notification sent successfully');
                handleCloseModal();
            } else {
                message.error(result?.data?.message || 'Failed to send notification');
            }
        } catch (error) {
            console.error('Error sending notification:', error);
            message.error(error?.message || 'Failed to send notification');
        } finally {
            setIsSending(false);
        }
    };

    // Get can_create_workspace from currentActiveTeams
    const { currentActiveTeams } = useSelector((state) => state.chat);

    // Only render if there's an active workspace AND user can create workspace
    if (!currentActiveWorkspace?.id || !currentActiveTeams?.can_create_workspace) {
        return null;
    }

    return (
        <>
            {/* Notification Button */}
            <button
                onClick={handleOpenModal}
                className="flex items-center gap-2 px-2 py-1 rounded-[16px] bg-white border-[2px] border-[#5C53C0] text-[#5C53C0] hover:bg-[#F2F1FF] transition-all duration-200 shadow-sm"
                title="Send notification to workspace users"
            >
                <svg width="12" height="16" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 17C0.716667 17 0.479167 16.9042 0.2875 16.7125C0.0958333 16.5208 0 16.2833 0 16C0 15.7167 0.0958333 15.4792 0.2875 15.2875C0.479167 15.0958 0.716667 15 1 15H2V8C2 6.61667 2.41667 5.3875 3.25 4.3125C4.08333 3.2375 5.16667 2.53333 6.5 2.2V1.5C6.5 1.08333 6.64583 0.729167 6.9375 0.4375C7.22917 0.145833 7.58333 0 8 0C8.41667 0 8.77083 0.145833 9.0625 0.4375C9.35417 0.729167 9.5 1.08333 9.5 1.5V2.2C10.8333 2.53333 11.9167 3.2375 12.75 4.3125C13.5833 5.3875 14 6.61667 14 8V15H15C15.2833 15 15.5208 15.0958 15.7125 15.2875C15.9042 15.4792 16 15.7167 16 16C16 16.2833 15.9042 16.5208 15.7125 16.7125C15.5208 16.9042 15.2833 17 15 17H1ZM8 20C7.45 20 6.97917 19.8042 6.5875 19.4125C6.19583 19.0208 6 18.55 6 18H10C10 18.55 9.80417 19.0208 9.4125 19.4125C9.02083 19.8042 8.55 20 8 20ZM4 15H12V8C12 6.9 11.6083 5.95833 10.825 5.175C10.0417 4.39167 9.1 4 8 4C6.9 4 5.95833 4.39167 5.175 5.175C4.39167 5.95833 4 6.9 4 8V15Z" fill="currentColor" />
                </svg>
                <span className="text-sm text-[#5C53C0] font-medium leading-none tracking-tight">Notify</span>
            </button>

            {/* Compact Notification Modal */}
            <Modal
                open={isModalOpen}
                onCancel={handleCloseModal}
                footer={null}
                closable={false}
                destroyOnHidden={true}
                centered
                width={400}
                styles={{
                    content: {
                        borderRadius: '16px',
                        overflow: 'hidden',
                        boxShadow: '0 20px 60px -10px rgba(0, 0, 0, 0.15)',
                        padding: 0
                    }
                }}
            >
                {/* Header */}
                <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#EAE8FF] flex items-center justify-center">
                            <Bell size={16} className="text-[#3E3696]" />
                        </div>
                        <div>
                            <h1 className="m-0 text-base font-semibold text-[#3E3696]">Send Notification</h1>
                            {/* <p className="m-0 text-[10px] text-[#717196]">
                                To {currentActiveWorkspace?.user_count || 0} members
                            </p> */}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleCloseModal}
                        className="p-1.5 text-[#6F6D8A] cursor-pointer rounded-lg hover:bg-gray-100 border-none bg-transparent"
                    >
                        ✕
                    </button>
                </div>

                {/* Content */}
                <div className="p-4 bg-white">
                    <div className="bg-white rounded-xl border border-[#DEE4EE] px-3 py-2">
                        <div className="text-[10px] font-medium text-gray-600 mb-1">
                            Message <span className="text-red-500">*</span>
                        </div>
                        <TextArea
                            value={notificationMessage}
                            onChange={(e) => setNotificationMessage(e.target.value)}
                            placeholder="Type your notification message..."
                            rows={3}
                            maxLength={100}
                            variant="borderless"
                            className="!p-0 resize-none placeholder:text-[#9A99AF] text-sm"
                            disabled={isSending}
                        />
                        <div className="text-right text-[10px] text-[#717196] mt-1">
                            {notificationMessage.length}/100
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-4 py-3 bg-white border-t border-gray-100 flex items-center justify-end gap-2">
                    <Button
                        onClick={handleCloseModal}
                        disabled={isSending}
                        size="middle"
                        icon={<X size={12} />}
                        className="h-[28px] flex items-center justify-center gap-1 px-3 border-[#3E3696] text-[#3E3696] rounded-xl text-xs font-medium hover:bg-[#3E3696]/5"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="primary"
                        onClick={handleSendNotification}
                        disabled={!notificationMessage.trim() || isSending}
                        loading={isSending}
                        size="middle"
                        icon={isSending ? null : <Send size={12} />}
                        className="h-[28px] flex items-center justify-center gap-1 px-3 rounded-xl text-xs font-medium !bg-[#3E3696] !border-[#3E3696] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300"
                    >
                        Send
                    </Button>
                </div>
            </Modal>
        </>
    );
};

export default SendWorkspaceNotification;
