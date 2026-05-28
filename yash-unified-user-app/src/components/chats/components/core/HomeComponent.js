import React, { useEffect, useState, useRef, useMemo } from 'react'
import { mascotFace as NiaMascotFace, mascotFaceUrl } from '../../../../utils/brandAssets'
import { useLocation, useNavigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import InputComponent from '../input/InputComponent'

import * as Icons from 'lucide-react'
import { Input, Select, Tooltip } from 'antd'
import PremiumAgentModal from './PremiumAgentInWorkspaceModal'
import { SearchOutlined } from '@ant-design/icons'
import {
  setCurrentActiveAgent,
  setMessageToEmptyForChat,
  setNewConversations,
  setCurrentActiveSession,
  setCurrentActiveTabforSwitch,
  setActiveSidebarContent
} from '../../../../redux/features/chat/chatSlice'
import { useDispatch, useSelector } from 'react-redux'
import { getAgentCards, invokeServerBackend, masterFilterAgents, createFavorite } from '../../../../redux/features/chat/chatActions'

import { generalChatPrompts, routes, SHOW_INDUSTRY_FILTER } from '../../../../utils/constants'

// === Helpers ===

function hasAgentForIndustry(agents, indName) {
  return agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName)
  )
}

function hasAgentForDept(agents, indName, deptName) {
  return agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName) &&
    agent.departments?.some(dept => dept.department_name === deptName)
  )
}

function hasAgentForFunc(agents, indName, deptName, funcName) {
  return agents.some(agent =>
    agent.industries?.some(ind => ind.industry_name === indName) &&
    agent.departments?.some(dept => dept.department_name === deptName) &&
    agent.functions?.some(fn => fn.function_name === funcName)
  )
}

function alphabetical(a, b) {
  return a.localeCompare(b)
}

function collectDepartmentsAndFunctions(industryObj, agents, indName, selectedDepartment, departmentsSet, functionsSet) {
  for (const departmentObj of industryObj.departments || []) {
    const deptName = departmentObj.department_name
    if (!deptName || deptName.toLowerCase() === 'all departments') continue
    if (hasAgentForDept(agents, indName, deptName)) {
      departmentsSet.add(deptName)
    }
    if (selectedDepartment !== 'all' && deptName !== selectedDepartment) continue
    for (const functionObj of departmentObj.functions || []) {
      const funcName = functionObj.function_name
      if (funcName && hasAgentForFunc(agents, indName, deptName, funcName)) {
        functionsSet.add(funcName)
      }
    }
  }
}

function buildSelectOptions(set, allLabel) {
  return [
    { value: 'all', label: allLabel },
    ...[...set].sort(alphabetical).map(val => ({ value: val, label: val })),
  ]
}

function extractIndustryDepartmentFunctionOptions(masterData = [], agents = [], selectedIndustry = 'all', selectedDepartment = 'all') {
  const industriesSet = new Set()
  const departmentsSet = new Set()
  const functionsSet = new Set()

  for (const industryObj of masterData) {
    const indName = industryObj.industry_name
    if (!indName) continue
    if (hasAgentForIndustry(agents, indName)) {
      industriesSet.add(indName)
    }
    if (selectedIndustry !== 'all' && indName !== selectedIndustry) continue
    collectDepartmentsAndFunctions(industryObj, agents, indName, selectedDepartment, departmentsSet, functionsSet)
  }

  return {
    industries: buildSelectOptions(industriesSet, 'All Industries'),
    departments: buildSelectOptions(departmentsSet, 'All Departments'),
    functions: buildSelectOptions(functionsSet, 'All Functions'),
  }
}

function agentNestedMatch(agent, selectedIndustry, selectedDepartment, selectedFunction) {
  const industryMatch = selectedIndustry === 'all' || !selectedIndustry ||
    agent.industries?.some(ind => ind.industry_name === selectedIndustry)

  const departmentMatch = selectedDepartment === 'all' || !selectedDepartment ||
    agent.departments?.some(dept => dept.department_name === selectedDepartment)

  const functionMatch = selectedFunction === 'all' || !selectedFunction ||
    agent.functions?.some(fn => fn.function_name === selectedFunction)

  return industryMatch && departmentMatch && functionMatch
}

// === Skeleton Component ===

