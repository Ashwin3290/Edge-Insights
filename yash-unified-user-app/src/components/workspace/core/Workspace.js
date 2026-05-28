import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { getAgentCards, masterFilterAgents } from '../../../redux/features/chat/chatActions';
import { setCurrentActiveWorkspaceSession, setCurrentActiveWorkspaceAgent, setPendingWorkspaceTab } from '../../../redux/features/workspace/workspaceSlice';
import { fetchActivityThread, fetchWorkspaceLiveModeConversation } from '../../../redux/features/workspace/workspaceActions';
import { Layout, ChevronDown } from 'lucide-react';
import * as Icons from 'lucide-react';
import { Tabs } from 'antd';

import CurrentWorkspaceKnowledgeList from '../knowledge/CurrentWorkspaceKnowledgeList';
import WorkspaceChatbot from './WorkspaceChatbot';
import WorkspaceLandingComponent from './WorkspaceLandingComponent';
import SendWorkspaceNotification from '../management/SendWorkspaceNotification';
import MicroWebsite from '../../chats/components/microwebsite/MicroWebsite';
import WorkspaceAgentsHeader from '../ui/WorkspaceAgentsHeader';

const Workspace = () => {
    const [activeTab, setActiveTab] = useState('chat');

    const [addDocumentReference, setAddDocumentReference] = useState(null);
    const [pendingDocReference, setPendingDocReference] = useState([]);
    const [sidebarMode, setSidebarMode] = useState('activity'); // 'activity' or 'live'
    const [isSidebarOpen, setIsSidebarOpen] = useState(true); // sidebar visibility
    const [showAgentsHeader, setShowAgentsHeader] = useState(false);
    const { currentActiveWorkspace, currentActiveWorkspaceSession, currentActiveWorkspaceAgent, newWorkspaceConversation, pendingWorkspaceTab } = useSelector((state) => state.workspace);
    const allListOfWorkspace = useSelector((state) => state.workspace.allListOfWorkspace?.data) || [];
    const { currentActiveTeams } = useSelector((state) => state.chat);
    const dispatch = useDispatch();
    const userId = localStorage.getItem("user_id");

    const activeWorkspace = allListOfWorkspace.find(ws => ws.id === currentActiveWorkspace?.id) || currentActiveWorkspace;

    const location = useLocation();

    // Reset current active workspace session and agent when workspace changes, 
    // but ONLY if the current context doesn't belong to the new workspace
    useEffect(() => {
        if (currentActiveWorkspaceSession && currentActiveWorkspaceSession.workspace?.workspace_id !== currentActiveWorkspace?.id) {
            dispatch(setCurrentActiveWorkspaceSession(null));
            dispatch(setCurrentActiveWorkspaceAgent(null));
        }
    }, [dispatch, currentActiveWorkspace?.id, currentActiveWorkspaceSession?.workspace?.workspace_id]);

    // Initialize agent cards and master data
    useEffect(() => {
        if (userId && currentActiveTeams?.team_id) {
            dispatch(
                getAgentCards({
                    userId,
                    teamId: currentActiveTeams?.team_id
                })
            )
        }
        dispatch(masterFilterAgents())
    }, [dispatch, userId, currentActiveTeams?.team_id]);

    // Handle tab routing via Redux (reliable, works even when already on /workspace)
    useEffect(() => {
        if (pendingWorkspaceTab) {
            setActiveTab(pendingWorkspaceTab);
            dispatch(setPendingWorkspaceTab(null));
        }
    }, [pendingWorkspaceTab, dispatch]);

    // Handle tab routing (Initial selection from Modal navigation)
    useEffect(() => {
        if (location.state?.defaultTab) {
            setActiveTab(location.state.defaultTab);
        }
    }, [location.key, location.state?.defaultTab]);

    // Always open sidebar when switching to an agent tab
    useEffect(() => {
        if (activeTab.startsWith('premium-agent-')) {
            setIsSidebarOpen(true);
        }
    }, [activeTab]);

    // Refresh Activity and History when sidebar is closed
    useEffect(() => {
        if (!isSidebarOpen && activeWorkspace?.id) {
            dispatch(fetchActivityThread({ workspaceId: activeWorkspace.id, agentId: currentActiveWorkspaceAgent?.agent_id }));
            dispatch(fetchWorkspaceLiveModeConversation({ workspaceId: activeWorkspace.id, agentId: currentActiveWorkspaceAgent?.agent_id }));
        }
    }, [isSidebarOpen, activeWorkspace?.id, dispatch, currentActiveWorkspaceAgent?.agent_id]);

    // Refetch the active panel data when switching between live and history modes
    useEffect(() => {
        if (!activeWorkspace?.id) return;
        if (sidebarMode === 'live') {
            dispatch(fetchWorkspaceLiveModeConversation({ workspaceId: activeWorkspace.id, agentId: currentActiveWorkspaceAgent?.agent_id }));
        } else if (sidebarMode === 'activity') {
            dispatch(fetchActivityThread({ workspaceId: activeWorkspace.id, agentId: currentActiveWorkspaceAgent?.agent_id }));
        }
    }, [sidebarMode, activeWorkspace?.id, dispatch, currentActiveWorkspaceAgent?.agent_id]);

    // Callback to receive the addDocumentReference function from WorkspaceChatbot
    const handleAddDocumentReference = (addRefCallback) => {
        setAddDocumentReference(() => addRefCallback);
    };

    const handleAddDocumentReferenceFromKnowledge = (docOrDocs) => {
        if (Array.isArray(docOrDocs)) {
            setPendingDocReference(prev => [...(Array.isArray(prev) ? prev : []), ...docOrDocs]);
        } else {
            setPendingDocReference(prev => [...(Array.isArray(prev) ? prev : []), docOrDocs]);
        }
        setActiveTab('chat');
    };

    return (
        <div className="flex-1 flex flex-col min-h-0 bg-white relative overflow-hidden">
            {/* Show landing if no currentActiveWorkspace or no currentActiveWorkspaceSession */}
            {activeWorkspace && (currentActiveWorkspaceSession || newWorkspaceConversation) ? (
                <>
                    <div className='absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10'></div>

                    {/* Workspace Header */}
                    <div className="bg-white pl-5 pr-3 pb-0 shadow-[0_4px_8px_rgba(0,0,0,0.18)] flex items-center gap-4">
                        <div className="flex-1 min-w-0 flex flex-col">
                            {/* Row 1: Title + Owner/Users info */}
                            <div className="flex items-center gap-3 py-1.5 min-w-0">
                                <div className="text-[#10101D] text-[22px] font-semibold truncate flex-shrink-0" title={activeWorkspace?.name}>
                                    {activeWorkspace?.name}
                                </div>
                                <div className="flex items-center gap-1.5 text-[#717196] min-w-0">
                                    <span className="font-medium text-xs">Owner:</span>
                                    <span className="truncate text-xs font-medium">{activeWorkspace?.owner_email}</span>
                                    <div className="h-2.5 w-[1px] bg-[#717196]"></div>
                                    <span className="font-medium text-xs">Users:</span>
                                    <span className="text-xs font-medium">{activeWorkspace?.members?.length || 0}</span>
                                </div>
                            </div>

                            {/* Row 2: Agents button + Tabs */}
                            <div className="min-w-0">
                                <Tabs
                                    activeKey={activeTab}
                                    onChange={setActiveTab}
                                    size="small"
                                    className="[&_.ant-tabs-nav]:!mb-0 [&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-tab]:!text-[#2E2E49] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[14px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-2.5 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#3C3394] [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-ink-bar]:!h-[2.5px] [&_.ant-tabs-extra-content]:!flex [&_.ant-tabs-extra-content]:!items-center"
                                    tabBarExtraContent={{
                                        left: (
                                            <button
                                                onClick={() => setShowAgentsHeader(prev => !prev)}
                                                className="flex items-center gap-1 mr-3 px-2 py-0.5 rounded-lg bg-[#F6F6FD] text-[#585880] text-xs font-medium hover:bg-[#d8d5f7] transition-colors"
                                            >
                                                Agents
                                                <ChevronDown size={10} color='#3C3394' className={`transition-transform duration-200 ${showAgentsHeader ? '' : 'rotate-180'}`} />
                                            </button>
                                        )
                                    }}
                                    items={[
                                        {
                                            key: 'chat',
                                            label: (
                                                <div className={`flex items-center gap-2.5 transition-colors ${activeTab === 'chat' ? 'text-[#3C3394]' : 'text-[#717196]'}`}>
                                                    <svg width="20" height="20" viewBox="0 0 20 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                        <path d="M19 18.6C18.8667 18.6 18.7417 18.575 18.625 18.525C18.5083 18.475 18.4 18.4 18.3 18.3L16 16H6C5.45 16 4.97917 15.8042 4.5875 15.4125C4.19583 15.0208 4 14.55 4 14V13H15C15.55 13 16.0208 12.8042 16.4125 12.4125C16.8042 12.0208 17 11.55 17 11V4H18C18.55 4 19.0208 4.19583 19.4125 4.5875C19.8042 4.97917 20 5.45 20 6V17.575C20 17.875 19.9 18.1208 19.7 18.3125C19.5 18.5042 19.2667 18.6 19 18.6ZM2 10.175L3.175 9H13V2H2V10.175ZM1 13.6C0.733333 13.6 0.5 13.5042 0.3 13.3125C0.1 13.1208 0 12.875 0 12.575V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H13C13.55 0 14.0208 0.195833 14.4125 0.5875C14.8042 0.979167 15 1.45 15 2V9C15 9.55 14.8042 10.0208 14.4125 10.4125C14.0208 10.8042 13.55 11 13 11H4L1.7 13.3C1.6 13.4 1.49167 13.475 1.375 13.525C1.25833 13.575 1.13333 13.6 1 13.6Z" fill="currentColor" />
                                                    </svg>
                                                    <span>Chat</span>
                                                </div>
                                            )
                                        },
                                        {
                                            key: 'knowledge-base',
                                            label: (
                                                <div className={`flex items-center gap-2.5 transition-colors ${activeTab === 'knowledge-base' ? 'text-[#3C3394]' : 'text-[#717196]'}`}>
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                        <path d="M11 21C11 21.2652 10.8946 21.5196 10.7071 21.7071C10.5196 21.8946 10.2652 22 10 22H4C3.73478 22 3.48043 21.8946 3.29289 21.7071C3.10536 21.5196 3 21.2652 3 21V13C3 12.7348 3.10536 12.4804 3.29289 12.2929C3.48043 12.1054 3.73478 12 4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        <path d="M16 16C16 16.2652 15.8946 16.5196 15.7071 16.7071C15.5196 16.8946 15.2652 17 15 17H9C8.73478 17 8.48043 16.8946 8.29289 16.7071C8.10536 16.5196 8 16.2652 8 16V8C8 7.73478 8.10536 7.48043 8.29289 7.29289C8.48043 7.10536 8.73478 7 9 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        <path d="M21 6C20.9999 5.46961 20.7891 4.96099 20.414 4.586L18.414 2.586C18.039 2.2109 17.5304 2.00011 17 2H14C13.7348 2 13.4804 2.10536 13.2929 2.29289C13.1054 2.48043 13 2.73478 13 3V11C13 11.2652 13.1054 11.5196 13.2929 11.7071C13.4804 11.8946 13.7348 12 14 12H20C20.2652 12 20.5196 11.8946 20.7071 11.7071C20.8946 11.5196 21 11.2652 21 11V6Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                    </svg>
                                                    <span>Files</span>
                                                </div>
                                            )
                                        },
                                        ...(activeWorkspace?.agents || [])
                                            .filter(agent => agent.is_micro_front || agent.is_premium_agent)
                                            .map(agent => {
                                                const AgentIcon = Icons[agent.agent_logo] || Layout;
                                                const tabKey = `premium-agent-${agent.agent_id}`;
                                                const activeClass = activeTab === tabKey ? 'text-[#3C3394]' : 'text-[#717196]';
                                                return {
                                                    key: tabKey,
                                                    label: (
                                                        <div className={`flex items-center gap-2.5 transition-colors ${activeClass}`}>
                                                            <AgentIcon size={17} />
                                                            <span className="truncate max-w-[120px]">{agent.agent_name || 'App'}</span>
                                                        </div>
                                                    )
                                                };
                                            })
                                    ]}
                                />
                            </div>
                        </div>

                        {/* Right Column: Notification button */}
                        {activeWorkspace?.owner === userId && (
                            <div className="shrink-0 flex items-center self-center pr-2">
                                <SendWorkspaceNotification />
                            </div>
                        )}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 min-h-0 relative flex flex-col bg-[#F6F6FD] ">
                        {/* Agents Header - overlay on top of tab content */}
                        {showAgentsHeader && (
                            <div className="absolute top-0 left-0 right-0 z-30">
                                <WorkspaceAgentsHeader onClose={() => setShowAgentsHeader(false)} />
                            </div>
                        )}

                        {(() => {
                            if (activeTab === 'knowledge-base') {
                                return <CurrentWorkspaceKnowledgeList onAddReference={handleAddDocumentReferenceFromKnowledge} />;
                            }
                            if (activeTab.startsWith('premium-agent-')) {
                                const activePremiumAgent = (activeWorkspace?.agents || []).find(a => `premium-agent-${a.agent_id}` === activeTab);
                                return (
                                    <div className="flex-1 min-h-0 relative flex flex-col bg-white">
                                        <MicroWebsite
                                            agent={activePremiumAgent}
                                            token={localStorage.getItem('accessToken')}
                                            keycloakToken={localStorage.getItem('keycloakToken')}
                                            teamId={currentActiveTeams?.team_id}
                                            userId={userId}
                                            orgId={localStorage.getItem('organization_id')}
                                            workspaceId={activeWorkspace?.id}
                                            currentActiveWorkspace={activeWorkspace}
                                            sidebarMode={sidebarMode}
                                            setSidebarMode={setSidebarMode}
                                            isSidebarOpen={isSidebarOpen}
                                            setIsSidebarOpen={setIsSidebarOpen}
                                            onCloseSidebar={() => setIsSidebarOpen(false)}
                                            addDocumentReference={handleAddDocumentReference}
                                        />
                                    </div>
                                );
                            }
                            return (
                                <WorkspaceChatbot
                                    onAddDocumentReference={handleAddDocumentReference}
                                    addDocumentReference={addDocumentReference}
                                    pendingDocReference={pendingDocReference}
                                    onPendingDocReferenceConsumed={() => setPendingDocReference([])}
                                    sidebarMode={sidebarMode}
                                    setSidebarMode={setSidebarMode}
                                    isSidebarOpen={isSidebarOpen}
                                    setIsSidebarOpen={setIsSidebarOpen}
                                    onCloseSidebar={() => setIsSidebarOpen(false)}
                                />
                            );
                        })()}
                    </div>
                </>
            ) : (
                <WorkspaceLandingComponent />
            )}
        </div>
    );
};

export default Workspace;