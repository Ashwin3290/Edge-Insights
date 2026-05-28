import React from 'react'
import { useSelector } from 'react-redux'
import { Tooltip } from 'antd'
import * as Icons from 'lucide-react'
import PropTypes from 'prop-types'

const WorkspaceAgentsHeader = ({ onClose }) => {
    const { currentActiveWorkspace } = useSelector(state => state.workspace)
    const allListOfWorkspace = useSelector(state => state.workspace.allListOfWorkspace?.data) || []
    const loading = useSelector(state => state.workspace.workspaceConversations?.loading) || false

    const activeWorkspace = allListOfWorkspace.find(ws => ws.id === currentActiveWorkspace?.id) || currentActiveWorkspace

    if (loading || !activeWorkspace?.agents || activeWorkspace.agents.length === 0) {
        return null
    }

    return (
        <div
            className="bg-white flex items-center gap-2.5 px-2 py-2"
            style={{ boxShadow: '0px 3px 6px 1px rgba(62, 54, 150, 0.25)', borderBottomRightRadius: '16px', borderBottomLeftRadius: '16px' }}
        >
            {/* Close */}
            {onClose && (
                <button
                    type="button"
                    onClick={onClose}
                    className="flex-shrink-0 text-[#3C3394] hover:text-[#5C53C0] transition-colors border-none bg-transparent p-1 sm:p-0"
                >
                    <svg width="12" height="7" viewBox="0 0 12 7" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5.575 2.4L1.675 6.3C1.49167 6.48333 1.25833 6.575 0.975 6.575C0.691667 6.575 0.458333 6.48333 0.275 6.3C0.0916667 6.11667 0 5.88333 0 5.6C0 5.31667 0.0916667 5.08333 0.275 4.9L4.875 0.3C5.075 0.1 5.30833 0 5.575 0C5.84167 0 6.075 0.1 6.275 0.3L10.875 4.9C11.0583 5.08333 11.15 5.31667 11.15 5.6C11.15 5.88333 11.0583 6.11667 10.875 6.3C10.6917 6.48333 10.4583 6.575 10.175 6.575C9.89167 6.575 9.65833 6.48333 9.475 6.3L5.575 2.4Z" fill="#3C3394" />
                    </svg>
                </button>
            )}

            {/* Label */}
            <Tooltip
                title={
                    <div className="flex flex-col gap-1 text-[10px]">
                        <div className="font-bold border-b border-white/20 pb-1 mb-0.5">Agent Status</div>
                        <div className="flex justify-between gap-3"><span>Total:</span><span className="font-medium">{activeWorkspace.agents.length}</span></div>
                        <div className="flex justify-between gap-3 text-red-200"><span>Locked:</span><span className="font-medium">{activeWorkspace.agents.filter(a => a.is_locked).length}</span></div>
                        <div className="flex justify-between gap-3 text-red-200"><span>Disabled:</span><span className="font-medium">{activeWorkspace.agents.filter(a => a.is_enabled === false).length}</span></div>
                        <div className="flex justify-between gap-3 text-yellow-200"><span>Restricted:</span><span className="font-medium">{activeWorkspace.agents.filter(a => a.is_enabled_for_workspace === false).length}</span></div>
                    </div>
                }
                styles={{ body: { padding: '8px 12px' } }}
            >
                <div className="flex items-center gap-1.5 flex-shrink-0 cursor-help">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M10 15C10.2833 15 10.5208 14.9042 10.7125 14.7125C10.9042 14.5208 11 14.2833 11 14V10C11 9.71667 10.9042 9.47917 10.7125 9.2875C10.5208 9.09583 10.2833 9 10 9C9.71667 9 9.47917 9.09583 9.2875 9.2875C9.09583 9.47917 9 9.71667 9 10V14C9 14.2833 9.09583 14.5208 9.2875 14.7125C9.47917 14.9042 9.71667 15 10 15ZM10 7C10.2833 7 10.5208 6.90417 10.7125 6.7125C10.9042 6.52083 11 6.28333 11 6C11 5.71667 10.9042 5.47917 10.7125 5.2875C10.5208 5.09583 10.2833 5 10 5C9.71667 5 9.47917 5.09583 9.2875 5.2875C9.09583 5.47917 9 5.71667 9 6C9 6.28333 9.09583 6.52083 9.2875 6.7125C9.47917 6.90417 9.71667 7 10 7ZM10 20C8.61667 20 7.31667 19.7375 6.1 19.2125C4.88333 18.6875 3.825 17.975 2.925 17.075C2.025 16.175 1.3125 15.1167 0.7875 13.9C0.2625 12.6833 0 11.3833 0 10C0 8.61667 0.2625 7.31667 0.7875 6.1C1.3125 4.88333 2.025 3.825 2.925 2.925C3.825 2.025 4.88333 1.3125 6.1 0.7875C7.31667 0.2625 8.61667 0 10 0C11.3833 0 12.6833 0.2625 13.9 0.7875C15.1167 1.3125 16.175 2.025 17.075 2.925C17.975 3.825 18.6875 4.88333 19.2125 6.1C19.7375 7.31667 20 8.61667 20 10C20 11.3833 19.7375 12.6833 19.2125 13.9C18.6875 15.1167 17.975 16.175 17.075 17.075C16.175 17.975 15.1167 18.6875 13.9 19.2125C12.6833 19.7375 11.3833 20 10 20Z" fill="#3C3394" />
                    </svg>
                    <span className="text-[11px] font-semibold text-[#414167] whitespace-nowrap">Agents Powering this Space</span>
                    <svg width="5" height="9" viewBox="0 0 5 9" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M4.475 4.82461L0.85 8.44961C0.8 8.49961 0.745833 8.53711 0.6875 8.56211C0.629167 8.58711 0.566667 8.59961 0.5 8.59961C0.366667 8.59961 0.25 8.55378 0.15 8.46211C0.05 8.37044 0 8.24961 0 8.09961L0 0.499609C0 0.349609 0.05 0.228776 0.15 0.137109C0.25 0.0454426 0.366667 -0.000391006 0.5 -0.000391006C0.533333 -0.000391006 0.65 0.0496092 0.85 0.14961L4.475 3.77461C4.55833 3.85794 4.61667 3.94128 4.65 4.02461C4.68333 4.10794 4.7 4.19961 4.7 4.29961C4.7 4.39961 4.68333 4.49128 4.65 4.57461C4.61667 4.65794 4.55833 4.74128 4.475 4.82461Z" fill="#585880" />
                    </svg>

                </div>
            </Tooltip>

            {/* Agent chips */}
            <div className="flex items-center gap-2 flex-1 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {activeWorkspace.agents.map((agent) => {
                    const AgentIcon = Icons[agent?.agent_logo] || Icons.Bot
                    const isLocked = agent.is_locked
                    const isDisabled = agent.is_enabled === false
                    const isInactive = isLocked || isDisabled
                    const isNotAllowed = agent.is_enabled_for_workspace === false

                    let chipColor = 'text-[#3E3696]'
                    if (isInactive) { chipColor = 'text-red-500' }
                    else if (isNotAllowed) { chipColor = 'text-yellow-600' }

                    let agentTooltipTitle = null;
                    if (isLocked) { agentTooltipTitle = 'Locked'; }
                    else if (isDisabled) { agentTooltipTitle = 'Disabled'; }
                    else if (isNotAllowed) { agentTooltipTitle = 'Not allowed for workspace'; }

                    return (
                        <React.Fragment key={agent.id || agent.agent_name}>
                            <Tooltip title={agentTooltipTitle}>
                                <div className={`flex items-center gap-1.5 flex-shrink-0 px-1 rounded-full bg-[#F6F6FD] border border-[#E2E2EA] ${chipColor}`}>
                                    {isLocked ? <Icons.Lock size={14} /> : <AgentIcon color="#585880" size={14} />}
                                    <span className="text-xs font-medium text-[#2E2E49] whitespace-nowrap">{agent.agent_name}</span>
                                </div>
                            </Tooltip>
                        </React.Fragment>
                    )
                })}
            </div>
        </div>
    )
}

WorkspaceAgentsHeader.propTypes = {
    onClose: PropTypes.func,
}

export default WorkspaceAgentsHeader
