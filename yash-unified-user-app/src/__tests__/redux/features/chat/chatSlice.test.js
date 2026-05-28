import chatReducer, {
    setCurrentActiveSession,
    setNewConversations,
    setMessageToEmptyForChat,
    setCurrentActiveTeams,
    setCurrentLoggedInUserProfile,
    setAllSupportListToNull,
    setTokenUsageByTeam,
    updateLiveTokenUsage,
    setCurrentActiveAgent,
    setLoadingForSession,
    resetLoadingStates,
    setCurrentActiveTabforSwitch,
    setActiveSidebarContent,
    updateSessionPendingState,
} from '../../../../redux/features/chat/chatSlice';
import {
    getAgentCards,
    getConverstionsBySessionId,
    ListAllSession,
} from '../../../../redux/features/chat/chatActions';

const getInitialState = () => chatReducer(undefined, { type: '@@INIT' });

// ─── Initial state ────────────────────────────────────────────────────────────

describe('chatSlice — initial state', () => {
    it('has correct default values', () => {
        const state = getInitialState();
        expect(state.currentActiveSession).toBeNull();
        expect(state.currentActiveAgent).toBeNull();
        expect(state.currentActiveTeams).toBeNull();
        expect(state.newConversations).toBeNull();
        expect(state.messageToEmptyForChat).toBe(true);
        expect(state.currentActiveTabforSwitch).toBe('chat');
        expect(state.sessions.data).toEqual([]);
        expect(state.conversations.data).toEqual([]);
        expect(state.loadingBySession).toEqual({});
    });
});

// ─── setCurrentActiveSession ──────────────────────────────────────────────────

describe('setCurrentActiveSession', () => {
    it('sets the active session', () => {
        const session = { id: 'sess-1', name: 'Session 1' };
        const state = chatReducer(getInitialState(), setCurrentActiveSession(session));
        expect(state.currentActiveSession).toEqual(session);
    });

    it('clears the active session when payload is null', () => {
        const prev = { ...getInitialState(), currentActiveSession: { id: 'sess-1' } };
        const state = chatReducer(prev, setCurrentActiveSession(null));
        expect(state.currentActiveSession).toBeNull();
    });
});

// ─── setNewConversations ──────────────────────────────────────────────────────

describe('setNewConversations', () => {
    it('sets new conversations', () => {
        const state = chatReducer(getInitialState(), setNewConversations({ id: 'conv-1' }));
        expect(state.newConversations).toEqual({ id: 'conv-1' });
    });

    it('clears new conversations when payload is null', () => {
        const prev = { ...getInitialState(), newConversations: { id: 'conv-1' } };
        const state = chatReducer(prev, setNewConversations(null));
        expect(state.newConversations).toBeNull();
    });
});

// ─── setMessageToEmptyForChat ─────────────────────────────────────────────────

describe('setMessageToEmptyForChat', () => {
    it('always sets messageToEmptyForChat to true', () => {
        const prev = { ...getInitialState(), messageToEmptyForChat: false };
        const state = chatReducer(prev, setMessageToEmptyForChat());
        expect(state.messageToEmptyForChat).toBe(true);
    });
});

// ─── setCurrentActiveTeams ────────────────────────────────────────────────────

describe('setCurrentActiveTeams', () => {
    it('sets the active team', () => {
        const team = { team_id: 'team-1', name: 'Dev Team' };
        const state = chatReducer(getInitialState(), setCurrentActiveTeams(team));
        expect(state.currentActiveTeams).toEqual(team);
    });
});

// ─── setCurrentLoggedInUserProfile ────────────────────────────────────────────

describe('setCurrentLoggedInUserProfile', () => {
    it('sets the logged-in user profile', () => {
        const profile = { userId: 'u1', name: 'John Doe' };
        const state = chatReducer(getInitialState(), setCurrentLoggedInUserProfile(profile));
        expect(state.currentLoggedInUserProfile).toEqual(profile);
    });
});

// ─── setAllSupportListToNull ──────────────────────────────────────────────────

describe('setAllSupportListToNull', () => {
    it('sets listSupportSubject data to the given value', () => {
        const state = chatReducer(getInitialState(), setAllSupportListToNull([]));
        expect(state.listSupportSubject.data).toEqual([]);
    });
});

