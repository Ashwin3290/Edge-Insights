import React, { useEffect, useCallback, useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import { useDispatch, useSelector } from 'react-redux'
import { Select, Spin, Empty, Tooltip } from 'antd'
import { CheckOutlined } from '@ant-design/icons'
import {
  getAgentCards,
  getUserTeams,
  masterFilterAgents,
  stopSpeech
} from '../../../redux/features/chat/chatActions'
import {
  setCurrentActiveAgent,
  setCurrentActiveSession,
  setCurrentActiveTeams,
  setNewConversations
} from '../../../redux/features/chat/chatSlice'
import { ChevronDown } from 'lucide-react'

const { Option } = Select

// Team icon SVG component to avoid duplication
const TeamIcon = () => (
  <svg
    width='22'
    height='16'
    viewBox='0 0 22 16'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
  >
    <path
      d='M0 13.2C0 12.6333 0.145833 12.1125 0.4375 11.6375C0.729167 11.1625 1.11667 10.8 1.6 10.55C2.63333 10.0333 3.68333 9.64583 4.75 9.3875C5.81667 9.12917 6.9 9 8 9C9.1 9 10.1833 9.12917 11.25 9.3875C12.3167 9.64583 13.3667 10.0333 14.4 10.55C14.8833 10.8 15.2708 11.1625 15.5625 11.6375C15.8542 12.1125 16 12.6333 16 13.2V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V13.2ZM20 16H17.45C17.6333 15.7 17.7708 15.3792 17.8625 15.0375C17.9542 14.6958 18 14.35 18 14V13C18 12.2667 17.7958 11.5625 17.3875 10.8875C16.9792 10.2125 16.4 9.63333 15.65 9.15C16.5 9.25 17.3 9.42083 18.05 9.6625C18.8 9.90417 19.5 10.2 20.15 10.55C20.75 10.8833 21.2083 11.2542 21.525 11.6625C21.8417 12.0708 22 12.5167 22 13V14C22 14.55 21.8042 15.0208 21.4125 15.4125C21.0208 15.8042 20.55 16 20 16ZM8 8C6.9 8 5.95833 7.60833 5.175 6.825C4.39167 6.04167 4 5.1 4 4C4 2.9 4.39167 1.95833 5.175 1.175C5.95833 0.391667 6.9 0 8 0C9.1 0 10.0417 0.391667 10.825 1.175C11.6083 1.95833 12 2.9 12 4C12 5.1 11.6083 6.04167 10.825 6.825C10.0417 7.60833 9.1 8 8 8ZM18 4C18 5.1 17.6083 6.04167 16.825 6.825C16.0417 7.60833 15.1 8 14 8C13.8167 8 13.5833 7.97917 13.3 7.9375C13.0167 7.89583 12.7833 7.85 12.6 7.8C13.05 7.26667 13.3958 6.675 13.6375 6.025C13.8792 5.375 14 4.7 14 4C14 3.3 13.8792 2.625 13.6375 1.975C13.3958 1.325 13.05 0.733333 12.6 0.2C12.8333 0.116667 13.0667 0.0625 13.3 0.0375C13.5333 0.0125 13.7667 0 14 0C15.1 0 16.0417 0.391667 16.825 1.175C17.6083 1.95833 18 2.9 18 4ZM2 14H14V13.2C14 13.0167 13.9542 12.85 13.8625 12.7C13.7708 12.55 13.65 12.4333 13.5 12.35C12.6 11.9 11.6917 11.5625 10.775 11.3375C9.85833 11.1125 8.93333 11 8 11C7.06667 11 6.14167 11.1125 5.225 11.3375C4.30833 11.5625 3.4 11.9 2.5 12.35C2.35 12.4333 2.22917 12.55 2.1375 12.7C2.04583 12.85 2 13.0167 2 13.2V14ZM8 6C8.55 6 9.02083 5.80417 9.4125 5.4125C9.80417 5.02083 10 4.55 10 4C10 3.45 9.80417 2.97917 9.4125 2.5875C9.02083 2.19583 8.55 2 8 2C7.45 2 6.97917 2.19583 6.5875 2.5875C6.19583 2.97917 6 3.45 6 4C6 4.55 6.19583 5.02083 6.5875 5.4125C6.97917 5.80417 7.45 6 8 6Z'
      fill='#5C53C0'
    />
  </svg>
)

const TeamsSelection = ({ selectedTeamId: propSelectedTeamId, setSelectedTeamId, useLocalOnly }) => {
  const dispatch = useDispatch()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [searchText, setSearchText] = useState('')

  const userId = localStorage.getItem('user_id')

  const rawTeams = useSelector(state => state.chat.userTeams?.data) || []
  const teams = useMemo(() => {
    return [...rawTeams].sort((a, b) => a.team_name.localeCompare(b.team_name))
  }, [rawTeams])
  const listAllUserTeamsLoading = useSelector(state => state.chat.userTeams?.loading) || false
  const { currentActiveTeams } = useSelector(state => state.chat)

  const selectedTeamId = useLocalOnly ? propSelectedTeamId : (currentActiveTeams?.team_id || null)

  // Find selected team - memoized
  const selectedTeam = useMemo(
    () => teams?.find(team => team.team_id === selectedTeamId),
    [teams, selectedTeamId]
  )
  const organizationId = localStorage.getItem('organization_id')

  useEffect(() => {
    if (userId) {
      dispatch(getUserTeams({ userId }))
    }
  }, [dispatch, userId, organizationId])

  // Validate selection exists and sync data; auto-select first team when nothing is selected
  useEffect(() => {
    if (!teams || teams.length === 0) return

    if (!selectedTeamId) {
      const firstTeam = teams[0]
      if (useLocalOnly && setSelectedTeamId) {
        setSelectedTeamId(firstTeam.team_id)
      } else if (!useLocalOnly) {
        dispatch(setCurrentActiveTeams(firstTeam))
        dispatch(getAgentCards({ userId, teamId: firstTeam.team_id }))
        dispatch(masterFilterAgents())
      }
      return
    }

    const foundTeam = teams.find(team => team.team_id === selectedTeamId)
    if (!foundTeam) {
      dispatch(setCurrentActiveTeams(null))
    } else if (!useLocalOnly && JSON.stringify(foundTeam) !== JSON.stringify(currentActiveTeams)) {
      dispatch(setCurrentActiveTeams(foundTeam))
    }
  }, [teams, selectedTeamId, dispatch, currentActiveTeams, useLocalOnly, setSelectedTeamId, userId])

  const handleTeamSelect = useCallback(
    teamId => {
      if (useLocalOnly && setSelectedTeamId) {
        setSelectedTeamId(teamId);
        return;
      }
      const team = teams?.find(t => t.team_id === teamId)
      if (!team) return

      dispatch(stopSpeech())
      dispatch(setNewConversations(true))
      dispatch(setCurrentActiveSession(null))
      dispatch(setCurrentActiveAgent(null))
      dispatch(setCurrentActiveTeams(team))
      dispatch(getAgentCards({ userId, teamId }))
      dispatch(masterFilterAgents())
    },
    [dispatch, teams, userId, useLocalOnly, setSelectedTeamId]
  )

  const handleDropdownVisibleChange = useCallback(open => {
    setDropdownOpen(open)
    if (open) {
      // Clear persist:root from localStorage when dropdown is opened
      localStorage.removeItem('persist:root')
    } else {
      // Clear search text when dropdown closes
      setSearchText('')
    }
  }, [])

  const handleSearch = useCallback(value => {
    setSearchText(value)
  }, [])

  const handleBlur = useCallback(() => {
    setDropdownOpen(false)
    setSearchText('')
  }, [])

  // Memoized render functions
  const renderTeamOption = useCallback(
    team => {
      const isSelected = selectedTeamId === team.team_id
      return (
        <Option key={team.team_id} value={team.team_id} label={team.team_name}>
          <div className='flex items-center justify-between'>
            <div className='flex items-center space-x-3'>
              <div className='flex flex-col min-w-0 flex-1'>
                <Tooltip title={team.team_name}>
                  <span className='text-sm font-medium text-gray-900 truncate'>
                    {team.team_name}
                  </span>
                </Tooltip>
                {team.description && (
                  <span className='text-xs text-gray-500 truncate'>
                    {team.description}
                  </span>
                )}
              </div>
            </div>
            {isSelected && (
              <CheckOutlined className='text-blue-600 flex-shrink-0 ml-2' />
            )}
          </div>
        </Option>
      )
    },
    [selectedTeamId]
  )

  const selectValue = useMemo(() => {
    if (!selectedTeamId || !selectedTeam) return undefined;
    return {
      value: selectedTeamId,
      label: (
        <Tooltip title={selectedTeam.team_name}>
          <div className='flex items-center gap-2 overflow-hidden'>
            <div className='flex-shrink-0'>
              <TeamIcon />
            </div>
            <div className='flex flex-col min-w-0 flex-1 space-y-0'>
              <span className='text-sm font-medium text-[#26215B] truncate leading-tight'>
                {selectedTeam.team_name}
              </span>
            </div>
          </div>
        </Tooltip>
      )
    };
  }, [selectedTeamId, selectedTeam]);

  const placeholder = useMemo(
    () => (
      <div className='flex items-center gap-3 text-[#5C53C0]'>
        <div className='flex-shrink-0'>
          <TeamIcon />
        </div>
        <div className='flex flex-col min-w-0 flex-1 -space-y-1'>
          <span className='text-xs text-[#3C3B69] font-medium leading-tight'>
            Select Your Team
          </span>
        </div>
      </div>
    ),
    []
  )

  const dropdownRender = useCallback(
    menu => (
      <div>
        {teams?.length > 0 ? (
          <>
            <div className='px-3 py-2 border-b border-gray-100'>
              <span className='text-xs text-gray-500 font-medium uppercase tracking-wide'>
                Teams ({teams.length})
              </span>
            </div>
            {menu}
          </>
        ) : (
          <div className='p-4'>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description='No teams available'
              style={{ margin: 0 }}
            />
          </div>
        )}
      </div>
    ),
    [teams?.length]
  )

  const suffixIcon = listAllUserTeamsLoading ? (
    <Spin size='small' />
  ) : (

    <ChevronDown size={18} className='text-[#6F6D8A] cursor-pointer mr-2' />

  )

  return (
    <div className=''>
      <div style={{ backgroundColor: '#F6F6FD', borderRadius: '16px' }} className='teams-select-wrapper'>
        <div className="space-y-5">
          <Select
            value={selectValue}
            labelInValue
            onChange={val => handleTeamSelect(val.value)}
            onOpenChange={handleDropdownVisibleChange}
            open={dropdownOpen}
            placeholder={placeholder}
            loading={listAllUserTeamsLoading}
            optionLabelProp='label'
            className="gradient-border-select w-full h-12"
            suffixIcon={suffixIcon}
            popupRender={dropdownRender}
            size="large"
            showSearch
            searchValue={searchText}
            onSearch={handleSearch}
            onBlur={handleBlur}
            listHeight={80}
            styles={{ popup: { root: { padding: 0, maxHeight: 190 } } }}
            getPopupContainer={trigger => trigger.closest('.teams-select-wrapper') || document.body}
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
          >
            {teams?.map(renderTeamOption)}
          </Select>
        </div>
      </div>
      <style>{`
        .gradient-border-select {
          background: linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%) !important;
          padding: 2px !important;
          border-radius: 12px !important;
          border: none !important;
        }
        .gradient-border-select .ant-select-selector {
          background: white !important;
          border: none !important;
          border-radius: 11px !important;
        }
        .gradient-border-select .ant-select-selection-search {
          position: absolute !important;
          inset-inline-start: 11px !important;
          inset-inline-end: 11px !important;
          top: 0 !important;
          bottom: 0 !important;
          display: flex !important;
          align-items: center !important;
        }
        .gradient-border-select .ant-select-selection-search-input {
          height: 100% !important;
        }
        .gradient-border-select:not(.ant-select-open) .ant-select-selection-search-input {
          caret-color: transparent !important;
        }
        .gradient-border-select.ant-select-open .ant-select-selection-placeholder {
          display: none !important;
        }
        .gradient-border-select.ant-select-open .ant-select-selection-item {
          display: none !important;
        }
        .ant-select-dropdown .rc-virtual-list-scrollbar {
          display: none !important;
        }
        .ant-select-dropdown .rc-virtual-list-holder {
          overflow-y: auto !important;
          scrollbar-width: thin !important;
          scrollbar-color: #DEE4EE none !important;
        }
        .ant-select-dropdown .rc-virtual-list-holder::-webkit-scrollbar {
          width: 6px !important;
          border-radius: 8px !important;
          background: #EAE8FF !important;
        }
        .ant-select-dropdown .rc-virtual-list-holder::-webkit-scrollbar-thumb {
          background: #5C53C0 !important;
          border-radius: 8px !important;
        }
      `}</style>
    </div>
  )
}

TeamsSelection.propTypes = {
  selectedTeamId: PropTypes.string,
  setSelectedTeamId: PropTypes.func,
  useLocalOnly: PropTypes.bool,
};

export default TeamsSelection
