import React from 'react';
import PropTypes from 'prop-types';
import ServiceStatusLayout from './layouts/ServiceStatusLayout';

const NetworkErrorPage = ({ content }) => {
    const title = content?.title || "Network Error";
    const message = content?.message || "We are unable to connect to the server. Please check your internet connection or try again later.";
    const statusText = content?.status_tag || "Connection Lost";

    return (
        <ServiceStatusLayout
            title={title}
            message={message}
            statusText={statusText}
            backgroundGradient="radial-gradient(circle at 50% -20%, #B00020 0%, #7f0019 30%, #4a000e 60%, #000000 100%)"
            capsuleBg="rgba(255, 82, 82, 0.08)"
            capsuleBorder="rgba(255, 82, 82, 0.3)"
            capsuleGlow="#FF5252"
            capsuleTextColor="#FFEBEE"
            progressBarColor="#EF5350"
        />
    );
};

NetworkErrorPage.propTypes = {
    content: PropTypes.shape({
        title: PropTypes.string,
        message: PropTypes.string,
        status_tag: PropTypes.string
    })
};

export default NetworkErrorPage;