// ─── setTokenUsageByTeam ──────────────────────────────────────────────────────

describe('setTokenUsageByTeam', () => {
    it('sets token usage data', () => {
        const tokenData = { cost_consumed: 10, cost_cap: 100 };
        const state = chatReducer(getInitialState(), setTokenUsageByTeam(tokenData));
        expect(state.tokenUsageByTeam.data).toEqual(tokenData);
    });

    it('resets teamId to null', () => {
        const prev = {
            ...getInitialState(),
            tokenUsageByTeam: { data: null, teamId: 'team-1', loading: false, error: null },
        };
        const state = chatReducer(prev, setTokenUsageByTeam({ cost_consumed: 5 }));
        expect(state.tokenUsageByTeam.teamId).toBeNull();
    });
});

// ─── setCurrentActiveAgent ────────────────────────────────────────────────────

describe('setCurrentActiveAgent', () => {
    it('sets the active agent', () => {
        const agent = { agent_id: 'agent-1', name: 'MyAgent' };
        const state = chatReducer(getInitialState(), setCurrentActiveAgent(agent));
        expect(state.currentActiveAgent).toEqual(agent);
    });
});

// ─── setLoadingForSession ─────────────────────────────────────────────────────

describe('setLoadingForSession', () => {
    it('sets loading true for a specific session', () => {
        const state = chatReducer(getInitialState(), setLoadingForSession({ sessionId: 'sess-1', loading: true }));
        expect(state.loadingBySession['sess-1']).toBe(true);
    });

    it('sets loading false for a specific session', () => {
        const prev = { ...getInitialState(), loadingBySession: { 'sess-1': true } };
        const state = chatReducer(prev, setLoadingForSession({ sessionId: 'sess-1', loading: false }));
        expect(state.loadingBySession['sess-1']).toBe(false);
    });

    it('ignores null sessionId', () => {
        const state = chatReducer(getInitialState(), setLoadingForSession({ sessionId: null, loading: true }));
        expect(state.loadingBySession).toEqual({});
    });

    it('ignores undefined sessionId', () => {
        const state = chatReducer(getInitialState(), setLoadingForSession({ sessionId: undefined, loading: true }));
        expect(state.loadingBySession).toEqual({});
    });

    it('tracks loading for multiple sessions independently', () => {
        let state = chatReducer(getInitialState(), setLoadingForSession({ sessionId: 'sess-1', loading: true }));
        state = chatReducer(state, setLoadingForSession({ sessionId: 'sess-2', loading: false }));
        expect(state.loadingBySession['sess-1']).toBe(true);
        expect(state.loadingBySession['sess-2']).toBe(false);
    });
});

// ─── resetLoadingStates ───────────────────────────────────────────────────────

describe('resetLoadingStates', () => {
    it('clears all loading states', () => {
        const prev = { ...getInitialState(), loadingBySession: { 'sess-1': true, 'sess-2': false } };
        const state = chatReducer(prev, resetLoadingStates());
        expect(state.loadingBySession).toEqual({});
    });

    it('is a no-op when loadingBySession is already empty', () => {
        const state = chatReducer(getInitialState(), resetLoadingStates());
        expect(state.loadingBySession).toEqual({});
    });
});

// ─── setCurrentActiveTabforSwitch ─────────────────────────────────────────────

describe('setCurrentActiveTabforSwitch', () => {
    it('sets the active tab', () => {
        const state = chatReducer(getInitialState(), setCurrentActiveTabforSwitch('workspace'));
        expect(state.currentActiveTabforSwitch).toBe('workspace');
    });

    it('switches back to chat tab', () => {
        const prev = { ...getInitialState(), currentActiveTabforSwitch: 'workspace' };
        const state = chatReducer(prev, setCurrentActiveTabforSwitch('chat'));
        expect(state.currentActiveTabforSwitch).toBe('chat');
    });
});

// ─── setActiveSidebarContent ──────────────────────────────────────────────────

