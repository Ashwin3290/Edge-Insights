import React from 'react';
import PropTypes from 'prop-types';

export const FeedbackIcon = ({ isActive }) => (
    <svg
        className='w-4 h-4 transition-all duration-300 flex-shrink-0 relative z-10'
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
    >
        <path
            d="M7 22V11M2 13V20C2 21.1046 2.89543 22 4 22H17.4262C18.907 22 20.1662 20.9197 20.3914 19.4562L21.4683 12.4562C21.7479 10.6389 20.3418 9 18.5032 9H14V4.46584C14 3.10399 12.896 2 11.5342 2C11.2093 2 10.915 2.1913 10.7831 2.48812L7.26394 10.4061C7.10344 10.7673 6.74532 11 6.35013 11H4C2.89543 11 2 11.8954 2 13Z"
            stroke={isActive ? "url(#paint0_linear_feedback)" : "#FFFFFF"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <defs>
            <linearGradient id="paint0_linear_feedback" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#DC7CEF" />
                <stop offset="0.519231" stopColor="#4495EB" />
                <stop offset="1" stopColor="#66CCE5" />
            </linearGradient>
        </defs>
    </svg>
);

FeedbackIcon.propTypes = {
    isActive: PropTypes.bool,
};
