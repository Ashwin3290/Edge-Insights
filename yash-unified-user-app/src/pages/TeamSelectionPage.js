import React, { useEffect, useState } from "react";
import PropTypes from 'prop-types';
import { Select, Spin } from "antd";
import { useDispatch, useSelector } from "react-redux";
import { fullLogo as nia_full_logo } from '../utils/brandAssets';
import { ChevronRight } from "lucide-react";
import { getUserTeams } from "../redux/features/chat/chatActions";
import { setCurrentActiveTeams } from "../redux/features/chat/chatSlice";

const TeamSelectionPage = ({ onComplete }) => {
    const dispatch = useDispatch();
    const [selectedTeamId, setSelectedTeamId] = useState(null);
    const [loading, setLoading] = useState(false);

    // Get user and org from local storage (set by previous step)
    const userId = localStorage.getItem("user_id");
    const organizationId = localStorage.getItem("organization_id");

    const { userTeams } = useSelector((state) => state.chat);

    // Fetch teams on mount
    useEffect(() => {
        if (userId && organizationId) {
            setLoading(true);
            dispatch(getUserTeams({ userId }))
                .finally(() => setLoading(false));
        }
    }, [dispatch, userId, organizationId]);

    const handleSelect = (value) => {
        setSelectedTeamId(value);
    };

    const handleContinue = () => {
        if (!selectedTeamId) return;

        const team = userTeams?.data?.find(t => t.team_id === selectedTeamId);

        if (team) {
            dispatch(setCurrentActiveTeams(team));
            if (onComplete) {
                onComplete(team);
            } else {
                globalThis.location.reload();
            }
        }
    };

    const teamOptions = userTeams?.data
        ?.slice()
        .sort((a, b) => a.team_name.localeCompare(b.team_name))
        .map(team => ({
            value: team.team_id,
            label: team.team_name
        })) || [];

    // If no teams found (and not loading), maybe allow skipping or show error?
    // For now, we'll just let it sit there or maybe button is disabled.

    return (
        <div className='flex flex-col min-h-screen bg-white relative overflow-hidden'>
            {/* Gradient Line at Top */}
            <div className='absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400'></div>

            {/* Main Content */}
            <div className='flex flex-col items-center justify-center flex-1 w-full max-w-md mx-auto px-4 sm:px-6 md:px-8 py-8 sm:py-12 md:py-10'>
                {/* NIA Logo */}
                  {/* NIA Logo */}
                        {process.env.REACT_APP_BRAND === 'neupac' ? (
                          <div className='w-full flex justify-center -mb-4'>
                            <img
                              src={nia_full_logo}
                              alt='NIA - Next-Gen Intelligent Agent'
                              className='max-h-[170px] w-auto object-contain'
                            />
                          </div>
                        ) : (
                          <div className='w-full flex justify-center -mb-7'>
                            <img
                              src={nia_full_logo}
                              alt='NIA - Next-Gen Intelligent Agent'
                              className='max-h-[170px] w-auto object-contain'
                            />
                          </div>
                        )}

                {/* Card */}
                <div className='w-full bg-[#F6F6FD] rounded-2xl p-4'>
                    {/* Title */}
                    <div className='text-center mb-6'>
                        <h1 className='text-2xl font-medium text-[#3E3696] mb-1'>Select Team</h1>
                        <div className='text-xs sm:text-sm font-semibold text-[#717196]'>
                            Please choose your team to proceed
                        </div>
                    </div>

                    {/* Selector */}
                    <div className='mb-6 px-1.5'>
                        <div style={{ backgroundColor: '#F6F6FD', borderRadius: '16px' }}>
                            <Select
                                value={selectedTeamId}
                                style={{ width: '100%', height: '48px' }}
                                onChange={handleSelect}
                                options={teamOptions}
                                placeholder="Choose a Team"
                                className="gradient-border-select"
                                size="large"
                                loading={loading || userTeams?.loading}
                                notFoundContent={loading ? <Spin size="small" /> : "No teams found"}
                            />
                        </div>
                    </div>

                    {/* Button */}
                    <div className='flex justify-center'>
                        <button
                            className={`flex items-center gap-1 px-4 py-2 bg-[#5C53C0] text-white rounded-lg text-sm font-medium hover:bg-[#4a4299] transition-colors ${selectedTeamId ? '' : 'opacity-50 cursor-not-allowed'}`}
                            disabled={!selectedTeamId}
                            onClick={handleContinue}
                        >
                            Continue
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className='pb-3 text-center w-full mt-auto'>
                <div className='text-[10px] sm:text-xs text-[#717196]'>
                    Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights
                    Reserved.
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
          width: 100% !important;
        }
      `}</style>
        </div>
    );
};

TeamSelectionPage.propTypes = {
    onComplete: PropTypes.func,
};

export default TeamSelectionPage;
