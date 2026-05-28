import React from 'react';
import PropTypes from 'prop-types';
import SubscriptionStatusLayout from './layouts/SubscriptionStatusLayout';

const TrialOverPage = ({ content }) => {
    const title = content?.title || "Trial Period Expired";
    const message = content?.message || "We hope you enjoyed exploring the workspace. Your free trial access has concluded.";

    return (
        <SubscriptionStatusLayout
            title={title}
            message={message}
        />
    );
};

TrialOverPage.propTypes = {
    content: PropTypes.shape({
        title: PropTypes.string,
        message: PropTypes.string
    })
};

export default TrialOverPage;
