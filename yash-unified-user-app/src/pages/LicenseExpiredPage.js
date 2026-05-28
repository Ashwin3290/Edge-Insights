import React from 'react';
import PropTypes from 'prop-types';
import SubscriptionStatusLayout from './layouts/SubscriptionStatusLayout';

const LicenseExpiredPage = ({ content }) => {
    const title = content?.title || "License Expired";
    const message = content?.message || "Your organization's license has expired. Please contact your administrator to renew your subscription.";

    return (
        <SubscriptionStatusLayout
            title={title}
            message={message}
        />
    );
};

LicenseExpiredPage.propTypes = {
    content: PropTypes.shape({
        title: PropTypes.string,
        message: PropTypes.string
    })
};

export default LicenseExpiredPage;
