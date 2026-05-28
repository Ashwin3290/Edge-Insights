import React, { useEffect, useState } from 'react';
import { BUILD_VERSION } from '../../utils/version';
import { Button } from 'antd';
import { useNiaNotification } from '../../context/NotificationContext';

const VersionUpdater = () => {
    const [newVersionAvailable, setNewVersionAvailable] = useState(false);
    const { notify } = useNiaNotification();

    useEffect(() => {
        // Poll for new version every minute (60,000 ms)
        const interval = setInterval(() => {
            checkForUpdate();
        }, 60000);

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (newVersionAvailable) {
            notify({
                title: 'Update Available!',
                description: 'A new version of NIA is ready. Update now for the latest features.',
                duration: 0,
                key: 'new_version_alert', // Prevent duplicates
                btn: (
                    <Button
                        type="primary"
                        size="small"
                        shape="round"
                        onClick={handleUpdate}
                        style={{
                            backgroundColor: '#6A0DAD', // Nia Purple
                            borderColor: '#6A0DAD',
                            fontWeight: 600,
                            boxShadow: '0 2px 8px rgba(106, 13, 173, 0.3)'
                        }}
                    >
                        Update Now
                    </Button>
                ),
                onClose: () => setNewVersionAvailable(false),
                showProgress: true,
                pauseOnHover: true
            });
        }
    }, [newVersionAvailable, notify]);



    const checkForUpdate = async () => {
        try {
            // Fetch version.json from the public folder (server)
            // Add timestamp to prevent browser caching of the JSON file
            const response = await fetch(`/version.json?t=${Date.now()}`);
            if (response.ok) {
                const data = await response.json();
                const serverVersion = data.version;

                // Compare server version with the currently running build version
                if (serverVersion && serverVersion !== BUILD_VERSION) {
                    setNewVersionAvailable(true);
                }
            }
        } catch (error) {
            console.error("Failed to check for updates:", error);
        }
    };

    const handleUpdate = () => {
        // Reloading will trigger index.js logic which clears storage & updates cache
        globalThis.location.reload();
    };

    return null; // The notification is handled by the context provider at the root
};

export default VersionUpdater;
