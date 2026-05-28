import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { message } from 'antd';
import { toBlob } from 'html-to-image';
import { createSupportTicket } from '../../../../redux/features/chat/chatActions';
import { generatePresignedUrlsForUpload, uploadFileToS3, formatFileSizeNumber } from '../../../../utils/fileUploadHelper';

const ReportIssueButton = ({ error, errorTraceId, errorDetail, is_chat = true }) => {
    const dispatch = useDispatch();
    const [isReporting, setIsReporting] = useState(false);
    
    const { currentActiveAgent } = useSelector((state) => state.chat);
    const { currentActiveWorkspace } = useSelector((state) => state.workspace);

    const handleReportError = async () => {
        const userId = localStorage.getItem("user_id") || localStorage.getItem("user_email");
        if (!userId) {
            message.error("User ID not found. Please log in again.");
            return;
        }

        setIsReporting(true);
        const loadingMsg = message.loading("Processing report...", 0);
        let supportDocuments = [];

        // --- Screenshot Logic ---
        try {
            const elementToCapture = document.body;
            if (elementToCapture) {
                const fetchWithRetry = async (retries = 3) => {
                    for (let i = 0; i < retries; i++) {
                        try {
                            const b = await toBlob(elementToCapture, {
                                backgroundColor: '#ffffff',
                                pixelRatio: 1, // Standard resolution for faster capture
                                skipFonts: true, // Skip font loading to prevent hangs
                                cacheBust: true, // Prevent caching issues
                                width: document.documentElement.clientWidth,
                                height: document.documentElement.clientHeight,
                                canvasWidth: document.documentElement.clientWidth,
                                canvasHeight: document.documentElement.clientHeight,
                                filter: (node) => {
                                    const tag = node.tagName;
                                    if (tag === 'IFRAME' || tag === 'SCRIPT') return false;
                                    // Ignore specific problematic images in workspace (like the w-3 icon)
                                    if (tag === 'IMG' && (node.classList?.contains('w-3') || !node.src)) return false;
                                    return true;
                                }
                            });
                            if (b) return b;
                        } catch (err) {
                            console.error(`[${is_chat ? 'Chat' : 'Workspace'}] Capture attempt ${i + 1} error:`, err);
                            if (i === retries - 1) throw err;
                            await new Promise(res => setTimeout(res, 500));
                        }
                    }
                };

                const blob = await fetchWithRetry();

                if (blob) {
                    const userName = localStorage.getItem('user_name') || 'User';
                    const contextName = is_chat ? (currentActiveAgent?.agent_name || 'Chat') : (currentActiveWorkspace?.name || 'Workspace');
                    const timestamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
                    const safeName = `screenshot_report_${userName}_${contextName}_${timestamp}.png`.replaceAll(/[^a-zA-Z0-9._-]/g, '_');
                    const screenshot = new File([blob], safeName, { type: 'image/png' });

                    const presignedDocs = await generatePresignedUrlsForUpload([screenshot]);
                    if (presignedDocs?.length > 0) {
                        const fileUrl = await uploadFileToS3(screenshot, presignedDocs[0]);
                        supportDocuments.push({
                            file_name: screenshot.name,
                            file_type: screenshot.type,
                            file_url: fileUrl,
                            file_size: formatFileSizeNumber(screenshot.size),
                        });
                    }
                }
            }
        } catch (err) {
            console.error(`[${is_chat ? 'Chat' : 'Workspace'}] report workflow screenshot failed:`, err);
            // Non-blocking: continue without screenshot if it fails
        }

        // --- Ticket Submission ---
        try {
            const contextName = is_chat ? (currentActiveAgent?.agent_name || 'Chat') : (currentActiveWorkspace?.name || 'Workspace');
            const payload = {
                user_id: userId,
                title: `Runtime Error - ${contextName} - Trace: ${errorTraceId || 'N/A'}`,
                subject_id: 10,
                description: `Error Details: ${typeof error === 'string' ? error : 'Check Trace ID'}\nTrace ID: ${errorTraceId || 'N/A'}\nDetails: ${typeof errorDetail === 'string' ? errorDetail : 'N/A'}\nContext: ${is_chat ? 'Chat' : 'Workspace'}`,
                status: "open",
                priority: "high",
                type: "issue",
                agent: is_chat ? (currentActiveAgent?.agent_name || "N/A") : "Workspace",
                support_documents: supportDocuments,
            };

            await dispatch(createSupportTicket(payload)).unwrap();
            message.success("Issue reported successfully!");
        } catch (err) {
            console.error("Failed to report issue:", err);
            message.error("Failed to report issue: " + (err.message || "Unknown error"));
        } finally {
            loadingMsg();
            setIsReporting(false);
        }
    };

    return (
        <button
            className='flex-shrink-0 px-3 py-1.5 bg-white text-red-600 border border-red-500 text-xs font-medium rounded-lg hover:bg-red-50 hover:border-red-600 active:scale-95 transition-all duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed'
            onClick={handleReportError}
            disabled={isReporting}
        >
            {isReporting ? 'Reporting...' : 'Report'}
        </button>
    );
};

ReportIssueButton.propTypes = {
    error: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
    errorTraceId: PropTypes.string,
    errorDetail: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
    is_chat: PropTypes.bool,
};

export default ReportIssueButton;
