import React, { createContext, useContext, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { notification } from 'antd';
import { mascotFace as NiaMascot_face } from '../utils/brandAssets';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
    const [api, contextHolder] = notification.useNotification({
        showProgress: true,
        pauseOnHover: true,
    });

    const notify = useCallback(({
        title,
        description,
        icon,
        key,
        btn,
        duration = 15,
        placement = 'topRight',
        onClose,
        closeIcon,
        showProgress = true,
        pauseOnHover = true
    }) => {
        // Default Nia Icon
        const defaultIcon = (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <img src={NiaMascot_face} alt="Nia" style={{ width: 42, height: 42, objectFit: 'contain' }} />
            </div>
        );

        api.open({
            message: <span style={{ color: '#6A0DAD', fontWeight: 600 }}>{title}</span>,
            description: <span style={{ color: '#4B5563' }}>{description}</span>,
            duration,
            placement,
            key,
            icon: icon || defaultIcon,
            style: {
                borderRadius: 16,
                border: '1px solid #E9D5FF', // Light purple border
                background: 'linear-gradient(135deg, #FFFFFF 0%, #FAFAFA 100%)',
                boxShadow: '0 8px 24px rgba(106, 13, 173, 0.15)', // Purple glow
                overflow: 'hidden',
            },
            btn,
            onClose,
            closeIcon,
            showProgress,
            pauseOnHover
        });
    }, [api]);

    const close = useCallback((key) => {
        api.destroy(key);
    }, [api]);

    const contextValue = useMemo(() => ({ notify, close }), [notify, close]);

    return (
        <NotificationContext.Provider value={contextValue}>
            {contextHolder}
            {children}
        </NotificationContext.Provider>
    );
};

NotificationProvider.propTypes = {
    children: PropTypes.node,
};

export const useNiaNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error("useNiaNotification must be used within a NotificationProvider");
    }
    return context;
};