describe('setActiveSidebarContent', () => {
    it('sets the sidebar content', () => {
        const state = chatReducer(getInitialState(), setActiveSidebarContent('notifications'));
        expect(state.activeSidebarContent).toBe('notifications');
    });

    it('clears sidebar content with null', () => {
        const prev = { ...getInitialState(), activeSidebarContent: 'notifications' };
        const state = chatReducer(prev, setActiveSidebarContent(null));
        expect(state.activeSidebarContent).toBeNull();
    });
});

// ─── updateLiveTokenUsage ─────────────────────────────────────────────────────

describe('updateLiveTokenUsage', () => {
    const prevWithData = {
        ...getInitialState(),
        tokenUsageByTeam: {
            data: { cost_consumed: 5, cost_cap: 100, total_consumed: 50, total_cap: 1000 },
            teamId: null,
            loading: false,
            error: null,
        },
    };

    it('updates cost_consumed in existing data', () => {
        const state = chatReducer(prevWithData, updateLiveTokenUsage({ cost_consumed: 20 }));
        expect(state.tokenUsageByTeam.data.cost_consumed).toBe(20);
    });

    it('does not change fields not present in payload', () => {
        const state = chatReducer(prevWithData, updateLiveTokenUsage({ cost_consumed: 20 }));
        expect(state.tokenUsageByTeam.data.cost_cap).toBe(100);
        expect(state.tokenUsageByTeam.data.total_cap).toBe(1000);
    });

    it('coerces string numbers to Number type', () => {
        const state = chatReducer(prevWithData, updateLiveTokenUsage({ cost_consumed: '15.5' }));
        expect(state.tokenUsageByTeam.data.cost_consumed).toBe(15.5);
    });

    it('creates data object when none exists', () => {
        const prev = {
            ...getInitialState(),
            tokenUsageByTeam: { data: null, teamId: null, loading: false, error: null },
        };
        const state = chatReducer(prev, updateLiveTokenUsage({
            cost_consumed: 10,
            cost_cap: 200,
            total_consumed: 100,
            total_cap: 2000,
        }));
        expect(state.tokenUsageByTeam.data).toEqual({
            cost_consumed: 10,
            cost_cap: 200,
            total_consumed: 100,
            total_cap: 2000,
        });
    });

    it('handles nested payload.data wrapper', () => {
        const state = chatReducer(prevWithData, updateLiveTokenUsage({ data: { cost_consumed: 30 } }));
        expect(state.tokenUsageByTeam.data.cost_consumed).toBe(30);
    });
});

// ─── updateSessionPendingState ────────────────────────────────────────────────

describe('updateSessionPendingState', () => {
    const prevWithSessions = {
        ...getInitialState(),
        sessions: {
            data: [
                { id: 'sess-1', has_pending_request: true, pending_request: { task: 'running' } },
                { id: 'sess-2', has_pending_request: true, pending_request: { task: 'running' } },
            ],
            loading: false,
            error: null,
            cursor: null,
            hasMore: false,
        },
        currentActiveSession: { id: 'sess-1', has_pending_request: true, pending_request: { task: 'running' } },
    };

    it('sets has_pending_request false for the matching session', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'sess-1', has_pending_request: false }));
        expect(state.sessions.data[0].has_pending_request).toBe(false);
    });

    it('clears pending_request when has_pending_request is false', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'sess-1', has_pending_request: false }));
        expect(state.sessions.data[0].pending_request).toEqual({});
    });

    it('does not affect other sessions', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'sess-1', has_pending_request: false }));
        expect(state.sessions.data[1].has_pending_request).toBe(true);
        expect(state.sessions.data[1].pending_request).toEqual({ task: 'running' });
    });

    it('updates currentActiveSession when its id matches', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'sess-1', has_pending_request: false }));
        expect(state.currentActiveSession.has_pending_request).toBe(false);
        expect(state.currentActiveSession.pending_request).toEqual({});
    });

    it('does not update currentActiveSession when id does not match', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'sess-2', has_pending_request: false }));
        expect(state.currentActiveSession.has_pending_request).toBe(true);
    });

    it('sets has_pending_request true for matching session', () => {
        const prev = {
            ...prevWithSessions,
            sessions: {
                ...prevWithSessions.sessions,
                data: [{ id: 'sess-1', has_pending_request: false, pending_request: {} }],
            },
        };
        const state = chatReducer(prev, updateSessionPendingState({ sessionId: 'sess-1', has_pending_request: true }));
        expect(state.sessions.data[0].has_pending_request).toBe(true);
    });

    it('handles non-existent sessionId gracefully', () => {
        const state = chatReducer(prevWithSessions, updateSessionPendingState({ sessionId: 'does-not-exist', has_pending_request: false }));
        expect(state.sessions.data[0].has_pending_request).toBe(true);
        expect(state.sessions.data[1].has_pending_request).toBe(true);
    });
});

