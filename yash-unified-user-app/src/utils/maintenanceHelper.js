export const APP_MAINTENANCE_EVENT = 'APP_MAINTENANCE_EVENT';

const formatDateDisplay = (dateString) => {
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase();
    } catch (e) {
        console.warn('Error formatting date display:', e);
        return "";
    }
};

const makeBaseState = (overrides = {}) => ({
    showLaunch: false,
    showMaintenance: false,
    showNetworkError: false,
    showTrialOver: false,
    showLicenseExpired: false,
    launchContent: null,
    maintenanceContent: null,
    networkErrorContent: null,
    trialOverContent: null,
    licenseExpiredContent: null,
    ...overrides
});

const parse503Response = (apiResponse) => {
    const details = apiResponse.details || {};
    const mode = details.mode;

    if (mode === "LAUNCH") {
        return makeBaseState({
            showLaunch: true,
            launchContent: {
                title: details.title,
                sub_text: details.message,
                launch_date: details.end_at,
                date_display: formatDateDisplay(details.end_at)
            }
        });
    }
    if (mode === "MAINTENANCE") {
        return makeBaseState({
            showMaintenance: true,
            maintenanceContent: { title: details.title, message: details.message, status_tag: "Maintenance" }
        });
    }
    if (mode === "TRIAL_OVER") {
        return makeBaseState({
            showTrialOver: true,
            trialOverContent: { title: details.title, message: details.message }
        });
    }
    if (mode === "LICENSE_EXPIRED") {
        return makeBaseState({
            showLicenseExpired: true,
            licenseExpiredContent: { title: details.title, message: details.message }
        });
    }

    // Fallback (e.g. Code 9000 without mode, or legacy logic)
    if (apiResponse.code === 9000 && details.end_at) {
        const launchDate = details.end_at;
        if (new Date(launchDate) > new Date()) {
            return makeBaseState({
                showLaunch: true,
                launchContent: {
                    title: details.title,
                    sub_text: details.message,
                    launch_date: launchDate,
                    date_display: formatDateDisplay(launchDate)
                }
            });
        }
    }

    // Final Fallback -> Default Maintenance
    return makeBaseState({
        showMaintenance: true,
        maintenanceContent: {
            title: "Something went wrong",
            message: "We are currently facing some issues. Please try again later.",
        }
    });
};

export const parseMaintenanceError = (error) => {
    // 0. Handle Network Error
    if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        return makeBaseState({
            showNetworkError: true,
            networkErrorContent: {
                title: "Connection Lost",
                message: "We are unable to connect to the server. Please check your internet connection or try again later.",
                status_tag: "Network Error"
            }
        });
    }

    const apiResponse = error.response?.data;
    if (apiResponse?.http_status === 503) {
        return parse503Response(apiResponse);
    }
    return null;
};

/**
 * 🛠 Centralized maintenance error dispatcher to avoid duplications
 * across services and components.
 */
export const dispatchMaintenanceEvent = (error) => {
    const maintenanceState = parseMaintenanceError(error);
    if (maintenanceState) {
        console.warn("🛑 Dispatching Maintenance Event:", maintenanceState);
        globalThis.dispatchEvent(new CustomEvent(APP_MAINTENANCE_EVENT, { detail: maintenanceState }));
        return true;
    }
    return false;
};

