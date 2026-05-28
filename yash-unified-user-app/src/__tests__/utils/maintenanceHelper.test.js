import {
    parseMaintenanceError,
    dispatchMaintenanceEvent,
    APP_MAINTENANCE_EVENT,
} from '../../utils/maintenanceHelper';

// ─── parseMaintenanceError ────────────────────────────────────────────────────

describe('parseMaintenanceError', () => {
    describe('network errors', () => {
        it('returns network error state for ERR_NETWORK code', () => {
            const error = { code: 'ERR_NETWORK', message: 'Network Error' };
            const result = parseMaintenanceError(error);

            expect(result.showNetworkError).toBe(true);
            expect(result.networkErrorContent.title).toBe('Connection Lost');
            expect(result.networkErrorContent.status_tag).toBe('Network Error');
        });

        it('returns network error state when message is "Network Error"', () => {
            const error = { message: 'Network Error' };
            const result = parseMaintenanceError(error);

            expect(result.showNetworkError).toBe(true);
            expect(result.showMaintenance).toBe(false);
        });

        it('network error state has all other flags false', () => {
            const error = { code: 'ERR_NETWORK' };
            const result = parseMaintenanceError(error);

            expect(result.showLaunch).toBe(false);
            expect(result.showMaintenance).toBe(false);
            expect(result.showTrialOver).toBe(false);
            expect(result.showLicenseExpired).toBe(false);
        });
    });

    describe('503 responses', () => {
        const make503 = (details) => ({
            response: { data: { http_status: 503, details } },
        });

        it('returns LAUNCH state for LAUNCH mode', () => {
            const error = make503({
                mode: 'LAUNCH',
                title: 'Coming Soon',
                message: 'We launch on the 1st',
                end_at: '2025-12-31',
            });
            const result = parseMaintenanceError(error);

            expect(result.showLaunch).toBe(true);
            expect(result.launchContent.title).toBe('Coming Soon');
            expect(result.launchContent.sub_text).toBe('We launch on the 1st');
            expect(result.launchContent.launch_date).toBe('2025-12-31');
        });

        it('returns MAINTENANCE state for MAINTENANCE mode', () => {
            const error = make503({ mode: 'MAINTENANCE', title: 'Down', message: 'Back soon' });
            const result = parseMaintenanceError(error);

            expect(result.showMaintenance).toBe(true);
            expect(result.maintenanceContent.title).toBe('Down');
            expect(result.maintenanceContent.message).toBe('Back soon');
            expect(result.maintenanceContent.status_tag).toBe('Maintenance');
        });

        it('returns TRIAL_OVER state for TRIAL_OVER mode', () => {
            const error = make503({ mode: 'TRIAL_OVER', title: 'Trial Ended', message: 'Upgrade to continue' });
            const result = parseMaintenanceError(error);

            expect(result.showTrialOver).toBe(true);
            expect(result.trialOverContent.title).toBe('Trial Ended');
        });

        it('returns LICENSE_EXPIRED state for LICENSE_EXPIRED mode', () => {
            const error = make503({ mode: 'LICENSE_EXPIRED', title: 'Expired', message: 'License expired' });
            const result = parseMaintenanceError(error);

            expect(result.showLicenseExpired).toBe(true);
            expect(result.licenseExpiredContent.title).toBe('Expired');
        });

        it('returns default maintenance for unknown mode', () => {
            const error = make503({ mode: 'UNKNOWN_MODE', title: 'X', message: 'Y' });
            const result = parseMaintenanceError(error);

            expect(result.showMaintenance).toBe(true);
            expect(result.maintenanceContent.title).toBe('Something went wrong');
        });

        it('returns default maintenance for 503 with no details', () => {
            const error = make503({});
            const result = parseMaintenanceError(error);

            expect(result.showMaintenance).toBe(true);
        });

        it('LAUNCH state has all other flags false', () => {
            const error = make503({ mode: 'LAUNCH', end_at: '2025-12-31' });
            const result = parseMaintenanceError(error);

            expect(result.showMaintenance).toBe(false);
            expect(result.showNetworkError).toBe(false);
            expect(result.showTrialOver).toBe(false);
            expect(result.showLicenseExpired).toBe(false);
        });
    });

    describe('non-maintenance errors', () => {
        it('returns null for a 404 response', () => {
            const error = { response: { data: { http_status: 404 } } };
            expect(parseMaintenanceError(error)).toBeNull();
        });

        it('returns null for a 401 response', () => {
            const error = { response: { data: { http_status: 401 } } };
            expect(parseMaintenanceError(error)).toBeNull();
        });

        it('returns null for errors with no response and no network code', () => {
            const error = { message: 'Timeout', code: 'ECONNABORTED' };
            expect(parseMaintenanceError(error)).toBeNull();
        });

        it('returns null for a generic JavaScript Error', () => {
            const error = new Error('Something broke');
            expect(parseMaintenanceError(error)).toBeNull();
        });
    });
});

// ─── dispatchMaintenanceEvent ─────────────────────────────────────────────────

describe('dispatchMaintenanceEvent', () => {
    let dispatchSpy;

    beforeEach(() => {
        dispatchSpy = jest.spyOn(globalThis, 'dispatchEvent').mockImplementation(() => {});
    });

    afterEach(() => {
        dispatchSpy.mockRestore();
    });

    it('dispatches a CustomEvent with the correct type for network errors', () => {
        const error = { code: 'ERR_NETWORK', message: 'Network Error' };
        const result = dispatchMaintenanceEvent(error);

        expect(result).toBe(true);
        expect(dispatchSpy).toHaveBeenCalledTimes(1);
        const dispatched = dispatchSpy.mock.calls[0][0];
        expect(dispatched.type).toBe(APP_MAINTENANCE_EVENT);
    });

    it('dispatched event detail contains the maintenance state', () => {
        const error = { code: 'ERR_NETWORK', message: 'Network Error' };
        dispatchMaintenanceEvent(error);

        const dispatched = dispatchSpy.mock.calls[0][0];
        expect(dispatched.detail.showNetworkError).toBe(true);
    });

    it('returns false and does not dispatch for non-maintenance errors', () => {
        const error = { message: 'Bad Request', response: { data: { http_status: 400 } } };
        const result = dispatchMaintenanceEvent(error);

        expect(result).toBe(false);
        expect(dispatchSpy).not.toHaveBeenCalled();
    });

    it('returns false for generic errors without a response', () => {
        const error = new Error('Something broke');
        const result = dispatchMaintenanceEvent(error);

        expect(result).toBe(false);
        expect(dispatchSpy).not.toHaveBeenCalled();
    });

    it('APP_MAINTENANCE_EVENT constant is a non-empty string', () => {
        expect(typeof APP_MAINTENANCE_EVENT).toBe('string');
        expect(APP_MAINTENANCE_EVENT.length).toBeGreaterThan(0);
    });
});