// ─── extraReducers — getConverstionsBySessionId ───────────────────────────────

describe('extraReducers — getConverstionsBySessionId', () => {
    it('sets loading true and clears error on pending', () => {
        const prev = { ...getInitialState(), conversations: { data: [], loading: false, error: 'old error' } };
        const state = chatReducer(prev, getConverstionsBySessionId.pending('req-1', 'sess-1'));
        expect(state.conversations.loading).toBe(true);
        expect(state.conversations.error).toBeNull();
    });

    it('sets conversation data and loading false on fulfilled', () => {
        const payload = { data: { data: { conversation: [{ id: 'msg-1' }, { id: 'msg-2' }] } } };
        const state = chatReducer(getInitialState(), getConverstionsBySessionId.fulfilled(payload, 'req-1', 'sess-1'));
        expect(state.conversations.loading).toBe(false);
        expect(state.conversations.data).toEqual([{ id: 'msg-1' }, { id: 'msg-2' }]);
    });

    it('sets empty array when conversation key is missing on fulfilled', () => {
        const payload = { data: { data: {} } };
        const state = chatReducer(getInitialState(), getConverstionsBySessionId.fulfilled(payload, 'req-1', 'sess-1'));
        expect(state.conversations.data).toEqual([]);
    });

    it('sets error and loading false on rejected', () => {
        const state = chatReducer(
            getInitialState(),
            getConverstionsBySessionId.rejected(null, 'req-1', 'sess-1', { error: 'Fetch failed' })
        );
        expect(state.conversations.loading).toBe(false);
        expect(state.conversations.error).toBe('Fetch failed');
    });

    it('uses fallback error message when payload has no error field', () => {
        const state = chatReducer(
            getInitialState(),
            getConverstionsBySessionId.rejected(null, 'req-1', 'sess-1', {})
        );
        expect(state.conversations.error).toBe('Failed to fetch conversations');
    });
});

// ─── extraReducers — ListAllSession ──────────────────────────────────────────

