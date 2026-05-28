import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import { Tooltip } from "antd";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  getAgentCards,
  getTokenUsageByTeam,
  getUserTeams,
  masterFilterAgents,
  stopSpeech
} from "../../../redux/features/chat/chatActions";
import {
  setCurrentActiveAgent,
  setCurrentActiveSession,
  setCurrentActiveTeams,
  setNewConversations,
  setTokenUsageByTeam
} from "../../../redux/features/chat/chatSlice";

const TeamTokenUsage = ({ isTeamList }) => {
  const dispatch = useDispatch();
  const [hasShownAlert, setHasShownAlert] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);
  const userId = localStorage.getItem("user_id");

  const rawTeams = useSelector((state) => state.chat.userTeams?.data) || [];
  const teams = React.useMemo(() => {
    return [...rawTeams].sort((a, b) => (a.team_name || "").localeCompare(b.team_name || ""));
  }, [rawTeams]);
  const listAllUserTeamsLoading = useSelector((state) => state.chat.userTeams?.loading) || false;
  const { currentActiveTeams } = useSelector((state) => state.chat);
  const tokenUsageByTeam = useSelector((state) => state.chat.tokenUsageByTeam?.data);
  const getTokenUsageByTeamLoading = useSelector((state) => state.chat.tokenUsageByTeam?.loading) || false;

  const selectedTeamId = currentActiveTeams?.team_id || null;
  const planEndDate = useSelector((state) => state.workspace.planEndDate?.data) || null;
  const isExternal = localStorage.getItem("organization_type")?.toLowerCase() === "external";

  // Fetch teams on mount
  useEffect(() => {
    if (userId) {
      dispatch(getUserTeams(userId));
    }
  }, [dispatch, userId]);

  // Validate selection exists and Sync Data
  useEffect(() => {
    if (teams && teams.length > 0 && selectedTeamId) {
      const foundTeam = teams.find((team) => team.team_id === selectedTeamId);

      if (!foundTeam) {
        dispatch(setCurrentActiveTeams(null));
      } else if (JSON.stringify(foundTeam) !== JSON.stringify(currentActiveTeams)) {
        dispatch(setCurrentActiveTeams(foundTeam));
      }
    }
  }, [teams, selectedTeamId, dispatch, currentActiveTeams]);



  const handleTeamSelect = (teamId) => {
    const team = teams?.find((t) => t.team_id === teamId);
    if (!team) return;
    dispatch(stopSpeech());
    dispatch(setNewConversations(true));
    dispatch(setCurrentActiveSession(null));
    dispatch(setCurrentActiveAgent(null));
    dispatch(setCurrentActiveTeams(team));
    dispatch(getAgentCards({ userId, teamId }));
    dispatch(masterFilterAgents());
  };

  useEffect(() => {
    if (currentActiveTeams?.team_id) {
      // Clear stale data before fetching for the new team
      dispatch(setTokenUsageByTeam(null));
      dispatch(getTokenUsageByTeam(currentActiveTeams.team_id));
      if (userId) {
        dispatch(getAgentCards({ userId, teamId: currentActiveTeams.team_id }));
      }
    } else {
      dispatch(setTokenUsageByTeam(null));
    }
  }, [currentActiveTeams?.team_id, dispatch, userId]);

  // Extract values (auto-updated from live websocket events via Redux)
  const tokensUsed = tokenUsageByTeam?.total_consumed || 0;
  const totalTokens = tokenUsageByTeam?.total_cap || 0;

  const costUsed = tokenUsageByTeam?.cost_consumed || 0;
  const totalCost = tokenUsageByTeam?.cost_cap || 0;

  const progressCost = totalCost > 0 ? (costUsed / totalCost) * 100 : 0;

  // Alert for tokens exceeded
  useEffect(() => {
    if (
      tokensUsed > 0 &&
      totalTokens > 0 &&
      tokensUsed > totalTokens &&
      !hasShownAlert &&
      !getTokenUsageByTeamLoading
    ) {
      setHasShownAlert(true);
    }

    if (tokensUsed <= totalTokens) {
      setHasShownAlert(false);
    }
  }, [tokensUsed, totalTokens, hasShownAlert, getTokenUsageByTeamLoading]);

  useEffect(() => {
    setHasShownAlert(false);
  }, [currentActiveTeams?.team_id]);

  const isCostOverLimit = costUsed > totalCost && totalCost > 0;

  const teamsListContent = teams?.length === 0 ? (
    <div className="text-center py-4 text-gray-500 text-sm">
      No teams available
    </div>
  ) : (
    <div className="flex flex-col gap-2 overflow-y-auto pr-1 pb-6 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400 [&::-webkit-scrollbar-track]:bg-transparent"
      style={{ maxHeight: 'calc(100vh - 304px)' }}
    >
      {teams
        .filter((team) =>
          team.team_name?.toLowerCase().includes(searchTerm.toLowerCase())
        )
        .map((team) => {
          const isActive = team.team_id === selectedTeamId;
          return (
            <button
              key={team.team_id}
              type="button"
              onClick={() => handleTeamSelect(team.team_id)}
              className='bg-[#F3F3FB] py-2 px-3 w-full flex items-center justify-between gap-3 text-left transition-all cursor-pointer rounded-2xl  hover:border-[#5C53C0]/30 hover:bg-[#F6F6FD]'
            >
              <Tooltip title={team.team_name}>
                <span className='font-medium text-[#10101D] text-[15px] truncate'>
                  {team.team_name}
                </span>
              </Tooltip>
              {isActive ? (
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M8.6 11.8L6.45 9.65C6.26667 9.46667 6.03333 9.375 5.75 9.375C5.46667 9.375 5.23333 9.46667 5.05 9.65C4.86667 9.83333 4.775 10.0667 4.775 10.35C4.775 10.6333 4.86667 10.8667 5.05 11.05L7.9 13.9C8.1 14.1 8.33333 14.2 8.6 14.2C8.86667 14.2 9.1 14.1 9.3 13.9L14.95 8.25C15.1333 8.06667 15.225 7.83333 15.225 7.55C15.225 7.26667 15.1333 7.03333 14.95 6.85C14.7667 6.66667 14.5333 6.575 14.25 6.575C13.9667 6.575 13.7333 6.66667 13.55 6.85L8.6 11.8ZM10 20C8.61667 20 7.31667 19.7375 6.1 19.2125C4.88333 18.6875 3.825 17.975 2.925 17.075C2.025 16.175 1.3125 15.1167 0.7875 13.9C0.2625 12.6833 0 11.3833 0 10C0 8.61667 0.2625 7.31667 0.7875 6.1C1.3125 4.88333 2.025 3.825 2.925 2.925C3.825 2.025 4.88333 1.3125 6.1 0.7875C7.31667 0.2625 8.61667 0 10 0C11.3833 0 12.6833 0.2625 13.9 0.7875C15.1167 1.3125 16.175 2.025 17.075 2.925C17.975 3.825 18.6875 4.88333 19.2125 6.1C19.7375 7.31667 20 8.61667 20 10C20 11.3833 19.7375 12.6833 19.2125 13.9C18.6875 15.1167 17.975 16.175 17.075 17.075C16.175 17.975 15.1167 18.6875 13.9 19.2125C12.6833 19.7375 11.3833 20 10 20Z" fill="#585880" />
                </svg>


              ) : (
                '')}
            </button>
          );
        })}
    </div>
  );

  return (

    <div className="w-full">

      {/* Search Input */}
      {isTeamList &&
        <div className="w-full mt-1 mb-2">
          <div className='flex rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
            <div className="relative flex-1">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle cx="11" cy="11" r="7" stroke="#5C53C0" strokeWidth="2" />
                <path d="M16.5 16.5L21 21" stroke="#5C53C0" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Search by Team name"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white rounded-[11px] border-0 outline-none placeholder-[#717196] placeholder:font-medium text-[#26215B] focus:bg-[#EAE8FF]"
              />
            </div>
          </div>
        </div>
      }

      {isExternal && planEndDate && (
        <div className="flex items-center gap-1.5 bg-[#EAE8FF] rounded-xl px-2.5 py-1.5 mb-1">
          <svg className="w-3 h-3 text-[#5C53C0] flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
          </svg>
          <span className="text-[10px] text-[#414167] whitespace-nowrap">
            Plan ends: <strong className="text-[#5C53C0]">{dayjs(planEndDate).format('MMM D, YYYY, h:mm A')}</strong>
          </span>
        </div>
      )}
      <div
        className='w-full flex flex-col gap-1 bg-[#EAE8FF] p-2 rounded-2xl'
        style={isTeamList ? { borderLeft: '2px solid var(--Surface-Backgound-Surface-Primary-Button-Chat-Left-Panel, #5C53C0)' } : {}}
      >
        <div className='flex items-center gap-3 text-[#5C53C0] px-2 py-2 '>
          <div className='flex-shrink-0'>
            <svg
              width='18'
              height='18'
              viewBox='0 0 22 16'
              fill='none'
              xmlns='http://www.w3.org/2000/svg'
            >
              <path
                d='M0 13.2C0 12.6333 0.145833 12.1125 0.4375 11.6375C0.729167 11.1625 1.11667 10.8 1.6 10.55C2.63333 10.0333 3.68333 9.64583 4.75 9.3875C5.81667 9.12917 6.9 9 8 9C9.1 9 10.1833 9.12917 11.25 9.3875C12.3167 9.64583 13.3667 10.0333 14.4 10.55C14.8833 10.8 15.2708 11.1625 15.5625 11.6375C15.8542 12.1125 16 12.6333 16 13.2V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V13.2ZM20 16H17.45C17.6333 15.7 17.7708 15.3792 17.8625 15.0375C17.9542 14.6958 18 14.35 18 14V13C18 12.2667 17.7958 11.5625 17.3875 10.8875C16.9792 10.2125 16.4 9.63333 15.65 9.15C16.5 9.25 17.3 9.42083 18.05 9.6625C18.8 9.90417 19.5 10.2 20.15 10.55C20.75 10.8833 21.2083 11.2542 21.525 11.6625C21.8417 12.0708 22 12.5167 22 13V14C22 14.55 21.8042 15.0208 21.4125 15.4125C21.0208 15.8042 20.55 16 20 16ZM8 8C6.9 8 5.95833 7.60833 5.175 6.825C4.39167 6.04167 4 5.1 4 4C4 2.9 4.39167 1.95833 5.175 1.175C5.95833 0.391667 6.9 0 8 0C9.1 0 10.0417 0.391667 10.825 1.175C11.6083 1.95833 12 2.9 12 4C12 5.1 11.6083 6.04167 10.825 6.825C10.0417 7.60833 9.1 8 8 8ZM18 4C18 5.1 17.6083 6.04167 16.825 6.825C16.0417 7.60833 15.1 8 14 8C13.8167 8 13.5833 7.97917 13.3 7.9375C13.0167 7.89583 12.7833 7.85 12.6 7.8C13.05 7.26667 13.3958 6.675 13.6375 6.025C13.8792 5.375 14 4.7 14 4C14 3.3 13.8792 2.625 13.6375 1.975C13.3958 1.325 13.05 0.733333 12.6 0.2C12.8333 0.116667 13.0667 0.0625 13.3 0.0375C13.5333 0.0125 13.7667 0 14 0C15.1 0 16.0417 0.391667 16.825 1.175C17.6083 1.95833 18 2.9 18 4ZM2 14H14V13.2C14 13.0167 13.9542 12.85 13.8625 12.7C13.7708 12.55 13.65 12.4333 13.5 12.35C12.6 11.9 11.6917 11.5625 10.775 11.3375C9.85833 11.1125 8.93333 11 8 11C7.06667 11 6.14167 11.1125 5.225 11.3375C4.30833 11.5625 3.4 11.9 2.5 12.35C2.35 12.4333 2.22917 12.55 2.1375 12.7C2.04583 12.85 2 13.0167 2 13.2V14ZM8 6C8.55 6 9.02083 5.80417 9.4125 5.4125C9.80417 5.02083 10 4.55 10 4C10 3.45 9.80417 2.97917 9.4125 2.5875C9.02083 2.19583 8.55 2 8 2C7.45 2 6.97917 2.19583 6.5875 2.5875C6.19583 2.97917 6 3.45 6 4C6 4.55 6.19583 5.02083 6.5875 5.4125C6.97917 5.80417 7.45 6 8 6Z'
                fill='#585880'
              />
            </svg>
          </div>
          <div className='flex flex-col min-w-0 flex-1'>
            <span className='text-[14px] text-[#414167] font-medium leading-tight truncate max-w-[150px]'>
              {currentActiveTeams?.team_name || "No Team Selected"}
            </span>
          </div>
        </div>
        {/* Token Usage */}
        <div className=" px-3 py-2 bg-[#F6F6FD] rounded-2xl font-medium transition-colors border-0 border-[#DEE4EE]">
          {/* Credit Usage */}
          <div className="w-full">
            <div className="flex items-center gap-1">

              <div className="flex-1 min-w-0 flex flex-col gap-1">
                {/* Header with evenly spaced Credit Usage and value */}
                <div className="flex items-center justify-between">
                  <span className="text-[#414167] text-[10px] font-semibold whitespace-nowrap">Credit Usage</span>
                  {getTokenUsageByTeamLoading ? (
                    <span className="text-xs text-[#2E2E49]">Loading...</span>
                  ) : (
                    <span className={`text-[10px] font-semibold whitespace-nowrap ${isCostOverLimit ? "text-[#C52D30]" : "text-[#2E2E49]"}`}>
                      ${costUsed.toFixed(4)} / ${totalCost.toFixed(2)}
                    </span>
                  )}
                </div>

                {/* Over Limit Warning */}
                {isCostOverLimit && (
                  <div className="text-xs font-medium text-[#C52D30]">
                    ⚠️ Over Limit
                  </div>
                )}
                <div className="w-full bg-white rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-2.5 rounded-full transition-all duration-300 ease-in-out"
                    style={{
                      width: `${Math.min(progressCost, 100)}%`,
                      background: isCostOverLimit
                        ? '#ef4444'
                        : 'linear-gradient(266.38deg, #DC7CEF 7.71%, #4495EB 53.83%, #66CCE5 96.52%)'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

        </div>

        {currentActiveTeams && (
          <div
            onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
            className='flex items-center justify-center cursor-pointer hover:bg-[#D9D7FF]/50 px-1.5 py-0.5 rounded-lg transition-all duration-200 group'
          >
            <div className="flex items-center gap-1">
              {!isDetailsExpanded && currentActiveTeams.user_count !== undefined && (
                <span className="text-[10px] font-bold text-[#5C53C0] bg-white px-1.5 py-0.5 rounded-full border border-[#D9D7FF]">
                  {currentActiveTeams.user_count} Users
                </span>
              )}
              {isDetailsExpanded ? (
                <ChevronUp size={12} className="text-[#5B55FF] group-hover:scale-110 transition-transform" />
              ) : (
                <ChevronDown size={12} className="text-[#5B55FF] group-hover:scale-110 transition-transform" />
              )}
            </div>
          </div>
        )}

        {isDetailsExpanded && currentActiveTeams && (
          <div className='px-2 pb-2 pt-1 flex flex-col gap-2 animate-fadeIn'>
            <div className="flex flex-col gap-0.5">
              <span className="text-[#3C3B69]/60 text-[9px] uppercase font-bold tracking-tight">Team Owner</span>
              <Tooltip title={currentActiveTeams.team_owner || 'N/A'}>
                <div className="flex items-center">
                  <span className="text-[#26215B] text-sm font-semibold truncate max-w-[180px]">
                    {currentActiveTeams.team_owner_id === userId ? (
                      <span className='text-[#5C53C0] font-bold text-sm'>(You)</span>
                    ) : (
                      currentActiveTeams.team_owner || 'N/A'
                    )}
                  </span>
                </div>
              </Tooltip>
            </div>
          </div>
        )}
      </div>

      {/* Teams List */}

      {isTeamList && (
        <div className="w-full mt-1 flex flex-col flex-1">
          <div className="px-2 py-2 flex-shrink-0"></div>

          {listAllUserTeamsLoading ? (
            <div className="flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-280px)] pr-1 pb-6 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400 [&::-webkit-scrollbar-track]:bg-transparent">
              {['sk-0', 'sk-1', 'sk-2', 'sk-3'].map((skKey) => (
                <div key={skKey} className='bg-white py-3.5 px-4 flex items-center justify-between gap-3 rounded-2xl border border-[#EAE8FF] animate-pulse'>
                  <div className='h-4 bg-gray-200 rounded w-2/3' />
                  <div className='h-4 w-4 bg-gray-200 rounded flex-shrink-0' />
                </div>
              ))}
            </div>
          ) : teamsListContent}
        </div>
      )}

    </div>

  );
};

TeamTokenUsage.propTypes = {
  isTeamList: PropTypes.bool,
};

export default TeamTokenUsage;
