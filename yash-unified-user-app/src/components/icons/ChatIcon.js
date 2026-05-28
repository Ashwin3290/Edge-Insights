import React from 'react';
import PropTypes from 'prop-types';

export const ChatIcon = ({ isActive }) => (
    <svg
        className='w-4 h-4 transition-all duration-300 flex-shrink-0 relative z-10'
        viewBox="0 0 20 19"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
    >
        <path
            d="M19 18.6C18.8667 18.6 18.7417 18.575 18.625 18.525C18.5083 18.475 18.4 18.4 18.3 18.3L16 16H6C5.45 16 4.97917 15.8042 4.5875 15.4125C4.19583 15.0208 4 14.55 4 14V13H15C15.55 13 16.0208 12.8042 16.4125 12.4125C16.8042 12.0208 17 11.55 17 11V4H18C18.55 4 19.0208 4.19583 19.4125 4.5875C19.8042 4.97917 20 5.45 20 6V17.575C20 17.875 19.9 18.1208 19.7 18.3125C19.5 18.5042 19.2667 18.6 19 18.6ZM2 10.175L3.175 9H13V2H2V10.175ZM1 13.6C0.733333 13.6 0.5 13.5042 0.3 13.3125C0.1 13.1208 0 12.875 0 12.575V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H13C13.55 0 14.0208 0.195833 14.4125 0.5875C14.8042 0.979167 15 1.45 15 2V9C15 9.55 14.8042 10.0208 14.4125 10.4125C14.0208 10.8042 13.55 11 13 11H4L1.7 13.3C1.6 13.4 1.49167 13.475 1.375 13.525C1.25833 13.575 1.13333 13.6 1 13.6Z"
            fill={isActive ? "url(#paint0_linear_chat)" : "#FFFFFF"}
        />
        <defs>
            <linearGradient id="paint0_linear_chat" x1="12.7458" y1="-0.296296" x2="8.896" y2="14.7607" gradientUnits="userSpaceOnUse">
                <stop stopColor="#DC7CEF" />
                <stop offset="0.519231" stopColor="#4495EB" />
                <stop offset="1" stopColor="#66CCE5" />
            </linearGradient>
        </defs>
    </svg>
);

ChatIcon.propTypes = {
    isActive: PropTypes.bool,
};
