/* global globalThis */
import axios from 'axios';
import { getService, postService, deleteService, putService, patchService } from '../../Services/index';
import * as maintenanceHelper from '../../utils/maintenanceHelper';

jest.mock('axios');
jest.mock('../../utils/maintenanceHelper', () => ({
    dispatchMaintenanceEvent: jest.fn(),
}));

const mockLocalStorage = (() => {
    const defaults = {
        accessToken: 'test-access-token',
        keycloakToken: 'test-keycloak-token',
        organization_id: 'org-123',
        user_id: 'user-456',
    };
    let store = { ...defaults };
    return {
        getItem: (key) => store[key] ?? null,
        setItem: (key, val) => { store[key] = val; },
        clear: () => { store = {}; },
        reset: () => { store = { ...defaults }; },
    };
})();

Object.defineProperty(window, 'localStorage', { value: mockLocalStorage, writable: true });

// ─── getService ───────────────────────────────────────────────────────────────

describe('getService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLocalStorage.reset();
        globalThis.isTeamsSDKInitialized = false;
    });

    it('makes a GET request to the given URL', async () => {
        axios.get.mockResolvedValue({ data: { result: 'ok' } });
        await getService('/api/test');
        expect(axios.get).toHaveBeenCalledWith('/api/test', expect.any(Object));
    });

    it('passes query params to axios', async () => {
        axios.get.mockResolvedValue({ data: {} });
        await getService('/api/test', { page: 1, size: 10 });
        expect(axios.get).toHaveBeenCalledWith(
            '/api/test',
            expect.objectContaining({ params: { page: 1, size: 10 } })
        );
    });

    it('attaches authorization and keycloak-token headers', async () => {
        axios.get.mockResolvedValue({ data: {} });
        await getService('/api/test');
        const headers = axios.get.mock.calls[0][1].headers;
        expect(headers.authorization).toBe('Bearer test-access-token');
        expect(headers['keycloak-token']).toBe('test-keycloak-token');
    });

    it('includes organization-id and user-id headers when not in Teams', async () => {
        globalThis.isTeamsSDKInitialized = false;
        axios.get.mockResolvedValue({ data: {} });
        await getService('/api/test');
        const headers = axios.get.mock.calls[0][1].headers;
        expect(headers['organization-id']).toBe('org-123');
        expect(headers['user-id']).toBe('user-456');
    });

    it('omits organization-id and user-id headers when in Teams', async () => {
        globalThis.isTeamsSDKInitialized = true;
        axios.get.mockResolvedValue({ data: {} });
        await getService('/api/test');
        const headers = axios.get.mock.calls[0][1].headers;
        expect(headers['organization-id']).toBeUndefined();
        expect(headers['user-id']).toBeUndefined();
    });

    it('returns the axios response', async () => {
        axios.get.mockResolvedValue({ data: { items: [1, 2, 3] } });
        const res = await getService('/api/items');
        expect(res.data.items).toEqual([1, 2, 3]);
    });

    it('calls dispatchMaintenanceEvent and returns undefined on error', async () => {
        const error = new Error('Network failure');
        axios.get.mockRejectedValue(error);
        const res = await getService('/api/test');
        expect(maintenanceHelper.dispatchMaintenanceEvent).toHaveBeenCalledWith(error);
        expect(res).toBeUndefined();
    });
});

// ─── postService ──────────────────────────────────────────────────────────────

describe('postService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLocalStorage.reset();
        globalThis.isTeamsSDKInitialized = false;
    });

    it('makes a POST request to the given URL with the body', async () => {
        axios.post.mockResolvedValue({ data: { id: 1 } });
        await postService('/api/create', { name: 'test' });
        expect(axios.post).toHaveBeenCalledWith(
            '/api/create',
            { name: 'test' },
            expect.any(Object)
        );
    });

    it('sets Content-Type to application/json by default', async () => {
        axios.post.mockResolvedValue({ data: {} });
        await postService('/api/create', {});
        const headers = axios.post.mock.calls[0][2].headers;
        expect(headers['Content-Type']).toBe('application/json');
    });

    it('attaches authorization header', async () => {
        axios.post.mockResolvedValue({ data: {} });
        await postService('/api/create', {});
        const headers = axios.post.mock.calls[0][2].headers;
        expect(headers.authorization).toBe('Bearer test-access-token');
    });

    it('merges custom headers with default headers', async () => {
        axios.post.mockResolvedValue({ data: {} });
        await postService('/api/upload', {}, { headers: { 'x-custom-header': 'my-value' } });
        const headers = axios.post.mock.calls[0][2].headers;
        expect(headers['x-custom-header']).toBe('my-value');
        expect(headers['Content-Type']).toBe('application/json');
    });

    it('custom header overrides default Content-Type', async () => {
        axios.post.mockResolvedValue({ data: {} });
        await postService('/api/upload', {}, { headers: { 'Content-Type': 'multipart/form-data' } });
        const headers = axios.post.mock.calls[0][2].headers;
        expect(headers['Content-Type']).toBe('multipart/form-data');
    });

    it('returns the axios response on success', async () => {
        axios.post.mockResolvedValue({ data: { id: 42 } });
        const res = await postService('/api/create', {});
        expect(res.data.id).toBe(42);
    });

    it('calls dispatchMaintenanceEvent and rethrows on error', async () => {
        const error = new Error('Server error');
        axios.post.mockRejectedValue(error);
        await expect(postService('/api/create', {})).rejects.toThrow('Server error');
        expect(maintenanceHelper.dispatchMaintenanceEvent).toHaveBeenCalledWith(error);
    });
});

