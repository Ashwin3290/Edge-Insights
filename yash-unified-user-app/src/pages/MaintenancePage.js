import React from 'react';
import PropTypes from 'prop-types';
import ServiceStatusLayout from './layouts/ServiceStatusLayout';

const MaintenancePage = ({ content }) => {
    const title = content?.title || "Under Maintenance";
    const message = content?.message || "We are currently performing scheduled maintenance to improve your experience. We will be back online shortly. Thank you for your patience.";
    const statusText = content?.status_tag || "Nia Team is working on it";

    return (
        <ServiceStatusLayout
            title={title}
            message={message}
            statusText={statusText}
            backgroundGradient="radial-gradient(circle at 50% -20%, #8E24AA 0%, #4A148C 30%, #311B92 60%, #000000 100%)"
            capsuleBg="rgba(255, 193, 7, 0.08)"
            capsuleBorder="rgba(255, 193, 7, 0.3)"
            capsuleGlow="#FFC107"
            capsuleTextColor="#FFECB3"
            progressBarColor="#64B5F6"
        />
    );
};

MaintenancePage.propTypes = {
    content: PropTypes.shape({
        title: PropTypes.string,
        message: PropTypes.string,
        status_tag: PropTypes.string
    })
};

export default MaintenancePage;
