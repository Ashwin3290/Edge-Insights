import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { mascotFace as NiaMascotFace } from '../../../../utils/brandAssets'
import PropTypes from 'prop-types'
import { useDispatch, useSelector } from 'react-redux'
import * as Icons from 'lucide-react'
import { Drawer, Input, Select, Tabs, Tooltip } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import './quicktopics-scrollbar.css'
import {
  setActiveSidebarContent,
  setCurrentActiveAgent,
  setCurrentActiveSession,
  setCurrentActiveTabforSwitch,
  setMessageToEmptyForChat,
  setNewConversations,
  setChatContentTab
} from '../../../../redux/features/chat/chatSlice'
import {
  getAgentCards,
  invokeServerBackend,
  stopSpeech,
  createFavorite,
  masterFilterAgents
} from '../../../../redux/features/chat/chatActions'
import { SHOW_INDUSTRY_FILTER } from '../../../../utils/constants'
import PremiumAgentModal from '../core/PremiumAgentInWorkspaceModal'

function extractIndustryDepartmentFunctionOptions(masterData = [], agents = [], selectedIndustry = 'all', selectedDepartment = 'all') {
  const industriesSet = new Set();
  const departmentsSet = new Set();
  const functionsSet = new Set();

  const alphabetical = (a, b) => a.localeCompare(b);

  const checkAgentInIndustry = (indName) => agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName)
  );

  const checkAgentInDept = (indName, deptName) => agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName) &&
    agent.departments?.some(dept => dept.department_name === deptName)
  );

  const checkAgentInFunc = (indName, deptName, funcName) => agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName) &&
    agent.departments?.some(dept => dept.department_name === deptName) &&
    agent.functions?.some(fn => fn.function_name === funcName)
  );

  (masterData || []).forEach(industryObj => {
    const indName = industryObj.industry_name;
    if (!indName) return;

    if (checkAgentInIndustry(indName)) {
      industriesSet.add(indName);
    }

    if (selectedIndustry !== 'all' && indName !== selectedIndustry) return;

    (industryObj.departments || []).forEach(departmentObj => {
      const deptName = departmentObj.department_name;
      if (!deptName || deptName.toLowerCase() === 'all departments') return;

      if (checkAgentInDept(indName, deptName)) {
        departmentsSet.add(deptName);
      }

      if (selectedDepartment !== 'all' && deptName !== selectedDepartment) return;

      (departmentObj.functions || []).forEach(functionObj => {
        const funcName = functionObj.function_name;
        if (funcName && checkAgentInFunc(indName, deptName, funcName)) {
          functionsSet.add(funcName);
        }
      });
    });
  });

  return {
    industries: [
      { value: "all", label: "All Industries" },
      ...[...industriesSet].sort(alphabetical).map(ind => ({ value: ind, label: ind })),
    ],
    departments: [
      { value: "all", label: "All Departments" },
      ...[...departmentsSet].sort(alphabetical).map(dep => ({ value: dep, label: dep })),
    ],
    functions: [
      { value: "all", label: "All Functions" },
      ...[...functionsSet].sort(alphabetical).map(fn => ({ value: fn, label: fn })),
    ],
  };
}

function agentNestedMatch(agent, selectedIndustry, selectedDepartment, selectedFunction) {
  // Logic simplified for flat arrays
  const industryMatch = selectedIndustry === 'all' || !selectedIndustry ||
    agent.industries?.some(ind => ind.industry_name === selectedIndustry);

  const departmentMatch = selectedDepartment === 'all' || !selectedDepartment ||
    agent.departments?.some(dept => dept.department_name === selectedDepartment);

  const functionMatch = selectedFunction === 'all' || !selectedFunction ||
    agent.functions?.some(fn => fn.function_name === selectedFunction);

  return industryMatch && departmentMatch && functionMatch;
}

function extractMainFunction(agent) {
  // Just take the first function available, since it's a flat list
  if (agent.functions && agent.functions.length > 0) {
    return agent.functions[0].function_name;
  }
  return null;
}

const getAgentIcon = agentLogo => {
  return Icons[agentLogo] || Icons.Bot
}

