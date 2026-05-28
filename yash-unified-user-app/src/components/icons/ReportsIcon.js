import React from 'react';
import PropTypes from 'prop-types';

export const ReportsIcon = ({ isActive }) => (
    <svg
        className='w-4 h-4 transition-all duration-300 flex-shrink-0 relative z-10'
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
    >
        <path
            d="M3 3V21H21M7 16V11M12 16V8M17 16V13"
            stroke={isActive ? "url(#paint0_linear_reports)" : "#FFFFFF"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <defs>
            <linearGradient id="paint0_linear_reports" x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">
                <stop stopColor="#DC7CEF" />
                <stop offset="0.519231" stopColor="#4495EB" />
                <stop offset="1" stopColor="#66CCE5" />
            </linearGradient>
        </defs>
    </svg>
);

ReportsIcon.propTypes = {
    isActive: PropTypes.bool,
};
