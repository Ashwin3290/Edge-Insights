import React from 'react';
import PropTypes from 'prop-types';

export const AdminIcon = ({ isActive }) => (
    <svg
        className='w-5 h-5 transition-all duration-300 flex-shrink-0 relative z-10'
        viewBox="-3 -3 30 30"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
    >
        <path
            d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"
            fill={isActive ? "url(#paint0_linear_admin)" : "#FFFFFF"}
        />
        <defs>
            <linearGradient id="paint0_linear_admin" x1="12" y1="1" x2="12" y2="23" gradientUnits="userSpaceOnUse">
                <stop stopColor="#DC7CEF" />
                <stop offset="0.519231" stopColor="#4495EB" />
                <stop offset="1" stopColor="#66CCE5" />
            </linearGradient>
        </defs>
    </svg>
);

AdminIcon.propTypes = {
    isActive: PropTypes.bool,
};