const CurrentAgentIndicator = ({ collapsed, isMobile, onContentTabChange }) => {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedIndustry, setSelectedIndustry] = useState('all')
  const [selectedDepartment, setSelectedDepartment] = useState('all')
  const [selectedFunction, setSelectedFunction] = useState('all')
  const [activeTab, setActiveTab] = useState('all')
  const [optimisticFavorites, setOptimisticFavorites] = useState({})
  const [premiumModalAgent, setPremiumModalAgent] = useState(null)
  const [activeContentTab, setActiveContentTab] = useState('chat')

  const chatContentTab = useSelector(s => s.chat.chatContentTab)

  const handleContentTabChange = (tab) => {
    setActiveContentTab(tab)
    dispatch(setChatContentTab(tab))
    onContentTabChange?.(tab)
  }

  useEffect(() => {
    setActiveContentTab(chatContentTab)
    onContentTabChange?.(chatContentTab)
  }, [chatContentTab])

  const userId = localStorage.getItem('user_id')

  const dispatch = useDispatch()
  const {
    currentActiveAgent,
    currentActiveTeams,
    activeSidebarContent
  } = useSelector(state => state.chat)
  const allAgentCards = useSelector(state => state.chat.allAgentCards?.data) || []
  const masterFilterAgentsData = useSelector(state => state.chat.masterFilterAgents?.data) || []

  const showIndustryFilter = SHOW_INDUSTRY_FILTER

  // Sync optimistic favorites
  useEffect(() => {
    const initial = {}
    for (const agent of allAgentCards) {
      initial[agent.agent_id] = agent.is_favorite
    }
    setOptimisticFavorites(initial)
  }, [allAgentCards])

  // Clear all filters when the active team changes
  useEffect(() => {
    setSearchTerm('')
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setActiveTab('all')
  }, [currentActiveTeams?.team_id])

  // Clear all filters on any sidebar switch
  useEffect(() => {
    setSearchTerm('')
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setActiveTab('all')
  }, [activeSidebarContent])

  // Heart: optimistic update + dispatch
  const onFavoriteClick = (agent) => {
    const isNowFavorite = !optimisticFavorites[agent.agent_id]
    setOptimisticFavorites({
      ...optimisticFavorites,
      [agent.agent_id]: isNowFavorite,
    })
    const requestData = {
      user_id: userId,
      team_id: currentActiveTeams?.team_id,
      agent_id: agent.agent_id,
      action: isNowFavorite ? "add" : "remove",
    }
    dispatch(createFavorite(requestData))
  }

  const { industries, departments, functions } = useMemo(
    () => extractIndustryDepartmentFunctionOptions(
      masterFilterAgentsData?.data?.industries || [],
      allAgentCards,
      selectedIndustry,
      selectedDepartment
    ),
    [masterFilterAgentsData, allAgentCards, selectedIndustry, selectedDepartment]
  )

  const handleIndustryChange = value => {
    setSelectedIndustry(value)
    setSelectedDepartment('all')
    setSelectedFunction('all')
  }

  const handleDepartmentChange = value => {
    setSelectedDepartment(value)
    setSelectedFunction('all')
  }


  // Filter by tab first (all vs favorites)
  const tabFilteredAgents = useMemo(() => {
    if (activeTab === 'favorites') {
      return (allAgentCards || []).filter(agent => optimisticFavorites[agent.agent_id])
    }
    return (allAgentCards || []).filter(agent => !agent.is_premium_agent)
  }, [allAgentCards, activeTab, optimisticFavorites])

  // Then apply industry, department, function, and search filters

  // Exclude SHARED_WORKSPACE agents from both filteredAgents and count
  const filteredAgents = useMemo(() => {
    return (tabFilteredAgents || [])
      .filter(agent => {
        const matchesFilter = agentNestedMatch(agent, selectedIndustry, selectedDepartment, selectedFunction)
        const text = (
          (agent.agent_name || '') +
          ' ' +
          (agent.tagline || '') +
          ' ' +
          (agent.agent_description || '')
        ).toLowerCase()
        const matchesSearch =
          !searchTerm || text.includes(searchTerm.trim().toLowerCase())

        // Logic matched from Homecomponent
        const isSearchingOrFiltering =
          (searchTerm && searchTerm.trim().length > 0) ||
          selectedIndustry !== 'all' ||
          selectedDepartment !== 'all' ||
          selectedFunction !== 'all'

        let matchesAssignment = true
        if (!isSearchingOrFiltering && activeTab === 'all') {
          matchesAssignment = agent.is_assigned === true
        }

        return matchesFilter && matchesSearch && matchesAssignment
      })
      .filter(agent => ['chat', 'hybrid'].includes(agent.agentScope))
  }, [
    tabFilteredAgents,
    selectedIndustry,
    selectedDepartment,
    selectedFunction,
    searchTerm
  ])

  const handleStartNewSession = useCallback(() => {
    dispatch(stopSpeech())
    dispatch(setNewConversations(false))
    dispatch(setCurrentActiveSession(null))
    // dispatch(setCurrentActiveTabforSwitch('chat'))
    // dispatch(setActiveSidebarContent('chat'))
  }, [dispatch])

  if (isMobile || collapsed) return null

  const hasActiveAgent = !!currentActiveAgent?.agent_name

  const hasCustomIcon = hasActiveAgent && currentActiveAgent?.agent_logo && Icons[currentActiveAgent.agent_logo]

  const handleChangeAgent = () => {
    setDrawerOpen(true)
  }

  const agentClickHandler = agent => {
    dispatch(setMessageToEmptyForChat(false))
    dispatch(setCurrentActiveSession(null))
    dispatch(setCurrentActiveAgent(agent))
    if (agent?.agentBackendHostname && agent?.agentHostname && agent?.agentType) {
      dispatch(
        invokeServerBackend({
          agentBackendHostname: agent?.agentBackendHostname,
          agentHostname: agent?.agentHostname,
          agentType: agent?.agentType
        })
      )
    }
    dispatch(stopSpeech())
    setDrawerOpen(false)
    setSearchTerm('')
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setActiveTab('all')
  }

  const handleCloseDrawer = () => {
    setDrawerOpen(false)
    setSearchTerm('')
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setActiveTab('all')
  }

  return (
    <div className='shadow-[0_2px_6px_#5C53C033] relative z-20'>
      {/* Gradient Line at Top - full width */}
      <div className='absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10'></div>

      {/* Single row layout */}
      <div className="relative flex flex-row items-center mt-1 justify-between px-4 sm:px-3 pt-6  h-auto sm:h-full bg-white gap-2">

        {/* Agent type badge — top-left corner, matches HomeComponent card style */}
        {hasActiveAgent && (
          currentActiveAgent?.is_mcp ? (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-3 py-0.5 bg-[#F6E2FB] rounded-br-2xl z-10'>
              <svg width="11" height="10" viewBox="0 0 11 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10.1464 3.14645C10.3417 2.95118 10.6582 2.95118 10.8535 3.14645C11.0487 3.34171 11.0487 3.65822 10.8535 3.85348L8.85348 5.85348C8.65822 6.04874 8.34171 6.04874 8.14645 5.85348L7.14645 4.85348C6.95118 4.65822 6.95118 4.34171 7.14645 4.14645C7.34171 3.95118 7.65822 3.95118 7.85348 4.14645L8.49996 4.79293L10.1464 3.14645Z" fill="#A633B7" />
                <path d="M7 9.5V8.5C7 8.10217 6.84185 7.72076 6.56055 7.43945C6.27924 7.15815 5.89782 7 5.5 7H2.5C2.10218 7 1.72076 7.15815 1.43945 7.43945C1.15815 7.72076 1 8.10217 1 8.5V9.5C1 9.77614 0.776142 10 0.5 10C0.223858 10 0 9.77614 0 9.5V8.5C0 7.83696 0.263581 7.20126 0.732422 6.73242C1.20126 6.26358 1.83696 6 2.5 6H5.5C6.16304 6 6.79874 6.26358 7.26758 6.73242C7.73642 7.20126 8 7.83696 8 8.5V9.5C8 9.77614 7.77614 10 7.5 10C7.22386 10 7 9.77614 7 9.5Z" fill="#A633B7" />
                <path d="M5.5 2.5C5.5 1.67157 4.82843 1 4 1C3.17157 1 2.5 1.67157 2.5 2.5C2.5 3.32843 3.17157 4 4 4C4.82843 4 5.5 3.32843 5.5 2.5ZM6.5 2.5C6.5 3.88071 5.38071 5 4 5C2.61929 5 1.5 3.88071 1.5 2.5C1.5 1.11929 2.61929 0 4 0C5.38071 0 6.5 1.11929 6.5 2.5Z" fill="#A633B7" />
              </svg>
              <span className='text-[10px] font-medium text-[#A633B7] leading-tight'>Auth Required</span>
            </div>
          ) : currentActiveAgent?.is_premium_agent ? (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-3 py-0.5 bg-[#ECC0F8] rounded-tl-xl rounded-br-2xl z-10'>
              <svg width="10" height="9" viewBox="0 0 10 9" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 9C1.85833 9 1.73958 8.95208 1.64375 8.85625C1.54792 8.76042 1.5 8.64167 1.5 8.5C1.5 8.35833 1.54792 8.23958 1.64375 8.14375C1.73958 8.04792 1.85833 8 2 8H8C8.14167 8 8.26042 8.04792 8.35625 8.14375C8.45208 8.23958 8.5 8.35833 8.5 8.5C8.5 8.64167 8.45208 8.76042 8.35625 8.85625C8.26042 8.95208 8.14167 9 8 9H2ZM2.35 7.25C2.10833 7.25 1.89375 7.17083 1.70625 7.0125C1.51875 6.85417 1.40417 6.65417 1.3625 6.4125L0.8625 3.2375C0.845833 3.2375 0.827083 3.23958 0.80625 3.24375C0.785417 3.24792 0.766667 3.25 0.75 3.25C0.541667 3.25 0.364583 3.17708 0.21875 3.03125C0.0729167 2.88542 0 2.70833 0 2.5C0 2.29167 0.0729167 2.11458 0.21875 1.96875C0.364583 1.82292 0.541667 1.75 0.75 1.75C0.958333 1.75 1.13542 1.82292 1.28125 1.96875C1.42708 2.11458 1.5 2.29167 1.5 2.5C1.5 2.55833 1.49375 2.6125 1.48125 2.6625C1.46875 2.7125 1.45417 2.75833 1.4375 2.8L3 3.5L4.5625 1.3625C4.47083 1.29583 4.39583 1.20833 4.3375 1.1C4.27917 0.991667 4.25 0.875 4.25 0.75C4.25 0.541667 4.32292 0.364583 4.46875 0.21875C4.61458 0.0729167 4.79167 0 5 0C5.20833 0 5.38542 0.0729167 5.53125 0.21875C5.67708 0.364583 5.75 0.541667 5.75 0.75C5.75 0.875 5.72083 0.991667 5.6625 1.1C5.60417 1.20833 5.52917 1.29583 5.4375 1.3625L7 3.5L8.5625 2.8C8.54583 2.75833 8.53125 2.7125 8.51875 2.6625C8.50625 2.6125 8.5 2.55833 8.5 2.5C8.5 2.29167 8.57292 2.11458 8.71875 1.96875C8.86458 1.82292 9.04167 1.75 9.25 1.75C9.45833 1.75 9.63542 1.82292 9.78125 1.96875C9.92708 2.11458 10 2.29167 10 2.5C10 2.70833 9.92708 2.88542 9.78125 3.03125C9.63542 3.17708 9.45833 3.25 9.25 3.25C9.23333 3.25 9.21458 3.24792 9.19375 3.24375C9.17292 3.23958 9.15417 3.2375 9.1375 3.2375L8.6375 6.4125C8.59583 6.65417 8.48125 6.85417 8.29375 7.0125C8.10625 7.17083 7.89167 7.25 7.65 7.25H2.35ZM2.35 6.25H7.65L7.975 4.1625L7.4 4.4125C7.18333 4.50417 6.9625 4.52083 6.7375 4.4625C6.5125 4.40417 6.32917 4.27917 6.1875 4.0875L5 2.45L3.8125 4.0875C3.67083 4.27917 3.4875 4.40417 3.2625 4.4625C3.0375 4.52083 2.81667 4.50417 2.6 4.4125L2.025 4.1625L2.35 6.25Z" fill="#340A3B" />
              </svg>
              <span className='text-[10px] font-medium text-[#340A3B] leading-tight'>Premium Agent</span>
            </div>
          ) : (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-3 py-0.5 bg-[#DDE1FF]  rounded-br-2xl z-10'>
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M7 1.5C7 1.36739 6.94728 1.24025 6.85352 1.14648C6.75975 1.05272 6.63261 1 6.5 1H1.5C1.36739 1 1.24025 1.05272 1.14648 1.14648C1.05272 1.24025 1 1.36739 1 1.5V6.29297L1.85352 5.43945L1.96338 5.33984C2.23024 5.12111 2.56599 5.00007 2.91406 5H6.5C6.63261 5 6.75975 4.94728 6.85352 4.85352C6.94728 4.75975 7 4.63261 7 4.5V1.5ZM8 4.5C8 4.89783 7.84185 5.27924 7.56055 5.56055C7.27924 5.84185 6.89783 6 6.5 6H2.91406C2.78148 6.00004 2.65428 6.05272 2.56055 6.14648L1.45947 7.24756C1.33995 7.36705 1.18773 7.44844 1.02197 7.48145C0.856164 7.51442 0.684024 7.49778 0.527832 7.43311C0.371637 7.36841 0.237991 7.25872 0.144043 7.11816C0.0500933 6.97758 2.21922e-05 6.81215 0 6.64307V1.5C0 1.10218 0.158148 0.720758 0.439453 0.439453C0.720758 0.158148 1.10218 0 1.5 0H6.5C6.89782 0 7.27924 0.158149 7.56055 0.439453C7.84185 0.720757 8 1.10218 8 1.5V4.5Z" fill="#00297B" />
                <path d="M11 10.1431C11 10.3122 10.9499 10.4776 10.856 10.6182C10.762 10.7587 10.6284 10.8684 10.4722 10.9331C10.316 10.9978 10.1438 11.0144 9.97803 10.9814C9.833 10.9526 9.69839 10.8866 9.58691 10.7905L9.54053 10.7476L8.43945 9.64648C8.35741 9.56442 8.24972 9.51382 8.13525 9.50244L8.08594 9.5H4.5C4.10217 9.5 3.72076 9.34185 3.43945 9.06055C3.15815 8.77924 3 8.39783 3 8V7.5C3 7.22386 3.22386 7 3.5 7C3.77614 7 4 7.22386 4 7.5V8C4 8.13261 4.05272 8.25975 4.14648 8.35352C4.24025 8.44728 4.36739 8.5 4.5 8.5H8.08594C8.48369 8.50008 8.86525 8.65818 9.14648 8.93945L10 9.79297V5C10 4.86739 9.94728 4.74025 9.85352 4.64648C9.75975 4.55272 9.63261 4.5 9.5 4.5C9.22386 4.5 9 4.27614 9 4C9 3.72386 9.22386 3.5 9.5 3.5C9.89783 3.5 10.2792 3.65815 10.5605 3.93945C10.8419 4.22076 11 4.60217 11 5V10.1431Z" fill="#00297B" />
              </svg>
              <span className='text-[10px] font-medium text-[#00297B] leading-tight'>Chat Agent</span>
            </div>
          )
        )}

        {/* LEFT: Agent Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap">
            {(() => {
              const agentName = (hasActiveAgent ? currentActiveAgent?.agent_name : 'NIA Helper Agent') || ''
              const isNia = /nia/i.test(agentName) && /helper/i.test(agentName)
              if (isNia) {
                return (
                  <span
                    className='flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center overflow-hidden'
                    style={{ background: 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)' }}
                  >
                    <img src={NiaMascotFace} alt='Nia' className='w-full h-full object-cover' />
                  </span>
                )
              }
              const AgentIcon = hasCustomIcon ? Icons[currentActiveAgent.agent_logo] : Icons.Bot
              return AgentIcon ? (
                <span className='flex-shrink-0 w-6 h-6 flex items-center justify-center'>
                  <AgentIcon size={14} className='text-[#585880]' />
                </span>
              ) : null
            })()}

            <span className="text-[#3E3696] font-bold text-xs sm:text-sm md:text-base truncate">
              {hasActiveAgent ? currentActiveAgent?.agent_name : 'NIA Helper Agent'}
            </span>

            {hasActiveAgent && currentActiveAgent?.agent_description && (
              <Tooltip title={currentActiveAgent.agent_description} placement='bottom'>
                <Icons.Info size={14} className='text-[#717196] flex-shrink-0 cursor-help' />
              </Tooltip>
            )}

            {hasActiveAgent && extractMainFunction(currentActiveAgent) && (
              <span
                className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-medium bg-[#EAE8FF] border border-[#DEE4EE] text-[#3E3696] leading-tight truncate max-w-[100px] sm:max-w-[140px]"
                title={extractMainFunction(currentActiveAgent)}
              >
                {extractMainFunction(currentActiveAgent)}
              </span>
            )}

            {hasActiveAgent && currentActiveAgent?.is_locked && (
              <Tooltip title={currentActiveAgent?.lock_title || currentActiveAgent?.lock_message}>
                <Icons.Lock size={14} className='text-[#717196] flex-shrink-0' />
              </Tooltip>
            )}

            {/* Chat / Files tabs — Workspace.js style */}
            <div className="ml-2">
              <Tabs
                activeKey={activeContentTab}
                onChange={handleContentTabChange}
                size="small"
                className="[&_.ant-tabs-nav]:!mb-0 [&_.ant-tabs-nav]:!border-b-0 [&_.ant-tabs-tab]:!text-[#2E2E49] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[14px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-2.5 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#3C3394] [&_.ant-tabs-ink-bar]:!bg-[#3C3394] [&_.ant-tabs-ink-bar]:!h-[2.5px]"
                items={[
                  {
                    key: 'chat',
                    label: (
                      <div className={`flex items-center gap-2.5 transition-colors ${activeContentTab === 'chat' ? 'text-[#3C3394]' : 'text-[#717196]'}`}>
                        <svg width="16" height="16" viewBox="0 0 20 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M19 18.6C18.8667 18.6 18.7417 18.575 18.625 18.525C18.5083 18.475 18.4 18.4 18.3 18.3L16 16H6C5.45 16 4.97917 15.8042 4.5875 15.4125C4.19583 15.0208 4 14.55 4 14V13H15C15.55 13 16.0208 12.8042 16.4125 12.4125C16.8042 12.0208 17 11.55 17 11V4H18C18.55 4 19.0208 4.19583 19.4125 4.5875C19.8042 4.97917 20 5.45 20 6V17.575C20 17.875 19.9 18.1208 19.7 18.3125C19.5 18.5042 19.2667 18.6 19 18.6ZM2 10.175L3.175 9H13V2H2V10.175ZM1 13.6C0.733333 13.6 0.5 13.5042 0.3 13.3125C0.1 13.1208 0 12.875 0 12.575V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H13C13.55 0 14.0208 0.195833 14.4125 0.5875C14.8042 0.979167 15 1.45 15 2V9C15 9.55 14.8042 10.0208 14.4125 10.4125C14.0208 10.8042 13.55 11 13 11H4L1.7 13.3C1.6 13.4 1.49167 13.475 1.375 13.525C1.25833 13.575 1.13333 13.6 1 13.6Z" fill="currentColor" />
                        </svg>
                        <span>Chat</span>
                      </div>
                    )
                  },
                  {
                    key: 'files',
                    label: (
                      <div className={`flex items-center gap-2.5 transition-colors ${activeContentTab === 'files' ? 'text-[#3C3394]' : 'text-[#717196]'}`}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M11 21C11 21.2652 10.8946 21.5196 10.7071 21.7071C10.5196 21.8946 10.2652 22 10 22H4C3.73478 22 3.48043 21.8946 3.29289 21.7071C3.10536 21.5196 3 21.2652 3 21V13C3 12.7348 3.10536 12.4804 3.29289 12.2929C3.48043 12.1054 3.73478 12 4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M16 16C16 16.2652 15.8946 16.5196 15.7071 16.7071C15.5196 16.8946 15.2652 17 15 17H9C8.73478 17 8.48043 16.8946 8.29289 16.7071C8.10536 16.5196 8 16.2652 8 16V8C8 7.73478 8.10536 7.48043 8.29289 7.29289C8.48043 7.10536 8.73478 7 9 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M21 6C20.9999 5.46961 20.7891 4.96099 20.414 4.586L18.414 2.586C18.039 2.2109 17.5304 2.00011 17 2H14C13.7348 2 13.4804 2.10536 13.2929 2.29289C13.1054 2.48043 13 2.73478 13 3V11C13 11.2652 13.1054 11.5196 13.2929 11.7071C13.4804 11.8946 13.7348 12 14 12H20C20.2652 12 20.5196 11.8946 20.7071 11.7071C20.8946 11.5196 21 11.2652 21 11V6Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>Files</span>
                      </div>
                    )
                  }
                ]}
              />
            </div>
          </div>
        </div>
        {/* RIGHT: Action Buttons - Mobile Responsive: Icon-only on mobile, full buttons on desktop */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">



          {/* Change / Select Agent - Mobile Responsive: Icon-only on mobile with tooltip */}
          <Tooltip title={hasActiveAgent ? 'Change Agent' : 'Select Agent'} placement="bottom">
            <button
              onClick={handleChangeAgent}
              className="relative flex items-center gap-1 px-2 py-1.5 sm:py-1 bg-white text-[#5C53C0] rounded-lg transition-all duration-200 font-medium text-[10px] border border-[#5C53C0] whitespace-nowrap"
              aria-label={hasActiveAgent ? 'Change Agent' : 'Select Agent'}
            >
              {(selectedIndustry !== 'all' || selectedDepartment !== 'all' || selectedFunction !== 'all') && (
                <span className='absolute -top-1 -right-1 w-1.5 h-1.5 bg-red-500 rounded-full block' />
              )}
              <svg width='10' height='12' viewBox='0 0 16 18' fill='none' xmlns='http://www.w3.org/2000/svg' className="w-3 h-3 sm:w-2.5 sm:h-3">
                <path d='M1 18C0.716667 18 0.479167 17.9042 0.2875 17.7125C0.0958333 17.5208 0 17.2833 0 17V13C0 12.45 0.195833 11.9792 0.5875 11.5875C0.979167 11.1958 1.45 11 2 11H14C14.55 11 15.0208 11.1958 15.4125 11.5875C15.8042 11.9792 16 12.45 16 13V17C16 17.2833 15.9042 17.5208 15.7125 17.7125C15.5208 17.9042 15.2833 18 15 18H1ZM5 10C3.61667 10 2.4375 9.5125 1.4625 8.5375C0.4875 7.5625 0 6.38333 0 5C0 3.61667 0.4875 2.4375 1.4625 1.4625C2.4375 0.4875 3.61667 0 5 0H11C12.3833 0 13.5625 0.4875 14.5375 1.4625C15.5125 2.4375 16 3.61667 16 5C16 6.38333 15.5125 7.5625 14.5375 8.5375C13.5625 9.5125 12.3833 10 11 10H5ZM2 16H14V13H2V16ZM5 8H11C11.8333 8 12.5417 7.70833 13.125 7.125C13.7083 6.54167 14 5.83333 14 5C14 4.16667 13.7083 3.45833 13.125 2.875C12.5417 2.29167 11.8333 2 11 2H5C4.16667 2 3.45833 2.29167 2.875 2.875C2.29167 3.45833 2 4.16667 2 5C2 5.83333 2.29167 6.54167 2.875 7.125C3.45833 7.70833 4.16667 8 5 8ZM5 6C5.28333 6 5.52083 5.90417 5.7125 5.7125C5.90417 5.52083 6 5.28333 6 5C6 4.71667 5.90417 4.47917 5.7125 4.2875C5.52083 4.09583 5.28333 4 5 4C4.71667 4 4.47917 4.09583 4.2875 4.2875C4.09583 4.47917 4 4.71667 4 5C4 5.28333 4.09583 5.52083 4.2875 5.7125C4.47917 5.90417 4.71667 6 5 6ZM11 6C11.2833 6 11.5208 5.90417 11.7125 5.7125C11.9042 5.52083 12 5.28333 12 5C12 4.71667 11.9042 4.47917 11.7125 4.2875C11.5208 4.09583 11.2833 4 11 4C10.7167 4 10.4792 4.09583 10.2875 4.2875C10.0958 4.47917 10 4.71667 10 5C10 5.28333 10.0958 5.52083 10.2875 5.7125C10.4792 5.90417 10.7167 6 11 6Z' fill='#5C53C0' />
              </svg>
              {/* Mobile Responsive: Hide text on mobile, show on sm and above */}
              <span className="hidden sm:inline text-[10px]">
                {hasActiveAgent ? 'Change Agent' : 'Select Agent'}
              </span>
            </button>
          </Tooltip>



          {/* New Chat - Mobile Responsive: Icon-only on mobile with tooltip */}
          <Tooltip title="New Chat on Same Agent" placement="bottom">
            <button
              onClick={handleStartNewSession}
              className="flex items-center gap-1 px-2 py-1.5 sm:py-1 bg-[#5C53C0] text-white rounded-lg transition-all duration-200 font-medium text-[10px] hover:bg-[#4a4299] whitespace-nowrap"
              aria-label="New Chat on Same Agent"
            >
              <svg width='10' height='12' viewBox='0 0 20 21' fill='none' xmlns='http://www.w3.org/2000/svg' className="w-3 h-3 sm:w-2.5 sm:h-3">
                <path d='M2 20.025C1.45 20.025 0.979167 19.8292 0.5875 19.4375C0.195833 19.0458 0 18.575 0 18.025V4.025C0 3.475 0.195833 3.00417 0.5875 2.6125C0.979167 2.22083 1.45 2.025 2 2.025H8.525C8.85833 2.025 9.10833 2.12917 9.275 2.3375C9.44167 2.54583 9.525 2.775 9.525 3.025C9.525 3.275 9.4375 3.50417 9.2625 3.7125C9.0875 3.92083 8.83333 4.025 8.5 4.025H2V18.025H16V11.5C16 11.1667 16.1042 10.9167 16.3125 10.75C16.5208 10.5833 16.75 10.5 17 10.5C17.25 10.5 17.4792 10.5833 17.6875 10.75C17.8958 10.9167 18 11.1667 18 11.5V18.025C18 18.575 17.8042 19.0458 17.4125 19.4375C17.0208 19.8292 16.55 20.025 16 20.025H2ZM6 13.025V10.6C6 10.3333 6.05 10.0792 6.15 9.8375C6.25 9.59583 6.39167 9.38333 6.575 9.2L15.175 0.6C15.375 0.4 15.6 0.25 15.85 0.15C16.1 0.05 16.35 0 16.6 0C16.8667 0 17.1208 0.05 17.3625 0.15C17.6042 0.25 17.825 0.4 18.025 0.6L19.425 2.025C19.6083 2.225 19.75 2.44583 19.85 2.6875C19.95 2.92917 20 3.175 20 3.425C20 3.675 19.9542 3.92083 19.8625 4.1625C19.7708 4.40417 19.625 4.625 19.425 4.825L10.825 13.425C10.6417 13.6083 10.4292 13.7542 10.1875 13.8625C9.94583 13.9708 9.69167 14.025 9.425 14.025H7C6.71667 14.025 6.47917 13.9292 6.2875 13.7375C6.09583 13.5458 6 13.3083 6 13.025ZM8 12.025H9.4L15.2 6.225L14.5 5.525L13.775 4.825L8 10.6V12.025Z' fill='white' />
              </svg>
              {/* Mobile Responsive: Hide text on mobile, show on sm and above */}
              <span className="hidden sm:inline text-[10px]">New Chat</span>
            </button>
          </Tooltip>

        </div>
      </div>


      {/* Agent Selection Drawer */}
      <Drawer
        title={null}
        placement='right'
        onClose={handleCloseDrawer}
        open={drawerOpen}
        closable={false}
        width={350}
      >
        {/* Header */}
        <div className='flex items-center justify-between pt-[10px]  pb-2 w-full mb-1'>
          <div className='flex flex-row gap-3'>
            <span className='flex items-center'>
              <svg width="14" height="14" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 18C1.45 18 0.979167 17.8042 0.5875 17.4125C0.195833 17.0208 0 16.55 0 16V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H16C16.55 0 17.0208 0.195833 17.4125 0.5875C17.8042 0.979167 18 1.45 18 2V16C18 16.55 17.8042 17.0208 17.4125 17.4125C17.0208 17.8042 16.55 18 16 18H2ZM5 16V2H2V16H5ZM7 16H16V2H7V16Z" fill="#6F6D8A" />
              </svg>

            </span>
            <span className='text-[#3E3696] font-medium text-lg leading-8 tracking-[0.01em] font-sans'>
              {hasActiveAgent ? 'Change Agent' : 'Select Agent'}
            </span>
          </div>
          <button
            onClick={handleCloseDrawer}
            className='text-gray-800 hover:text-gray-600 transition-colors flex items-center justify-center ml-2'
            aria-label='Close panel'
          >
            <Icons.X size={18} />
          </button>
        </div>
        {/* Filters Section */}
        <div className='flex flex-col gap-2 p-3 bg-[#EAE8FF] rounded-2xl mb-2'>
          <div className='text-left font-semibold text-[#3E3696] text-xs'>

            Use the Filters below to find a Specific Agent
          </div>
          <div className='flex flex-col gap-2'>
            <Input
              placeholder='Search agents, actions or docs'
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              allowClear
              prefix={<SearchOutlined style={{ color: '#5C53C0', marginRight: '8px' }} />}
              className='rounded-xl bg-white w-full focus:shadow-md placeholder:text-[#8B8BB9]'
            />

            {showIndustryFilter && (
              <Select
                value={selectedIndustry}
                onChange={handleIndustryChange}
                options={industries}
                popupMatchSelectWidth={false}
                classNames={{ popup: { root: 'custom-select-dropdown' } }}
                suffixIcon={<Icons.ChevronDown size={14} color='#6F6D8A' />}
                className='w-full [&_.ant-select-selector]:!rounded-xl [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69]'
                style={{ boxShadow: '0 1px 4px 0 #eae8ff', border: 'none' }}
                aria-label='Industry filter'
                placeholder="All Industries"
              />
            )}


            <Select
              value={selectedDepartment}
              onChange={handleDepartmentChange}
              options={departments}
              popupMatchSelectWidth={false}
              classNames={{ popup: { root: 'custom-select-dropdown' } }}
              suffixIcon={<Icons.ChevronDown size={14} color='#6F6D8A' />}
              className='w-full [&_.ant-select-selector]:!rounded-xl [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69]'
              style={{ boxShadow: '0 1px 4px 0 #eae8ff', border: 'none' }}
              aria-label='Department filter'
            />

            <Select
              value={selectedFunction}
              onChange={setSelectedFunction}
              options={functions}
              popupMatchSelectWidth={false}
              classNames={{ popup: { root: 'custom-select-dropdown' } }}
              suffixIcon={<Icons.ChevronDown size={14} color='#6F6D8A' />}
              className='w-full [&_.ant-select-selector]:!rounded-xl [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69]'
              style={{ boxShadow: '0 1px 4px 0 #eae8ff', border: 'none' }}
              aria-label='Function filter'
            />

          </div>
        </div>



        {/* Results Count */}
        <div className='text-right font-normal  text-xs text-[#717196] mb-3'>
          {filteredAgents.length} {filteredAgents.length === 1 ? 'Agent' : 'Agents'} found
        </div>

        {/* Agent Cards Grid */}
        <div className='grid grid-cols-2 gap-2 pr-0.5 justify-center w-full [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent' style={{ maxHeight: 'calc(100vh - 296px)', overflowY: 'auto' }}>
          {filteredAgents.map((agent) => {
            const Icon = getAgentIcon(agent.agent_logo)
            const isActive = currentActiveAgent?.agent_id === agent.agent_id
            const is_favorite = optimisticFavorites[agent.agent_id] ?? agent.is_favorite
            const isAssigned = agent.is_assigned === true
            let buttonBgClass
            if (isActive) {
              buttonBgClass = 'bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400'
            } else if (agent.is_locked || !isAssigned) {
              buttonBgClass = 'bg-gray-200 opacity-60 cursor-not-allowed'
            } else {
              buttonBgClass = 'bg-gray-200 hover:shadow-md hover:-translate-y-0.5 cursor-pointer'
            }
            const lockTooltip = isAssigned
              ? 'Agent is locked in your organization'
              : "Contact your team owner to request access."
            const extraFunctionsTitle = agent.functions && agent.functions.length > 1
              ? agent.functions.slice(1).map(f => f.function_name).join(', ')
              : ''
            return (
              <button
                key={agent.agent_id}
                type='button'
                disabled={agent.is_locked || !isAssigned}
                onClick={() => isAssigned && !agent.is_locked && (agent.is_premium_agent ? setPremiumModalAgent(agent) : agentClickHandler(agent))}
                className={`
                  relative mt-1 p-0.5 rounded-2xl transition
                  flex items-center justify-center text-left group
                  w-full h-[100px] overflow-hidden border
                  ${buttonBgClass}
                `}
                aria-pressed={isActive}
                aria-label={`Open ${agent.agent_name}`}
                style={{ padding: 0 }}
              >
                {isActive && (
                  <div className='absolute inset-2 rounded-2xl bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 blur-lg opacity-30 -z-10' />
                )}
                <div
                  className={`
                    bg-white rounded-xl p-2.5 h-full w-full 
                    flex flex-col relative overflow-hidden
                    ${isActive ? 'ring-1 ring-indigo-300' : ''}
                  `}
                  style={{ minWidth: 0, minHeight: 0 }}
                >
                  <div className='flex-1 flex flex-col min-w-0'>
                    <div className='flex items-start justify-between mb-1 min-w-0'>
                      <div className='flex flex-nowrap items-center gap-1 max-w-[85%] min-w-0'>
                        {agent.functions && agent.functions.length > 0 && (
                          <>
                            <span
                              className='px-2 py-0.5 text-[8px] font-medium text-[#717196] bg-[#EAE8FF] rounded-lg leading-tight truncate'
                              title={agent.functions[0].function_name}
                            >
                              {agent.functions[0].function_name}
                            </span>
                            {agent.functions.length > 1 && (
                              <Tooltip
                                title={extraFunctionsTitle}
                                placement="top"
                              >
                                <span className='px-1.5 py-0.5 text-[8px] font-medium text-[#717196] bg-[#EAE8FF] rounded-lg leading-tight cursor-help'>
                                  +{agent.functions.length - 1}
                                </span>
                              </Tooltip>
                            )}
                          </>
                        )}
                      </div>
                      {/* Heart button */}
                      <span className='flex-shrink-0 flex items-center'>

                        {isAssigned && !agent.is_locked ? (
                          <button
                            type='button'
                            aria-label={is_favorite ? "Unfavorite agent" : "Favorite agent"}
                            className="bg-none border-none p-0 m-0 cursor-pointer"
                            onClick={e => {
                              e.stopPropagation()
                              onFavoriteClick(agent)
                            }}
                          >
                            {is_favorite
                              ? <Icons.Heart fill='red' color='red' size={16} className='text-gray-500 shrink-0 animate-pulse' />
                              : <Icons.Heart size={16} className='text-gray-500 shrink-0' />
                            }
                          </button>
                        ) : (
                          <Tooltip title={lockTooltip}>
                            <Icons.Lock size={16} className='text-gray-500 shrink-0' />
                          </Tooltip>
                        )}
                      </span>
                    </div>
                    <div className='flex items-center gap-1 min-w-0'>
                      <span className='flex items-center gap-1.5 min-w-0'>
                        <Icon className='w-5 h-5 text-[#5C53C0] flex-shrink-0' />
                        <div className='text-sm font-medium text-[#3E3696] leading-tight pb-0.5 max-w-[150px] overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer min-w-0 align-middle' title={agent.agent_name} style={{ display: 'inline-block', verticalAlign: 'middle', minWidth: 0 }}>
                          {agent.agent_name}
                        </div>
                      </span>
                    </div>
                    <div className='text-[11px] text-[#57557A] line-clamp-2 break-words max-w-full mt-1 overflow-hidden'
                      style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}
                      title={agent.tagline || agent.agent_description || 'No description'}>
                      {agent.tagline || agent.agent_description || 'No description'}
                    </div>
                  </div>
                </div>
              </button>
            )
          })}

          {filteredAgents.length === 0 && (
            <div className='w-full text-center text-gray-400 py-10'>
              No agents found
            </div>
          )}
        </div>
      </Drawer>

      <PremiumAgentModal
        agent={premiumModalAgent}
        onClose={() => setPremiumModalAgent(null)}
        onContinue={() => setDrawerOpen(false)}
      />
    </div>
  )
}

CurrentAgentIndicator.propTypes = {
  collapsed: PropTypes.bool,
  isMobile: PropTypes.bool,
  onContentTabChange: PropTypes.func,
}

export default CurrentAgentIndicator