describe('extraReducers — ListAllSession', () => {
    it('sets loading true on non-append pending', () => {
        const state = chatReducer(getInitialState(), ListAllSession.pending('req-1', { append: false }));
        expect(state.sessions.loading).toBe(true);
        expect(state.sessions.error).toBeNull();
    });

    it('does not set loading on append pending', () => {
        const state = chatReducer(getInitialState(), ListAllSession.pending('req-1', { append: true }));
        expect(state.sessions.loading).toBe(false);
    });

    it('replaces session data on fulfilled (non-append)', () => {
        const payload = {
            data: { items: [{ id: 'sess-1' }, { id: 'sess-2' }], meta: { next_cursor: null } },
        };
        const state = chatReducer(getInitialState(), ListAllSession.fulfilled(payload, 'req-1', { append: false }));
        expect(state.sessions.data).toHaveLength(2);
        expect(state.sessions.hasMore).toBe(false);
    });

    it('appends unique sessions on fulfilled with append flag', () => {
        const prev = {
            ...getInitialState(),
            sessions: { data: [{ id: 'sess-1' }], loading: false, error: null, cursor: null, hasMore: true },
        };
        const payload = {
            data: { items: [{ id: 'sess-2' }], meta: { next_cursor: 'cursor-abc' } },
            append: true,
        };
        const state = chatReducer(prev, ListAllSession.fulfilled(payload, 'req-1', { append: true }));
        expect(state.sessions.data).toHaveLength(2);
        expect(state.sessions.hasMore).toBe(true);
        expect(state.sessions.cursor).toBe('cursor-abc');
    });

    it('does not add duplicate sessions on append', () => {
        const prev = {
            ...getInitialState(),
            sessions: { data: [{ id: 'sess-1' }], loading: false, error: null, cursor: null, hasMore: true },
        };
        const payload = {
            data: { items: [{ id: 'sess-1' }], meta: { next_cursor: null } },
            append: true,
        };
        const state = chatReducer(prev, ListAllSession.fulfilled(payload, 'req-1', { append: true }));
        expect(state.sessions.data).toHaveLength(1);
        expect(state.sessions.hasMore).toBe(false);
    });

    it('sets hasMore false when items is empty', () => {
        const payload = { data: { items: [], meta: {} } };
        const state = chatReducer(getInitialState(), ListAllSession.fulfilled(payload, 'req-1', { append: false }));
        expect(state.sessions.hasMore).toBe(false);
    });

    it('sets error and loading false on rejected', () => {
        const state = chatReducer(
            getInitialState(),
            ListAllSession.rejected(null, 'req-1', {}, { error: 'Session fetch failed' })
        );
        expect(state.sessions.loading).toBe(false);
        expect(state.sessions.error).toBe('Session fetch failed');
    });

    it('uses fallback error message on rejected', () => {
        const state = chatReducer(
            getInitialState(),
            ListAllSession.rejected(null, 'req-1', {}, {})
        );
        expect(state.sessions.error).toBe('Failed to fetch sessions');
    });
});

// ─── extraReducers — getAgentCards ────────────────────────────────────────────

describe('extraReducers — getAgentCards', () => {
    it('sets loading true on pending', () => {
        const state = chatReducer(getInitialState(), getAgentCards.pending('req-1'));
        expect(state.allAgentCards.loading).toBe(true);
        expect(state.allAgentCards.error).toBeNull();
    });

    it('sets agent data and loading false on fulfilled', () => {
        const payload = { data: { data: [{ agent_id: 'a1', name: 'Agent One' }] } };
        const state = chatReducer(getInitialState(), getAgentCards.fulfilled(payload, 'req-1'));
        expect(state.allAgentCards.loading).toBe(false);
        expect(state.allAgentCards.data).toHaveLength(1);
        expect(state.allAgentCards.data[0].name).toBe('Agent One');
    });

    it('sets empty array when data is missing on fulfilled', () => {
        const payload = { data: {} };
        const state = chatReducer(getInitialState(), getAgentCards.fulfilled(payload, 'req-1'));
        expect(state.allAgentCards.data).toEqual([]);
    });

    it('updates currentActiveAgent from the new agent list on fulfilled', () => {
        const prev = { ...getInitialState(), currentActiveAgent: { agent_id: 'a1', name: 'Old Name' } };
        const payload = { data: { data: [{ agent_id: 'a1', name: 'Updated Name' }] } };
        const state = chatReducer(prev, getAgentCards.fulfilled(payload, 'req-1'));
        expect(state.currentActiveAgent.name).toBe('Updated Name');
    });

    it('does not change currentActiveAgent when agent_id is not in new list', () => {
        const prev = { ...getInitialState(), currentActiveAgent: { agent_id: 'a99', name: 'Orphan Agent' } };
        const payload = { data: { data: [{ agent_id: 'a1', name: 'Agent One' }] } };
        const state = chatReducer(prev, getAgentCards.fulfilled(payload, 'req-1'));
        expect(state.currentActiveAgent.name).toBe('Orphan Agent');
    });

    it('sets error and loading false on rejected', () => {
        const state = chatReducer(
            getInitialState(),
            getAgentCards.rejected(null, 'req-1', undefined, { error: 'Agent fetch failed' })
        );
        expect(state.allAgentCards.loading).toBe(false);
        expect(state.allAgentCards.error).toBe('Agent fetch failed');
    });

    it('uses fallback error message on rejected', () => {
        const state = chatReducer(
            getInitialState(),
            getAgentCards.rejected(null, 'req-1', undefined, {})
        );
        expect(state.allAgentCards.error).toBe('Failed to fetch all agents');
    });
});