// ─── deleteService ────────────────────────────────────────────────────────────

describe('deleteService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLocalStorage.reset();
        globalThis.isTeamsSDKInitialized = false;
    });

    it('makes a DELETE request to the given URL', async () => {
        axios.delete.mockResolvedValue({ data: { deleted: true } });
        await deleteService('/api/items/1', { id: 1 });
        expect(axios.delete).toHaveBeenCalledWith('/api/items/1', expect.any(Object));
    });

    it('passes body as data option', async () => {
        axios.delete.mockResolvedValue({ data: {} });
        await deleteService('/api/items/1', { id: 1 });
        const options = axios.delete.mock.calls[0][1];
        expect(options.data).toEqual({ id: 1 });
    });

    it('attaches authorization header', async () => {
        axios.delete.mockResolvedValue({ data: {} });
        await deleteService('/api/items/1');
        const headers = axios.delete.mock.calls[0][1].headers;
        expect(headers.authorization).toBe('Bearer test-access-token');
    });

    it('includes org/user headers when not in Teams', async () => {
        globalThis.isTeamsSDKInitialized = false;
        axios.delete.mockResolvedValue({ data: {} });
        await deleteService('/api/items/1');
        const headers = axios.delete.mock.calls[0][1].headers;
        expect(headers['organization-id']).toBe('org-123');
        expect(headers['user-id']).toBe('user-456');
    });

    it('returns the axios response on success', async () => {
        axios.delete.mockResolvedValue({ data: { deleted: true } });
        const res = await deleteService('/api/items/1');
        expect(res.data.deleted).toBe(true);
    });

    it('calls dispatchMaintenanceEvent and returns undefined on error', async () => {
        const error = new Error('Delete failed');
        axios.delete.mockRejectedValue(error);
        const res = await deleteService('/api/items/1');
        expect(maintenanceHelper.dispatchMaintenanceEvent).toHaveBeenCalledWith(error);
        expect(res).toBeUndefined();
    });
});

// ─── putService ───────────────────────────────────────────────────────────────

describe('putService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLocalStorage.reset();
        globalThis.isTeamsSDKInitialized = false;
    });

    it('makes a PUT request to the given URL with the body', async () => {
        axios.put.mockResolvedValue({ data: { updated: true } });
        await putService('/api/items/1', { name: 'updated' });
        expect(axios.put).toHaveBeenCalledWith(
            '/api/items/1',
            { name: 'updated' },
            expect.any(Object)
        );
    });

    it('attaches authorization header', async () => {
        axios.put.mockResolvedValue({ data: {} });
        await putService('/api/items/1', {});
        const headers = axios.put.mock.calls[0][2].headers;
        expect(headers.authorization).toBe('Bearer test-access-token');
    });

    it('returns the axios response on success', async () => {
        axios.put.mockResolvedValue({ data: { updated: true } });
        const res = await putService('/api/items/1', {});
        expect(res.data.updated).toBe(true);
    });

    it('calls dispatchMaintenanceEvent and rethrows on error', async () => {
        const error = new Error('Put failed');
        axios.put.mockRejectedValue(error);
        await expect(putService('/api/items/1', {})).rejects.toThrow('Put failed');
        expect(maintenanceHelper.dispatchMaintenanceEvent).toHaveBeenCalledWith(error);
    });
});

// ─── patchService ─────────────────────────────────────────────────────────────

describe('patchService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLocalStorage.reset();
        globalThis.isTeamsSDKInitialized = false;
    });

    it('makes a PATCH request to the given URL with the body', async () => {
        axios.patch.mockResolvedValue({ data: { patched: true } });
        await patchService('/api/items/1', { field: 'value' });
        expect(axios.patch).toHaveBeenCalledWith(
            '/api/items/1',
            { field: 'value' },
            expect.any(Object)
        );
    });

    it('attaches authorization header', async () => {
        axios.patch.mockResolvedValue({ data: {} });
        await patchService('/api/items/1', {});
        const headers = axios.patch.mock.calls[0][2].headers;
        expect(headers.authorization).toBe('Bearer test-access-token');
    });

    it('includes org/user headers when not in Teams', async () => {
        globalThis.isTeamsSDKInitialized = false;
        axios.patch.mockResolvedValue({ data: {} });
        await patchService('/api/items/1', {});
        const headers = axios.patch.mock.calls[0][2].headers;
        expect(headers['organization-id']).toBe('org-123');
        expect(headers['user-id']).toBe('user-456');
    });

    it('returns the axios response on success', async () => {
        axios.patch.mockResolvedValue({ data: { patched: true } });
        const res = await patchService('/api/items/1', {});
        expect(res.data.patched).toBe(true);
    });

    it('calls dispatchMaintenanceEvent and returns undefined on error', async () => {
        const error = new Error('Patch failed');
        axios.patch.mockRejectedValue(error);
        const res = await patchService('/api/items/1', {});
        expect(maintenanceHelper.dispatchMaintenanceEvent).toHaveBeenCalledWith(error);
        expect(res).toBeUndefined();
    });
});
