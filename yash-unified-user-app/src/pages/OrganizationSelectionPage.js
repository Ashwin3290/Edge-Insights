import React, { useEffect, useState } from "react";
import PropTypes from 'prop-types';
import { Select } from "antd";
import { jwtDecode } from "jwt-decode";
import { fullLogo as nia_full_logo } from '../utils/brandAssets';
import { ChevronRight } from "lucide-react";

const OrganizationSelectionPage = ({ onComplete }) => {
    const [organizations, setOrganizations] = useState([]);
    const [selectedOrgId, setSelectedOrgId] = useState(null);

    useEffect(() => {
        const token = localStorage.getItem("keycloakToken") || localStorage.getItem("accessToken");
        if (token) {
            try {
                const decoded = jwtDecode(token);
                const metadata = decoded["custom-metadata"] || [];

                const orgOptions = metadata.map((org, index) => ({
                    value: org.organization_id,
                    label: org.organization_name || org.user_name || `Organization ${index + 1}`,
                    fullData: org
                }));

                setOrganizations(orgOptions);

                // Use local storage if available
                const storedId = localStorage.getItem("organization_id");
                if (storedId) {
                    setSelectedOrgId(storedId);
                } else if (orgOptions.length > 0) {
                    setSelectedOrgId(null);
                }

            } catch (error) {
                console.error("OrganizationCheck: Failed to decode token", error);
            }
        }
    }, []);

    const handleSelect = (value) => {
        setSelectedOrgId(value);
    };

    const handleDropdownVisibleChange = (open) => {
        if (open) {
            localStorage.removeItem('persist:root');
        }
    };

    const handleContinue = () => {
        if (!selectedOrgId) return;

        localStorage.setItem("organization_id", selectedOrgId);

        // Find full data to update context
        const selectedOrg = organizations.find(o => o.value === selectedOrgId);
        if (selectedOrg?.fullData) {
            if (selectedOrg.fullData.user_id) {
                localStorage.setItem("user_id", selectedOrg.fullData.user_id);
            }
            if (selectedOrg.fullData.user_roles) {
                localStorage.setItem("user_roles", JSON.stringify(selectedOrg.fullData.user_roles));
            }
            if (selectedOrg.fullData.organization_type) {
                localStorage.setItem("organization_type", selectedOrg.fullData.organization_type);
            }
            if (selectedOrg.label) {
                localStorage.setItem("organization_name", selectedOrg.label);
            }
        }

        // Reset redux persistence to avoid stale data from previous org
        localStorage.removeItem("persist:root");

        // Use callback for smooth transition if provided, else reload
        if (onComplete) {
            onComplete(selectedOrgId);
        } else {
            globalThis.location.reload();
        }
    };

    if (organizations.length <= 1) return null;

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
                        <h1 className='text-2xl font-medium text-[#3E3696] mb-1'>Select Organization</h1>
                        <div className='text-xs sm:text-sm font-semibold text-[#717196]'>
                            Please choose your organization to proceed
                        </div>
                    </div>

                    {/* Selector */}
                    <div className='mb-6 px-1.5'>
                        <div style={{ backgroundColor: '#F6F6FD', borderRadius: '16px' }}>
                            <Select
                                value={selectedOrgId}
                                style={{ width: '100%', height: '48px' }}
                                onChange={handleSelect}
                                onOpenChange={handleDropdownVisibleChange}
                                options={organizations}
                                placeholder="Choose an Organization"
                                className="gradient-border-select"
                                size="large"
                            />
                        </div>
                    </div>

                    {/* Button */}
                    <div className='flex justify-center'>
                        <button
                            className={`flex items-center gap-1 px-4 py-2 bg-[#5C53C0] text-white rounded-lg text-sm font-medium hover:bg-[#4a4299] transition-colors ${selectedOrgId ? '' : 'opacity-50 cursor-not-allowed'}`}
                            disabled={!selectedOrgId}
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
        }
      `}</style>
        </div>
    );
};

OrganizationSelectionPage.propTypes = {
    onComplete: PropTypes.func,
};

export default OrganizationSelectionPage;