function SkeletonCard() {
  return (
    <li>
      <div
        className='relative mt-1 p-0.5 rounded-2xl flex items-center justify-center text-left w-[192px] min-w-[192px] h-[100px] overflow-hidden border bg-gray-200 animate-pulse'
        style={{ padding: 0 }}
      >
        <div className='bg-white rounded-xl p-2.5 h-full w-full flex flex-col relative overflow-hidden'>
          <div className='flex-1 flex flex-col min-w-0'>
            <div className='flex items-start justify-between mb-1 min-w-0'>
              <div className='h-4 bg-gray-200 rounded w-16' />
              <div className='h-4 w-4 bg-gray-200 rounded-full' />
            </div>
            <div className='flex items-center gap-1.5 mt-2'>
              <div className='w-5 h-5 bg-gray-200 rounded-full flex-shrink-0' />
              <div className='h-4 bg-gray-200 rounded w-24' />
            </div>
            <div className='mt-2 space-y-1'>
              <div className='h-2 bg-gray-200 rounded w-full' />
              <div className='h-2 bg-gray-200 rounded w-2/3' />
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

const SKELETON_KEYS = [
  'sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5',
  'sk-6', 'sk-7', 'sk-8', 'sk-9', 'sk-10',
  'sk-11', 'sk-12', 'sk-13', 'sk-14', 'sk-15',
  'sk-16', 'sk-17', 'sk-18', 'sk-19', 'sk-20',
]

// === Agent Card Component ===

function getAgentCardClassName(isActive, isLockedOrUnassigned) {
  const base = 'relative mt-1 p-0.5 rounded-2xl transition flex items-center justify-center text-left group w-[192px] min-w-[192px] h-[100px] overflow-hidden border'
  if (isActive) return `${base} bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400`
  if (isLockedOrUnassigned) return `${base} bg-gray-200 opacity-60 cursor-not-allowed`
  return `${base} bg-gray-200 hover:shadow-md hover:-translate-y-0.5 cursor-pointer`
}

function AgentCard({ agent, isActive, isFavorite, onFavoriteClick, onTopicClick }) {
  const Icon = (agent.agent_logo && Icons[agent.agent_logo]) || Icons.Bot
  const isAssigned = agent.is_assigned === true
  const isEnabled = agent.is_enabled !== false
  const isLockedOrUnassigned = agent.is_locked || !isEnabled || !isAssigned

  const heartIcon = isFavorite
    ? <Icons.Heart fill='#C21020' color='#C21020' size={16} className='text-gray-500 shrink-0' />
    : <svg width="16" height="16" viewBox="0 0 20 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 17.675C9.76667 17.675 9.52917 17.6333 9.2875 17.55C9.04583 17.4667 8.83333 17.3333 8.65 17.15L6.925 15.575C5.15833 13.9583 3.5625 12.3542 2.1375 10.7625C0.7125 9.17083 0 7.41667 0 5.5C0 3.93333 0.525 2.625 1.575 1.575C2.625 0.525 3.93333 0 5.5 0C6.38333 0 7.21667 0.1875 8 0.5625C8.78333 0.9375 9.45 1.45 10 2.1C10.55 1.45 11.2167 0.9375 12 0.5625C12.7833 0.1875 13.6167 0 14.5 0C16.0667 0 17.375 0.525 18.425 1.575C19.475 2.625 20 3.93333 20 5.5C20 7.41667 19.2917 9.175 17.875 10.775C16.4583 12.375 14.85 13.9833 13.05 15.6L11.35 17.15C11.1667 17.3333 10.9542 17.4667 10.7125 17.55C10.4708 17.6333 10.2333 17.675 10 17.675ZM9.05 4.1C8.56667 3.41667 8.05 2.89583 7.5 2.5375C6.95 2.17917 6.28333 2 5.5 2C4.5 2 3.66667 2.33333 3 3C2.33333 3.66667 2 4.5 2 5.5C2 6.36667 2.30833 7.2875 2.925 8.2625C3.54167 9.2375 4.27917 10.1833 5.1375 11.1C5.99583 12.0167 6.87917 12.875 7.7875 13.675C8.69583 14.475 9.43333 15.1333 10 15.65C10.5667 15.1333 11.3042 14.475 12.2125 13.675C13.1208 12.875 14.0042 12.0167 14.8625 11.1C15.7208 10.1833 16.4583 9.2375 17.075 8.2625C17.6917 7.2875 18 6.36667 18 5.5C18 4.5 17.6667 3.66667 17 3C16.3333 2.33333 15.5 2 14.5 2C13.7167 2 13.05 2.17917 12.5 2.5375C11.95 2.89583 11.4333 3.41667 10.95 4.1C10.8333 4.26667 10.6917 4.39167 10.525 4.475C10.3583 4.55833 10.1833 4.6 10 4.6C9.81667 4.6 9.64167 4.55833 9.475 4.475C9.30833 4.39167 9.16667 4.26667 9.05 4.1Z" fill="#3C3394" />
    </svg>


  const lockTooltipTitle = agent.is_locked
    ? (agent.lock_title || agent.lock_message)
    : !isEnabled
      ? (agent.disable_title || agent.disable_message)
      : null

  return (
    <li>
      <button
        type='button'
        disabled={isLockedOrUnassigned}
        onClick={() => onTopicClick(agent)}
        className={getAgentCardClassName(isActive, isLockedOrUnassigned)}
        aria-pressed={isActive}
        aria-label={`Open ${agent.agent_name}`}
        style={{ padding: 0 }}
      >
        {isActive && (
          <div className='absolute inset-2 rounded-2xl bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 blur-lg opacity-30 -z-10' />
        )}
        <div
          className={`bg-white rounded-xl p-2.5 h-full w-full flex flex-col relative overflow-hidden${isActive ? ' ring-1 ring-indigo-300' : ''}`}
          style={{ minWidth: 0, minHeight: 0 }}
        >
          {agent.is_mcp ? (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-0.5 bg-[#F6E2FB] rounded-tl-xl rounded-br-2xl z-10'>
              <svg width="11" height="10" viewBox="0 0 11 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10.1464 3.14645C10.3417 2.95118 10.6582 2.95118 10.8535 3.14645C11.0487 3.34171 11.0487 3.65822 10.8535 3.85348L8.85348 5.85348C8.65822 6.04874 8.34171 6.04874 8.14645 5.85348L7.14645 4.85348C6.95118 4.65822 6.95118 4.34171 7.14645 4.14645C7.34171 3.95118 7.65822 3.95118 7.85348 4.14645L8.49996 4.79293L10.1464 3.14645Z" fill="#A633B7" />
                <path d="M7 9.5V8.5C7 8.10217 6.84185 7.72076 6.56055 7.43945C6.27924 7.15815 5.89782 7 5.5 7H2.5C2.10218 7 1.72076 7.15815 1.43945 7.43945C1.15815 7.72076 1 8.10217 1 8.5V9.5C1 9.77614 0.776142 10 0.5 10C0.223858 10 0 9.77614 0 9.5V8.5C0 7.83696 0.263581 7.20126 0.732422 6.73242C1.20126 6.26358 1.83696 6 2.5 6H5.5C6.16304 6 6.79874 6.26358 7.26758 6.73242C7.73642 7.20126 8 7.83696 8 8.5V9.5C8 9.77614 7.77614 10 7.5 10C7.22386 10 7 9.77614 7 9.5Z" fill="#A633B7" />
                <path d="M5.5 2.5C5.5 1.67157 4.82843 1 4 1C3.17157 1 2.5 1.67157 2.5 2.5C2.5 3.32843 3.17157 4 4 4C4.82843 4 5.5 3.32843 5.5 2.5ZM6.5 2.5C6.5 3.88071 5.38071 5 4 5C2.61929 5 1.5 3.88071 1.5 2.5C1.5 1.11929 2.61929 0 4 0C5.38071 0 6.5 1.11929 6.5 2.5Z" fill="#A633B7" />
              </svg>
              <span className='text-[10px] font-medium text-[#A633B7] leading-tight'>Auth Required</span>
            </div>
          ) : agent.is_premium_agent ? (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-0.5 bg-[#ECC0F8] rounded-tl-xl rounded-br-2xl z-10'>
              <svg width="10" height="9" viewBox="0 0 10 9" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 9C1.85833 9 1.73958 8.95208 1.64375 8.85625C1.54792 8.76042 1.5 8.64167 1.5 8.5C1.5 8.35833 1.54792 8.23958 1.64375 8.14375C1.73958 8.04792 1.85833 8 2 8H8C8.14167 8 8.26042 8.04792 8.35625 8.14375C8.45208 8.23958 8.5 8.35833 8.5 8.5C8.5 8.64167 8.45208 8.76042 8.35625 8.85625C8.26042 8.95208 8.14167 9 8 9H2ZM2.35 7.25C2.10833 7.25 1.89375 7.17083 1.70625 7.0125C1.51875 6.85417 1.40417 6.65417 1.3625 6.4125L0.8625 3.2375C0.845833 3.2375 0.827083 3.23958 0.80625 3.24375C0.785417 3.24792 0.766667 3.25 0.75 3.25C0.541667 3.25 0.364583 3.17708 0.21875 3.03125C0.0729167 2.88542 0 2.70833 0 2.5C0 2.29167 0.0729167 2.11458 0.21875 1.96875C0.364583 1.82292 0.541667 1.75 0.75 1.75C0.958333 1.75 1.13542 1.82292 1.28125 1.96875C1.42708 2.11458 1.5 2.29167 1.5 2.5C1.5 2.55833 1.49375 2.6125 1.48125 2.6625C1.46875 2.7125 1.45417 2.75833 1.4375 2.8L3 3.5L4.5625 1.3625C4.47083 1.29583 4.39583 1.20833 4.3375 1.1C4.27917 0.991667 4.25 0.875 4.25 0.75C4.25 0.541667 4.32292 0.364583 4.46875 0.21875C4.61458 0.0729167 4.79167 0 5 0C5.20833 0 5.38542 0.0729167 5.53125 0.21875C5.67708 0.364583 5.75 0.541667 5.75 0.75C5.75 0.875 5.72083 0.991667 5.6625 1.1C5.60417 1.20833 5.52917 1.29583 5.4375 1.3625L7 3.5L8.5625 2.8C8.54583 2.75833 8.53125 2.7125 8.51875 2.6625C8.50625 2.6125 8.5 2.55833 8.5 2.5C8.5 2.29167 8.57292 2.11458 8.71875 1.96875C8.86458 1.82292 9.04167 1.75 9.25 1.75C9.45833 1.75 9.63542 1.82292 9.78125 1.96875C9.92708 2.11458 10 2.29167 10 2.5C10 2.70833 9.92708 2.88542 9.78125 3.03125C9.63542 3.17708 9.45833 3.25 9.25 3.25C9.23333 3.25 9.21458 3.24792 9.19375 3.24375C9.17292 3.23958 9.15417 3.2375 9.1375 3.2375L8.6375 6.4125C8.59583 6.65417 8.48125 6.85417 8.29375 7.0125C8.10625 7.17083 7.89167 7.25 7.65 7.25H2.35ZM2.35 6.25H7.65L7.975 4.1625L7.4 4.4125C7.18333 4.50417 6.9625 4.52083 6.7375 4.4625C6.5125 4.40417 6.32917 4.27917 6.1875 4.0875L5 2.45L3.8125 4.0875C3.67083 4.27917 3.4875 4.40417 3.2625 4.4625C3.0375 4.52083 2.81667 4.50417 2.6 4.4125L2.025 4.1625L2.35 6.25Z" fill="#340A3B" />
              </svg>
              <span className='text-[10px] font-medium text-[#340A3B] leading-tight'>Premium Agent</span>
            </div>
          ) : (
            <div className='absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-0.5 bg-[#DDE1FF] rounded-tl-xl rounded-br-2xl z-10'>
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M7 1.5C7 1.36739 6.94728 1.24025 6.85352 1.14648C6.75975 1.05272 6.63261 1 6.5 1H1.5C1.36739 1 1.24025 1.05272 1.14648 1.14648C1.05272 1.24025 1 1.36739 1 1.5V6.29297L1.85352 5.43945L1.96338 5.33984C2.23024 5.12111 2.56599 5.00007 2.91406 5H6.5C6.63261 5 6.75975 4.94728 6.85352 4.85352C6.94728 4.75975 7 4.63261 7 4.5V1.5ZM8 4.5C8 4.89783 7.84185 5.27924 7.56055 5.56055C7.27924 5.84185 6.89783 6 6.5 6H2.91406C2.78148 6.00004 2.65428 6.05272 2.56055 6.14648L1.45947 7.24756C1.33995 7.36705 1.18773 7.44844 1.02197 7.48145C0.856164 7.51442 0.684024 7.49778 0.527832 7.43311C0.371637 7.36841 0.237991 7.25872 0.144043 7.11816C0.0500933 6.97758 2.21922e-05 6.81215 0 6.64307V1.5C0 1.10218 0.158148 0.720758 0.439453 0.439453C0.720758 0.158148 1.10218 0 1.5 0H6.5C6.89782 0 7.27924 0.158149 7.56055 0.439453C7.84185 0.720757 8 1.10218 8 1.5V4.5Z" fill="#00297B" />
                <path d="M11 10.1431C11 10.3122 10.9499 10.4776 10.856 10.6182C10.762 10.7587 10.6284 10.8684 10.4722 10.9331C10.316 10.9978 10.1438 11.0144 9.97803 10.9814C9.833 10.9526 9.69839 10.8866 9.58691 10.7905L9.54053 10.7476L8.43945 9.64648C8.35741 9.56442 8.24972 9.51382 8.13525 9.50244L8.08594 9.5H4.5C4.10217 9.5 3.72076 9.34185 3.43945 9.06055C3.15815 8.77924 3 8.39783 3 8V7.5C3 7.22386 3.22386 7 3.5 7C3.77614 7 4 7.22386 4 7.5V8C4 8.13261 4.05272 8.25975 4.14648 8.35352C4.24025 8.44728 4.36739 8.5 4.5 8.5H8.08594C8.48369 8.50008 8.86525 8.65818 9.14648 8.93945L10 9.79297V5C10 4.86739 9.94728 4.74025 9.85352 4.64648C9.75975 4.55272 9.63261 4.5 9.5 4.5C9.22386 4.5 9 4.27614 9 4C9 3.72386 9.22386 3.5 9.5 3.5C9.89783 3.5 10.2792 3.65815 10.5605 3.93945C10.8419 4.22076 11 4.60217 11 5V10.1431Z" fill="#00297B" />
              </svg>
              <span className='text-[10px] font-medium text-[#00297B] leading-tight'>Chat Agent</span>
            </div>
          )}


          <div className='flex-1 flex flex-col min-w-0'>
            <div className='flex items-start justify-between  min-w-0'>
              <div className='flex flex-nowrap items-center gap-1 mt-2.5 max-w-[85%] min-w-0'>
                {agent.functions?.length > 0 && (
                  <>
                    <span className='px-1  text-[8px] font-medium text-[#414167] bg-[#EAE8FF] border border-[#DEE4EE] rounded-[4px] leading-tight truncate'>
                      <Tooltip title={agent.functions[0].function_name} placement="top">
                        {agent.functions[0].function_name}
                      </Tooltip>
                    </span>
                    {agent.functions.length > 1 && (
                      <Tooltip
                        title={agent.functions.slice(1).map(f => f.function_name).join(', ')}
                        placement="top"
                      >
                        <span className='px-1  text-[8px] font-medium  text-[#414167] bg-[#EAE8FF] border border-[#DEE4EE] rounded-[4px] leading-tight cursor-help flex-shrink-0'>
                          +{agent.functions.length - 1}
                        </span>
                      </Tooltip>
                    )}
                  </>
                )}

              </div>
              <span className='flex-shrink-0 flex items-center'>
                {isLockedOrUnassigned ? (
                  <Tooltip title={lockTooltipTitle}>
                    <Icons.Lock size={16} className='text-gray-500 shrink-0' />
                  </Tooltip>
                ) : (
                  <button
                    type='button'
                    aria-label={isFavorite ? 'Unfavorite agent' : 'Favorite agent'}
                    className='bg-none border-none p-0 m-0 cursor-pointer'
                    onClick={e => {
                      e.stopPropagation()
                      onFavoriteClick(agent)
                    }}
                  >
                    {heartIcon}
                  </button>
                )}
              </span>
            </div>
            <div className='flex items-center gap-1 min-w-0'>
              <span className='flex items-center gap-1.5 min-w-0'>
                {(() => {
                  const agentName = agent.agent_name || ''
                  const isNia = /nia/i.test(agentName) && /helper/i.test(agentName)
                  if (isNia) {
                    return (
                      <span
                        className='flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center overflow-hidden'
                        style={{ background: 'linear-gradient(90deg, rgba(92, 83, 192, 0.3) -122.66%, rgba(234, 232, 255, 0.3) 67.98%)' }}
                      >
                        <img src={NiaMascotFace} alt='Nia' className='w-full h-full object-cover' />
                      </span>
                    )
                  }
                  return <Icon className='w-5 h-5 text-[#5C53C0] flex-shrink-0' />
                })()}
                <div
                  className='text-sm font-medium text-[#3E3696] leading-tight pb-0.5 max-w-[150px] overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer min-w-0 align-middle'
                  style={{ display: 'inline-block', verticalAlign: 'middle', minWidth: 0 }}
                >
                  <Tooltip title={agent.agent_name} placement="top">
                    {agent.agent_name}
                  </Tooltip>
                </div>
              </span>
            </div>
            <div
              className='text-[11px] text-[#57557A] line-clamp-2 break-words max-w-full mt-1 overflow-hidden'
              style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}
            >
              <Tooltip title={agent.tagline || agent.agent_description || 'No Description'} placement="top">
                {agent.tagline || agent.agent_description || 'No Description'}
              </Tooltip>
            </div>
          </div>
        </div>
      </button>
    </li>
  )
}

const AllAgentsIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M1 18C0.716667 18 0.479167 17.9042 0.2875 17.7125C0.0958333 17.5208 0 17.2833 0 17V13C0 12.45 0.195833 11.9792 0.5875 11.5875C0.979167 11.1958 1.45 11 2 11H14C14.55 11 15.0208 11.1958 15.4125 11.5875C15.8042 11.9792 16 12.45 16 13V17C16 17.2833 15.9042 17.5208 15.7125 17.7125C15.5208 17.9042 15.2833 18 15 18H1ZM5 10C3.61667 10 2.4375 9.5125 1.4625 8.5375C0.4875 7.5625 0 6.38333 0 5C0 3.61667 0.4875 2.4375 1.4625 1.4625C2.4375 0.4875 3.61667 0 5 0H11C12.3833 0 13.5625 0.4875 14.5375 1.4625C15.5125 2.4375 16 3.61667 16 5C16 6.38333 15.5125 7.5625 14.5375 8.5375C13.5625 9.5125 12.3833 10 11 10H5ZM2 16H14V13H2V16ZM5 8H11C11.8333 8 12.5417 7.70833 13.125 7.125C13.7083 6.54167 14 5.83333 14 5C14 4.16667 13.7083 3.45833 13.125 2.875C12.5417 2.29167 11.8333 2 11 2H5C4.16667 2 3.45833 2.29167 2.875 2.875C2.29167 3.45833 2 4.16667 2 5C2 5.83333 2.29167 6.54167 2.875 7.125C3.45833 7.70833 4.16667 8 5 8ZM5 6C5.28333 6 5.52083 5.90417 5.7125 5.7125C5.90417 5.52083 6 5.28333 6 5C6 4.71667 5.90417 4.47917 5.7125 4.2875C5.52083 4.09583 5.28333 4 5 4C4.71667 4 4.47917 4.09583 4.2875 4.2875C4.09583 4.47917 4 4.71667 4 5C4 5.28333 4.09583 5.52083 4.2875 5.7125C4.47917 5.90417 4.71667 6 5 6ZM11 6C11.2833 6 11.5208 5.90417 11.7125 5.7125C11.9042 5.52083 12 5.28333 12 5C12 4.71667 11.9042 4.47917 11.7125 4.2875C11.5208 4.09583 11.2833 4 11 4C10.7167 4 10.4792 4.09583 10.2875 4.2875C10.0958 4.47917 10 4.71667 10 5C10 5.28333 10.0958 5.52083 10.2875 5.7125C10.4792 5.90417 10.7167 6 11 6Z" fill="currentColor" />
  </svg>
)

const PremiumAgentsIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 18C3.71667 18 3.47917 17.9042 3.2875 17.7125C3.09583 17.5208 3 17.2833 3 17C3 16.7167 3.09583 16.4792 3.2875 16.2875C3.47917 16.0958 3.71667 16 4 16H16C16.2833 16 16.5208 16.0958 16.7125 16.2875C16.9042 16.4792 17 16.7167 17 17C17 17.2833 16.9042 17.5208 16.7125 17.7125C16.5208 17.9042 16.2833 18 16 18H4ZM4.7 14.5C4.21667 14.5 3.7875 14.3417 3.4125 14.025C3.0375 13.7083 2.80833 13.3083 2.725 12.825L1.725 6.475C1.69167 6.475 1.65417 6.47917 1.6125 6.4875C1.57083 6.49583 1.53333 6.5 1.5 6.5C1.08333 6.5 0.729167 6.35417 0.4375 6.0625C0.145833 5.77083 0 5.41667 0 5C0 4.58333 0.145833 4.22917 0.4375 3.9375C0.729167 3.64583 1.08333 3.5 1.5 3.5C1.91667 3.5 2.27083 3.64583 2.5625 3.9375C2.85417 4.22917 3 4.58333 3 5C3 5.11667 2.9875 5.225 2.9625 5.325C2.9375 5.425 2.90833 5.51667 2.875 5.6L6 7L9.125 2.725C8.94167 2.59167 8.79167 2.41667 8.675 2.2C8.55833 1.98333 8.5 1.75 8.5 1.5C8.5 1.08333 8.64583 0.729167 8.9375 0.4375C9.22917 0.145833 9.58333 0 10 0C10.4167 0 10.7708 0.145833 11.0625 0.4375C11.3542 0.729167 11.5 1.08333 11.5 1.5C11.5 1.75 11.4417 1.98333 11.325 2.2C11.2083 2.41667 11.0583 2.59167 10.875 2.725L14 7L17.125 5.6C17.0917 5.51667 17.0625 5.425 17.0375 5.325C17.0125 5.225 17 5.11667 17 5C17 4.58333 17.1458 4.22917 17.4375 3.9375C17.7292 3.64583 18.0833 3.5 18.5 3.5C18.9167 3.5 19.2708 3.64583 19.5625 3.9375C19.8542 4.22917 20 4.58333 20 5C20 5.41667 19.8542 5.77083 19.5625 6.0625C19.2708 6.35417 18.9167 6.5 18.5 6.5C18.4667 6.5 18.4292 6.49583 18.3875 6.4875C18.3458 6.47917 18.3083 6.475 18.275 6.475L17.275 12.825C17.1917 13.3083 16.9625 13.7083 16.5875 14.025C16.2125 14.3417 15.7833 14.5 15.3 14.5H4.7ZM4.7 12.5H15.3L15.95 8.325L14.8 8.825C14.3667 9.00833 13.925 9.04167 13.475 8.925C13.025 8.80833 12.6583 8.55833 12.375 8.175L10 4.9L7.625 8.175C7.34167 8.55833 6.975 8.80833 6.525 8.925C6.075 9.04167 5.63333 9.00833 5.2 8.825L4.05 8.325L4.7 12.5Z" fill="currentColor" />
  </svg>
)

const TABS = [
  { key: 'all', label: 'All Agents', Icon: AllAgentsIcon },
  { key: 'premium', label: 'Premium Agents', Icon: PremiumAgentsIcon },
  { key: 'favorites', label: 'Favourite Agents', Icon: null },
]


const HomeComponent = ({
  input,
  loading,
  uploadedFiles,
  uploadingFiles,
  onInputChange,
  handleSendMessage,
  handleUploadFile,
  onTextAreaEnhance,
  handleRemoveFile,
  handleRemoveUploadingFile,
  onSparkle,
  promptEnhancerLoading,
  handleSpeechToggle,
  speechToText,
  allAgentCards,
  allAgentCardsLoading,

  setInput,
  onFilesDrop
}) => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { currentActiveAgent, currentActiveTeams, currentActiveTabforSwitch } = useSelector(
    state => state.chat
  )
  const location = useLocation()
  const [activeTab, setActiveTab] = useState('all')
  const isAgentView = currentActiveTabforSwitch === 'agents' && location.pathname === routes.USER_AGENTS

  const agents = useSelector(state => state.chat.allAgentCards?.data) || []
  const masterFilterAgentsData = useSelector(state => state.chat.masterFilterAgents?.data) || []
  const { activeSidebarContent } = useSelector(state => state.chat)

  const [industryOpen, setIndustryOpen] = useState(false)
  const [departmentOpen, setDepartmentOpen] = useState(false)
  const [functionOpen, setFunctionOpen] = useState(false)
  const [optimisticFavorites, setOptimisticFavorites] = useState({})

  const [selectedIndustry, setSelectedIndustry] = useState('all')
  const [selectedDepartment, setSelectedDepartment] = useState('all')
  const [selectedFunction, setSelectedFunction] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const cardsContainerRef = useRef(null)
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [premiumModalAgent, setPremiumModalAgent] = useState(null)
  const [mascotHovered, setMascotHovered] = useState(false)
  const filterPanelRef = useRef(null)
  const filterToggleRef = useRef(null)
  const showIndustryFilter = SHOW_INDUSTRY_FILTER

  useEffect(() => {
    setShowAll(false)
    cardsContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [activeTab])

  useEffect(() => {
    const initial = {}
    for (const agent of agents) {
      initial[agent.agent_id] = agent.is_favorite
    }
    setOptimisticFavorites(initial)
  }, [agents])

  useEffect(() => {
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setSearchQuery('')
    setActiveTab('all')
  }, [currentActiveTeams?.team_id])

  useEffect(() => {
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
    setSearchQuery('')
    setActiveTab('all')
  }, [activeSidebarContent])

  const onFavoriteClick = (agent) => {
    const isNowFavorite = !optimisticFavorites[agent.agent_id]
    setOptimisticFavorites({ ...optimisticFavorites, [agent.agent_id]: isNowFavorite })
    dispatch(createFavorite({
      user_id: localStorage.getItem('user_id'),
      team_id: currentActiveTeams?.team_id,
      agent_id: agent?.agent_id,
      action: isNowFavorite ? 'add' : 'remove',
    }))
  }

  useEffect(() => {
    function handleClickOutside(event) {
      const isAntPopup = event.target.closest('.ant-select-dropdown') ||
        event.target.closest('.ant-picker-dropdown') ||
        event.target.closest('.ant-dropdown')
      if (isAntPopup) return
      if (
        filterPanelRef.current &&
        !filterPanelRef.current.contains(event.target) &&
        !filterToggleRef.current?.contains(event.target)
      ) {
        setShowFilterPanel(false)
      }
    }
    if (showFilterPanel) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showFilterPanel])

  const getScreenSize = (width) => {
    if (width < 640) return 'mobile'
    if (width < 1024) return 'tablet'
    return 'desktop'
  }

  const [screenSize, setScreenSize] = useState(() => getScreenSize(globalThis.innerWidth ?? 1280))

  useEffect(() => {
    const handleResize = () => {
      setScreenSize(getScreenSize(globalThis.innerWidth ?? 1280))
    }
    globalThis.addEventListener('resize', handleResize)
    return () => globalThis.removeEventListener('resize', handleResize)
  }, [])

  const tabFilteredAgents = useMemo(() => {
    if (activeTab === 'favorites') return agents.filter(agent => optimisticFavorites[agent.agent_id])
    if (activeTab === 'premium') return agents.filter(agent => agent.is_premium_agent === true)
    return agents.filter(agent => !agent.is_premium_agent)
  }, [agents, activeTab, optimisticFavorites])

  const activeFilters = useMemo(() => {
    const filters = []
    if (selectedIndustry !== 'all') filters.push({ type: 'industry', value: selectedIndustry })
    if (selectedDepartment !== 'all') filters.push({ type: 'department', value: selectedDepartment })
    if (selectedFunction !== 'all') filters.push({ type: 'function', value: selectedFunction })
    return filters
  }, [selectedIndustry, selectedDepartment, selectedFunction])

  const { industries, departments, functions } = useMemo(
    () => extractIndustryDepartmentFunctionOptions(
      masterFilterAgentsData?.data?.industries || [],
      agents,
      selectedIndustry,
      selectedDepartment
    ),
    [masterFilterAgentsData, agents, selectedIndustry, selectedDepartment]
  )

  const removeFilter = type => {
    if (type === 'industry') setSelectedIndustry('all')
    if (type === 'department') setSelectedDepartment('all')
    if (type === 'function') setSelectedFunction('all')
  }

  const clearAllFilters = () => {
    setSelectedIndustry('all')
    setSelectedDepartment('all')
    setSelectedFunction('all')
  }

  const isSearchingOrFiltering =
    searchQuery?.trim().length > 0 ||
    selectedIndustry !== 'all' ||
    selectedDepartment !== 'all' ||
    selectedFunction !== 'all'

  const filteredAgents = useMemo(() => {
    return tabFilteredAgents.filter(agent => {
      const matchesFilter = agentNestedMatch(agent, selectedIndustry, selectedDepartment, selectedFunction)
      const text = [agent.agent_name, agent.agent_description, agent.example_prompt, agent.tagline]
        .filter(Boolean).join(' ').toLowerCase()
      const matchesSearch = !searchQuery || text.includes(searchQuery.trim().toLowerCase())
      const matchesAssignment = isSearchingOrFiltering || activeTab !== 'all' || agent.is_assigned === true
      return matchesFilter && matchesSearch && matchesAssignment
    })
  }, [tabFilteredAgents, selectedIndustry, selectedDepartment, selectedFunction, searchQuery, activeTab, isSearchingOrFiltering])

  const displayedAgents = filteredAgents.filter(agent => ['chat', 'hybrid'].includes(agent.agentScope))
  const totalScopedAgents = tabFilteredAgents.filter(agent => ['chat', 'hybrid'].includes(agent.agentScope)).length

  const handleIndustryChange = value => {
    setSelectedIndustry(value)
    setSelectedDepartment('all')
    setSelectedFunction('all')
  }

  const handleDepartmentChange = value => {
    setSelectedDepartment(value)
    setSelectedFunction('all')
  }

  const handleViewToggle = () => {
    if (showAll) {
      setTimeout(() => cardsContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 0)
    }
    setShowAll(prev => !prev)
  }

  const showViewAllButton =
    (screenSize === 'mobile' && displayedAgents.length > 1) ||
    (screenSize === 'tablet' && displayedAgents.length > 2) ||
    (screenSize === 'desktop' && displayedAgents.length > 5)

  const hasAssignedAgentsContext = (agents?.length ?? 0) > 0 && !isSearchingOrFiltering && activeTab === 'all'
  const noAgentsMessage = hasAssignedAgentsContext
    ? 'No assigned agents found. Use search or filters to browse all agents.'
    : 'No Agents Found'

  useEffect(() => {
    dispatch(
      getAgentCards({
        userId: localStorage.getItem('user_id'),
        teamId: currentActiveTeams?.team_id
      })
    )
    dispatch(masterFilterAgents());
  }, []);

  const handleTopicClick = t => {
    if (activeTab === 'premium' || t?.is_premium_agent) {
      setPremiumModalAgent(t)
      return
    }

    console.log('tt', t?.agent_name)
    console.log('tt', currentActiveAgent?.agent_name)

    // Navigate to chat and switch tab when selecting an agent
    if (isAgentView) {
      navigate(routes.USER_CHAT)
      dispatch(setCurrentActiveTabforSwitch('chat'))
      dispatch(setActiveSidebarContent('chat'))
    }

    if (currentActiveAgent?.agent_name == t?.agent_name) {
      dispatch(setNewConversations(false))
      dispatch(setMessageToEmptyForChat(false))
      dispatch(setCurrentActiveSession(null))
      if (t?.agentBackendHostname && t?.agentHostname && t?.agentType) {
        dispatch(
          invokeServerBackend({
            agentBackendHostname: t?.agentBackendHostname,
            agentHostname: t?.agentHostname,
            agentType: t?.agentType
          })
        )
      }
    } else {
      dispatch(setNewConversations(false))
      dispatch(setMessageToEmptyForChat(false))
      dispatch(setCurrentActiveAgent(t))
      dispatch(setCurrentActiveSession(null))
      if (t?.agentBackendHostname && t?.agentHostname && t?.agentType) {
        dispatch(
          invokeServerBackend({
            agentBackendHostname: t?.agentBackendHostname,
            agentHostname: t?.agentHostname,
            agentType: t?.agentType
          })
        )
      }
    }
  }

  return (

    <div className='relative flex flex-col h-full overflow-hidden bg-[#F6F6FD]'>
      {/* Gradient Line at Top - constrained to main content, not sidebar */}
      <div className='absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-50'></div>

      {/* Header Section - Full Width White Background */}
      <div className='w-full bg-white flex justify-center flex-shrink-0 pt-1'>
        <div className='w-full max-w-[1200px] flex flex-col py-3 px-8 sm:flex-row sm:items-center sm:justify-between gap-4'>
          <div className='text-left'>
            <div className='text-lg sm:text-xl font-semibold text-[#10101D]'>
              Agents Assigned to You
            </div>
            <div className='text-xs mt-1 font-medium text-[#717196]'>
              Choose an AI Agent specialized for your Task or start with NIA to find the best agent            </div>
          </div>
          {/* Search and Filter */}
          <div className='flex items-center gap-3 relative' id='search-filter-container'>
            <div className='flex rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
              <Input
                placeholder='Search by Agent Name, Category...'
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                allowClear
                prefix={<SearchOutlined className='text-[#585880] text-lg font-semibold mr-2 ml-2' />}
                className='flex-1 w-72 h-8 !border-0 !shadow-none rounded-[11px] !bg-white [&_input]:!bg-white [&_input::placeholder]:text-[#A4A3BE] [&.ant-input-affix-wrapper-focused]:!bg-[#EAE8FF] [&.ant-input-affix-wrapper-focused_input]:!bg-[#EAE8FF]'
              />
            </div>
            <div
              className='rounded-xl p-px'
              style={{ background: showFilterPanel ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}
            >
              <button
                ref={filterToggleRef}
                className={`p-2 rounded-[11px] transition-colors ${showFilterPanel ? 'bg-[#EAE8FF]' : 'bg-white hover:bg-[#DDD8FF]'}`}
                aria-label='Filter agents'
                onClick={() => setShowFilterPanel(prev => !prev)}
              >
                <span className='relative'>
                  <svg width="14" height="14" viewBox="0 0 17 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M7.02059 16C6.73725 16 6.49975 15.9042 6.30809 15.7125C6.11642 15.5208 6.02059 15.2833 6.02059 15V9L0.220588 1.6C-0.0294118 1.26667 -0.0669118 0.916667 0.108088 0.55C0.283088 0.183333 0.587255 0 1.02059 0H15.0206C15.4539 0 15.7581 0.183333 15.9331 0.55C16.1081 0.916667 16.0706 1.26667 15.8206 1.6L10.0206 9V15C10.0206 15.2833 9.92476 15.5208 9.73309 15.7125C9.54142 15.9042 9.30392 16 9.02059 16H7.02059ZM8.02059 8.3L12.9706 2H3.07059L8.02059 8.3Z" fill="#3C3394" />
                  </svg>
                  {activeFilters.length > 0 && (
                    <span className='absolute -top-1 -right-1 w-1.5 h-1.5 bg-red-500 rounded-full block' />
                  )}
                </span>
              </button>
            </div>
            {showFilterPanel && (
              <div ref={filterPanelRef} className='absolute right-1 top-full bg-white border border-gray-200 rounded-2xl shadow-lg p-2.5 mt-1 w-80 z-[9999]'>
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
                <div className='bg-[#EAE8FF] rounded-2xl p-2.5'>
                  <div className='text-[10px] text-[#10101D] font-medium mb-2'>
                    Use the Filters below to find a Specific Agent
                  </div>
                  <div className='flex flex-col gap-2'>
                    {showIndustryFilter && (
                      <div className='flex rounded-xl p-px' style={{ background: industryOpen ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}>
                        <Select
                          value={selectedIndustry}
                          onChange={handleIndustryChange}
                          onOpenChange={setIndustryOpen}
                          options={industries}
                          popupMatchSelectWidth={false}
                          getPopupContainer={() => filterPanelRef.current || document.body}
                          suffixIcon={<Icons.ChevronDown size={16} className='text-[#3C3394]' />}
                          className='w-full [&_.ant-select-selector]:!rounded-[10px] [&_.ant-select-selector]:!border-0 [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69] [&_.ant-select-selection-placeholder]:!text-[#414167]'
                          placeholder='All Industries'
                        />
                      </div>
                    )}
                    <div className='flex rounded-xl p-px' style={{ background: departmentOpen ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}>
                      <Select
                        value={selectedDepartment}
                        onChange={handleDepartmentChange}
                        onOpenChange={setDepartmentOpen}
                        options={departments}
                        popupMatchSelectWidth={false}
                        getPopupContainer={() => filterPanelRef.current || document.body}
                        suffixIcon={<Icons.ChevronDown size={16} className='text-[#3C3394]' />}
                        className='w-full [&_.ant-select-selector]:!rounded-[10px] [&_.ant-select-selector]:!border-0 [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69] [&_.ant-select-selection-placeholder]:!text-[#414167]'
                        placeholder='All Departments'
                      />
                    </div>
                    <div className='flex rounded-xl p-px' style={{ background: functionOpen ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}>
                      <Select
                        value={selectedFunction}
                        onChange={setSelectedFunction}
                        onOpenChange={setFunctionOpen}
                        options={functions}
                        popupMatchSelectWidth={false}
                        getPopupContainer={() => filterPanelRef.current || document.body}
                        suffixIcon={<Icons.ChevronDown size={16} className='text-[#3C3394]' />}
                        className='w-full [&_.ant-select-selector]:!rounded-[10px] [&_.ant-select-selector]:!border-0 [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#3C3B69] [&_.ant-select-selection-placeholder]:!text-[#414167]'
                        placeholder='All Functions'
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className='flex-1 overflow-hidden w-full flex flex-col items-center'>
        <div className='w-full max-w-[1200px] flex flex-col'>

          <div className='flex px-10 flex-col mb-3 mt-3'>
            <div className='flex'>
              <div className='flex border-b border-gray-200'>
                {TABS.map(tab => {
                  const TabIcon = tab.Icon
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={`flex items-center gap-1.5 px-4 py-1.5 text-[12px] font-medium transition-colors relative ${activeTab === tab.key ? 'text-[#585880]' : 'text-[#585880] hover:text-[#585880]'}`}
                    >
                      {TabIcon ? <TabIcon /> : <Icons.Heart size={14} />}
                      {tab.label}
                      {activeTab === tab.key && (
                        <div className='absolute bottom-0 left-0 right-0 h-0.5 bg-[#585880]' />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Filter Chips Row */}
          {activeFilters.length > 0 && (
            <div className='flex items-center flex-wrap gap-2 px-10 mb-2'>
              <span className='text-[#3C3B69] font-semibold text-xs mr-2'>Filter Applied:</span>
              {activeFilters.map(filter => (
                <span
                  key={filter.type}
                  className='inline-flex items-center px-2 py-0.5 rounded-md border border-[#DEE4EE] bg-white text-[#26215B] font-normal text-xs'
                >
                  {filter.value}
                  <button
                    type='button'
                    className='ml-1 text-xs focus:outline-none'
                    onClick={() => removeFilter(filter.type)}
                    aria-label={`Remove ${filter.value}`}
                  >
                    <Icons.X size={12} className='text-xs text-[#26215B] hover:text-[#5C53C0]' />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Agent count and view all/view less toggle */}
          <div className='w-full px-10 max-w-[1200px] flex items-center justify-between text-xs font-medium mb-2'>
            <span className='text-[#717196] whitespace-nowrap'>
              {displayedAgents.length} of {totalScopedAgents} Agents
            </span>
            {showViewAllButton && (
              <button
                type='button'
                onClick={handleViewToggle}
                className='flex items-center gap-0.5 text-[#366BFF] font-semibold cursor-pointer hover:underline whitespace-nowrap bg-transparent border-none p-0'
              >
                {showAll && <Icons.ChevronLeft size={14} />}
                {showAll ? 'View Less' : 'View All'}
                {!showAll && <Icons.ChevronRight size={14} />}
              </button>
            )}
          </div>

          {/* Cards Grid - ONLY THIS SCROLLS */}
          <div
            ref={cardsContainerRef}
            className={`overflow-x-hidden transition-[max-height] duration-300 ease-in-out [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-400 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-500 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full min-[855px]:max-w-[855px] min-[1055px]:max-w-[1055px] ${showAll
              ? `${currentActiveTabforSwitch === 'agents' ? 'max-h-[clamp(200px,50vh,600px)]' : 'max-h-[clamp(140px,33vh,328px)]'} overflow-y-auto`
              : `${currentActiveTabforSwitch === 'agents' ? 'max-h-[clamp(200px,50vh,600px)]' : 'max-h-[225px]'} overflow-hidden`
              }`}
          >
            <ul
              className='list-none pl-10 pr-2 pt-0 pb-2 m-0 grid grid-cols-[repeat(auto-fill,192px)] gap-2 justify-items-start'
            >
              {(() => {
                if (allAgentCardsLoading) {
                  return SKELETON_KEYS.map(key => <SkeletonCard key={key} />)
                }
                if (displayedAgents.length === 0) {
                  return (
                    <li className='col-span-full text-gray-400 text-center py-10 text-sm sm:text-base'>
                      {noAgentsMessage}
                    </li>
                  )
                }
                return displayedAgents.map(agent => (
                  <AgentCard
                    key={agent.agent_id}
                    agent={agent}
                    isActive={agent.agent_id === currentActiveAgent?.agent_id}
                    isFavorite={optimisticFavorites[agent.agent_id] ?? agent.is_favorite}
                    onFavoriteClick={onFavoriteClick}
                    onTopicClick={handleTopicClick}
                  />
                ))
              })()}
            </ul>
          </div>
        </div>
      </div>
      {premiumModalAgent && (
        <PremiumAgentModal
          agent={premiumModalAgent}
          onClose={() => setPremiumModalAgent(null)}
        />
      )}

      {/* Input area - fixed at bottom - Hidden when on agent tab */}
      {!isAgentView && (
        <div className='flex-shrink-0 w-full px-10 sm:px-4 md:px-8 lg:px-12 flex flex-col items-center py-2'>
          <div className='w-full max-w-[1200px]'>
            {/* Suggested Prompts - Mobile Responsive: Smaller text on mobile */}
            <div className='mt-2 mb-2'>
              {/* Only show the header and prompts if there are prompts to display */}
              {activeTab !== 'premium' && (currentActiveAgent?.agent_constraints?.prompt_template?.length > 0 ||
                generalChatPrompts.length > 0) && (
                  <>
                    <p className="text-[10px] sm:text-xs text-[#26215B] font-semibold mb-1.5">General Prompts:</p>

                    <div className='flex flex-wrap gap-2 justify-left'>
                      {(currentActiveAgent?.agent_constraints?.prompt_template
                        ?.length > 0
                        ? currentActiveAgent.agent_constraints.prompt_template
                        : generalChatPrompts
                      )
                        .slice(0, 5)
                        .map((prompt) => (
                          <button
                            key={prompt}
                            onClick={() => {
                              // Format prompt with variable placeholders like agent click does
                              const promptVariables =
                                currentActiveAgent?.agent_constraints
                                  ?.prompt_template_variable_name
                              let formattedPrompt = prompt
                              if (promptVariables?.length) {
                                promptVariables.forEach(v => {
                                  formattedPrompt = formattedPrompt.replace(
                                    `{{${v}}}`,
                                    `.__${v}__.`
                                  )
                                })
                              }
                              setInput(formattedPrompt)
                            }}
                            className="flex items-center justify-center text-center px-2 sm:px-2.5 py-1.5 sm:py-1 text-[10px] text-[#26215B] bg-white border border-[#DEE4EE] rounded-lg hover:bg-[#EAE8FF] hover:border-[#5C53C0] transition-all duration-200"
                          >
                            {prompt}
                          </button>
                        ))}
                    </div>
                  </>
                )}
            </div>
            {activeTab !== 'premium' && (
              <InputComponent
                input={input}
                loading={loading}
                uploadedFiles={uploadedFiles}
                uploadingFiles={uploadingFiles}
                onInputChange={onInputChange}
                onKeyPress={e =>
                  e.key === 'Enter' && !e.shiftKey && handleSendMessage()
                }
                onTextAreaEnhance={onTextAreaEnhance}
                onSendMessage={handleSendMessage}
                onUploadFile={handleUploadFile}
                onFilesDrop={onFilesDrop}
                onRemoveFile={handleRemoveFile}
                onRemoveUploadingFile={handleRemoveUploadingFile}
                isHomeState={true}
                onSparkle={onSparkle}
                setInput={setInput}
                onSparkleLoading={promptEnhancerLoading}
                onSpeechToggle={handleSpeechToggle}
                speechToText={speechToText}
              />
            )}


          </div>

        </div>
      )}

      {/* NIA Mascot - shown when on agent tab (input is hidden) */}
      {isAgentView && (
        <div className='flex-shrink-0 w-full px-8 py-3'>
          <div className='max-w-[1200px] mx-auto'>
            <button
              type='button'
              onClick={() => {
                navigate(routes.USER_CHAT)
                dispatch(setCurrentActiveTabforSwitch('chat'))
                dispatch(setActiveSidebarContent('chat'))
              }}
              onMouseEnter={() => setMascotHovered(true)}
              onMouseLeave={() => setMascotHovered(false)}
              aria-label='Not sure which agent to choose? Ask NIA'
              className='relative inline-flex items-center overflow-hidden border-none cursor-pointer'
              style={{
                height: '40px',
                maxWidth: mascotHovered ? '360px' : '40px',
                minWidth: '40px',
                padding: mascotHovered ? '4px 16px 4px 4px' : '4px',
                borderRadius: mascotHovered ? '20px' : '22px 6px 22px 22px',
                background: mascotHovered
                  ? 'linear-gradient(90deg, #5BC8E8 0%, #7B6EDB 50%, #C47AE8 80%, #D87CE8 100%)'
                  : 'linear-gradient(234.11deg, #DC7CEF 9.84%, #4495EB 54.23%, #66CCE5 95.34%)',
                boxShadow: mascotHovered
                  ? '0 4px 16px rgba(92, 83, 192, 0.35)'
                  : '0px 3px 6px 0px rgba(92, 83, 192, 0.2)',
                transition: 'max-width 0.35s cubic-bezier(0.4,0,0.2,1), border-radius 0.35s ease, padding 0.25s ease, box-shadow 0.3s ease, background 0.3s ease',
              }}
            >
              {/* NIA mascot — always visible */}
              <img
                src={globalThis.location.origin + mascotFaceUrl}
                alt='NIA'
                className='relative z-10 flex-shrink-0 object-contain'
                style={{ width: '32px', height: '32px' }}
              />

              {/* Label + hand icon — slide in on hover */}
              <span
                className='relative z-10 flex items-center gap-2 overflow-hidden whitespace-nowrap'
                style={{
                  maxWidth: mascotHovered ? '290px' : '0px',
                  opacity: mascotHovered ? 1 : 0,
                  marginLeft: mascotHovered ? '8px' : '0px',
                  transition: 'max-width 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.2s ease 0.12s, margin-left 0.25s ease',
                }}
              >
                <span className='text-white font-semibold text-sm leading-tight'>
                  Not sure which agent to choose? Ask NIA
                </span>

              </span>
            </button>
          </div>
        </div>
      )}
      {/* Footer */}
      <div className='mt-2'>
        <div className='w-full text-center text-[10px] bg-[#E7E7F4] p-1 text-[#717196]'>
          Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights Reserved.
        </div>
      </div>
    </div>
  )
}

HomeComponent.propTypes = {
  input: PropTypes.string,
  loading: PropTypes.bool,
  uploadedFiles: PropTypes.array,
  uploadingFiles: PropTypes.array,
  onInputChange: PropTypes.func,
  handleSendMessage: PropTypes.func,
  handleUploadFile: PropTypes.func,
  onTextAreaEnhance: PropTypes.func,
  handleRemoveFile: PropTypes.func,
  handleRemoveUploadingFile: PropTypes.func,
  onSparkle: PropTypes.func,
  promptEnhancerLoading: PropTypes.bool,
  handleSpeechToggle: PropTypes.func,
  speechToText: PropTypes.bool,
  allAgentCards: PropTypes.array,
  allAgentCardsLoading: PropTypes.bool,
  setInput: PropTypes.func,
  onFilesDrop: PropTypes.func
}

export default HomeComponent
