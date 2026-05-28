import React, { useState } from 'react';
import PropTypes from 'prop-types';
import RemoteComponent from '../../../common/RemoteComponent';
import { Tooltip, Tabs } from 'antd';
import { PanelRightClose, PanelRightOpen, X, Radio, Activity } from 'lucide-react';
import ActivityThread from '../../../workspace/panels/ActivityThread';
import LiveMode from '../../../workspace/panels/LiveMode';
import { mascotFaceUrl } from '../../../../utils/brandAssets';

const NiaMascot_face = globalThis.location.origin + mascotFaceUrl;

const MicroWebsite = ({
    agent,
    sessionId,
    token,
    keycloakToken,
    teamId,
    userId,
    orgId,
    workspaceId,
    currentActiveWorkspace,
    sidebarMode = 'activity',
    setSidebarMode,
    isSidebarOpen = true,
    setIsSidebarOpen,
    onCloseSidebar,
    addDocumentReference,
    sidebarWidth = '300px'
}) => {
    const [iframeLoading, setIframeLoading] = useState(true);
    const [iframeError, setIframeError] = useState(false);

    if (!agent?.microWebsiteUrl || sessionId) return null;

    if (!agent.is_micro_front) {
        return (
            <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden bg-white h-full w-full">
                {iframeLoading && !iframeError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white z-10">
                        <img src={NiaMascot_face} alt="Nia Mascot" className="h-32 w-32 mb-4 animate-pulse" />
                        <div className="flex flex-col items-center gap-3">
                            <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                            <p className="text-xl font-medium text-gray-700">
                                Loading {agent?.agent_name || 'Agent'}...
                            </p>
                        </div>
                    </div>
                )}

                {iframeError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white z-10">
                        <img src={NiaMascot_face} alt="Nia Mascot" className="h-32 w-32 mb-4" />
                        <div className="flex flex-col items-center gap-3 text-center p-6">
                            <p className="text-xl font-medium text-red-500">
                                Oops! Something went wrong while loading {agent?.agent_name || 'Agent'}.
                            </p>
                            <p className="text-gray-500 mb-4">
                                The micro-website could not be loaded. Please try again later.
                            </p>
                            <button
                                onClick={() => {
                                    setIframeLoading(true);
                                    setIframeError(false);
                                }}
                                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                            >
                                Retry Loading
                            </button>
                        </div>
                    </div>
                )}

                {!iframeError && (
                    <iframe
                        key={agent.microWebsiteUrl + (iframeLoading ? '_loading' : '')}
                        src={agent.microWebsiteUrl}
                        title={agent?.agent_name || 'Agent Micro Website'}
                        className="w-full h-full border-none"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        onLoad={() => setIframeLoading(false)}
                        onError={() => {
                            setIframeLoading(false);
                            setIframeError(true);
                        }}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-row h-full w-full relative flex-1 overflow-hidden" id="workspace-container">
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden bg-white">
                <RemoteComponent
                    url={agent.microWebsiteUrl + '/remoteEntry.js'}
                    scope="remoteApp"
                    module="./App"
                    token={token}
                    keycloak_token={keycloakToken}
                    team_id={teamId}
                    agent={agent}
                    user_id={userId}
                    org_id={orgId}
                    workspace_id={workspaceId}
                    workspace_context={currentActiveWorkspace}
                />
            </div>

            {/* Floating button to reopen sidebar when closed */}
            {!isSidebarOpen && (
                <Tooltip placement="left" title="Open sidebar">
                    <button
                        type="button"
                        onClick={() => setIsSidebarOpen?.(true)}
                        className="absolute top-1 right-3 z-[100] p-1.5 rounded-md bg-white border border-[#DEE4EE] text-[#717196] hover:text-[#5C53C0] hover:border-[#5C53C0] transition-all duration-200 shadow-sm"
                    >
                        <PanelRightOpen size={16} />
                    </button>
                </Tooltip>
            )}

            {/* Sidebar Overlay for Mobile */}
            <button
                type="button"
                aria-label="Close sidebar"
                className={`lg:hidden absolute inset-0 bg-black/20 backdrop-blur-[2px] z-40 transition-opacity duration-300 border-none ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={onCloseSidebar}
            />

            {/* Sidebar Content */}
            <div
                className={`
                    fixed lg:relative right-0 top-0 bottom-0 h-full bg-white z-[45] lg:z-0
                    shadow-[-4px_0_12px_rgba(0,0,0,0.1)] lg:shadow-none
                    transition-all duration-500 ease-in-out
                    flex flex-col overflow-hidden
                    ${isSidebarOpen ? 'translate-x-0 opacity-100' : 'translate-x-full lg:translate-x-0 lg:opacity-0'}
                `}
                style={(() => {
                    const isMobile = globalThis.innerWidth < 1024;
                    let sidebarComputedWidth;
                    if (isMobile) {
                        sidebarComputedWidth = '300px';
                    } else if (isSidebarOpen) {
                        sidebarComputedWidth = sidebarWidth;
                    } else {
                        sidebarComputedWidth = 0;
                    }
                    return {
                        width: sidebarComputedWidth,
                        minWidth: isSidebarOpen ? '300px' : 0,
                        maxWidth: isMobile ? '300px' : 'none'
                    };
                })()}
            >
                {/* Sidebar Header */}
                <div className="flex items-center justify-between pl-2 pr-3 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
                    <Tabs
                        activeKey={sidebarMode}
                        onChange={(key) => { setSidebarMode?.(key); setIsSidebarOpen?.(true); }}
                        size="small"
                        className="flex-1 [&_.ant-tabs-nav]:!mb-0 [&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-nav::before]:!hidden [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[13px] [&_.ant-tabs-tab]:!px-3 [&_.ant-tabs-tab]:!py-2.5 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#3C3394] [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-ink-bar]:!h-[2.5px]"
                        items={[
                            { key: 'live', label: <span className="flex items-center gap-1.5"><Radio size={13} />History</span> },
                            { key: 'activity', label: <span className="flex items-center gap-1.5"><Activity size={13} />Activity</span> },
                        ]}
                    />
                    <Tooltip placement='left' title="Close sidebar">
                        <button
                            onClick={() => setIsSidebarOpen?.(false)}
                            className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all flex-shrink-0"
                        >
                            <PanelRightClose size={16} className="hidden lg:block" />
                            <X size={18} className="lg:hidden" />
                        </button>
                    </Tooltip>
                </div>

                <div className="flex-1 overflow-hidden relative">
                    <div
                        className={`absolute inset-0 transition-all duration-500 ease-out transform ${sidebarMode === 'live'
                            ? 'opacity-100 translate-x-0 scale-100 z-10'
                            : 'opacity-0 -translate-x-10 scale-95 z-0 pointer-events-none'
                            }`}
                    >
                        <LiveMode />
                    </div>
                    <div
                        className={`absolute inset-0 transition-all duration-500 ease-out transform ${sidebarMode === 'activity'
                            ? 'opacity-100 translate-x-0 scale-100 z-10'
                            : 'opacity-0 translate-x-10 scale-95 z-0 pointer-events-none'
                            }`}
                    >
                        <ActivityThread onAddDocumentReference={addDocumentReference} />
                    </div>
                </div>
            </div>
        </div>
    );
};

MicroWebsite.propTypes = {
    agent: PropTypes.shape({
        microWebsiteUrl: PropTypes.string,
        is_micro_front: PropTypes.bool,
        agent_id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        agent_name: PropTypes.string,
    }),
    sessionId: PropTypes.string,
    token: PropTypes.string,
    keycloakToken: PropTypes.string,
    teamId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    orgId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    workspaceId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    currentActiveWorkspace: PropTypes.object,
    sidebarMode: PropTypes.string,
    setSidebarMode: PropTypes.func,
    isSidebarOpen: PropTypes.bool,
    setIsSidebarOpen: PropTypes.func,
    onCloseSidebar: PropTypes.func,
    addDocumentReference: PropTypes.func,
    sidebarWidth: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
};

export default MicroWebsite;
