import { createSlice } from '@reduxjs/toolkit';
import { createSupportTicket, getAgentCards, getConverstionsBySessionId, getListPlatformSubject, getListSupportSubject, getTokenUsageByTeam, getUsageReport, getUserProfile, getUserTeams, ListAllSession, promptEnhancer, s3UploadedAttachments, masterFilterAgents, getSessionAttachments, getSessionArchivedAttachments, restoreS3Attachments, restoreEmbeddingAttachments, getUserUploadedAttachments, getUserArchivedAttachments, getAllAttachmentsByAgent, getAttachmentsByAgent } from './chatActions';



const initialState = {

  loadingBySession: {},

  // Conversations
  conversations: {
    data: [],
    loading: false,
    error: null,
  },

  // Sessions
  sessions: {
    data: [],
    loading: false,
    error: null,
    cursor: null,
    hasMore: false,
  },

  // Usage Report
  usageReport: {
    data: {},
    loading: false,
    error: null,
  },

  // Agent Cards
  allAgentCards: {
    data: [],
    loading: false,
    error: null,
  },

  // Prompt Enhancer
  promptEnhancer: {
    data: {},
    loading: false,
    error: null,
  },

  // User Teams
  userTeams: {
    data: [],
    loading: false,
    error: null,
  },

  // Support Subject List
  listSupportSubject: {
    data: [],
    loading: false,
    error: null,
  },

  // Platform Subject List
  listPlatformSubject: {
    data: [],
    loading: false,
    error: null,
  },

  // Support Ticket
  supportTicket: {
    data: [],
    loading: false,
    error: null,
  },

  // Token Usage By Team
  tokenUsageByTeam: {
    data: null,
    teamId: null,   // tracks which team the data belongs to
    loading: false,
    error: null,
  },

  // User Profile
  userProfile: {
    data: null,
    loading: false,
    error: null,
  },

  // S3 Uploaded Attachments
  s3UploadedAttachments: {
    data: [],
    loading: false,
    error: null,
  },

  // Session Uploaded Attachments (paginated)
  sessionAttachments: {
    data: [],
    total: 0,
    page: 1,
    pageSize: 5,
    loading: false,
    error: null,
  },

  // Session Archived Attachments (paginated)
  sessionArchivedAttachments: {
    data: [],
    total: 0,
    page: 1,
    pageSize: 5,
    loading: false,
    error: null,
  },

  // Restore S3 Attachments
  restoreS3Attachments: {
    loading: false,
    error: null,
  },

  // Restore Embedding Attachments
  restoreEmbeddingAttachments: {
    loading: false,
    error: null,
  },

  // All attachments grouped by agent (no agentId filter — initial load)
  allAttachmentsByAgent: {
    agents: [],
    total: 0,
    page: 1,
    pageSize: 5,
    hasMore: false,
    loading: false,
    error: null,
  },

  // Attachments for a specific agent (keyed by agentId)
  attachmentsByAgent: {
    byAgentId: {},
    loading: false,
    error: null,
  },

  // User-wide uploaded attachments (grouped by agent — for Profile Files tab)
  userUploadedAttachments: {
    agents: [],
    loading: false,
    error: null,
  },

  // User-wide archived attachments (grouped by agent — for Profile Files tab)
  userArchivedAttachments: {
    agents: [],
    total: 0,
    page: 1,
    pageSize: 5,
    hasMore: false,
    loading: false,
    error: null,
  },

  // Industries (Master Data)
  masterFilterAgents: {
    data: [],
    loading: false,
    error: null,
  },

  // Non-async state properties
  currentActiveSession: null,
  currentActiveAgent: null,
  currentActiveTeams: null,
  newConversations: null,
  messageToEmptyForChat: true,
  currentActiveTabforSwitch: 'chat',
  currentLoggedInUserProfile: null,
  activeSidebarContent: localStorage.getItem('activeSecondaryContent') || null,

  // Chat/Files tab in CurrentAgentIndicator
  chatContentTab: 'chat',
  // Attachment to highlight in chat (set by "View in Chat")
  highlightedAttachmentId: null,
};

export const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {

    setCurrentActiveSession: (state, action) => {
      state.currentActiveSession = action.payload;
    },

    setNewConversations: (state, action) => {
      state.newConversations = action.payload;
    },

    // Reset conversations when new conversations flag is set to false
    setMessageToEmptyForChat: (state, _action) => {
      state.messageToEmptyForChat = true  // Reset conversations when new conversations flag is set to false;
    },


    setCurrentActiveTeams: (state, action) => {
      state.currentActiveTeams = action.payload  // Reset conversations when new conversations flag is set to false;
    },

    setCurrentLoggedInUserProfile: (state, action) => {
      state.currentLoggedInUserProfile = action.payload  // Reset conversations when new conversations flag is set to false;
    },


    setAllSupportListToNull: (state, action) => {
      state.listSupportSubject.data = action.payload
    },
    setTokenUsageByTeam: (state, action) => {
      state.tokenUsageByTeam.data = action.payload;
      state.tokenUsageByTeam.teamId = null; // reset tracking on manual clear
    },
    updateLiveTokenUsage: (state, action) => {
      const payload = action.payload?.data || action.payload;
      if (state.tokenUsageByTeam.data) {
        if (payload.cost_consumed !== undefined) state.tokenUsageByTeam.data.cost_consumed = Number(payload.cost_consumed);
        if (payload.cost_cap !== undefined) state.tokenUsageByTeam.data.cost_cap = Number(payload.cost_cap);
        if (payload.total_consumed !== undefined) state.tokenUsageByTeam.data.total_consumed = Number(payload.total_consumed);
        if (payload.total_cap !== undefined) state.tokenUsageByTeam.data.total_cap = Number(payload.total_cap);
      } else {
        state.tokenUsageByTeam.data = {
          cost_consumed: Number(payload.cost_consumed ?? 0),
          cost_cap: Number(payload.cost_cap ?? 0),
          total_consumed: Number(payload.total_consumed ?? 0),
          total_cap: Number(payload.total_cap ?? 0),
        };
      }
    },
    setCurrentActiveAgent: (state, action) => {
      state.currentActiveAgent = action.payload
    },


    setLoadingForSession: (state, action) => {
      const { sessionId, loading } = action.payload;
      if (!sessionId) return; // prevents keys like null/undefined
      if (!state.loadingBySession) state.loadingBySession = {};
      state.loadingBySession[sessionId] = loading;
    },

    resetLoadingStates: (state) => {
      state.loadingBySession = {};
    },



    //workspace and chat switch
    setCurrentActiveTabforSwitch: (state, action) => {
      state.currentActiveTabforSwitch = action.payload
    },

    // Track active sidebar panel so components can clear filters on switch
    setActiveSidebarContent: (state, action) => {
      state.activeSidebarContent = action.payload
    },

    setChatContentTab: (state, action) => {
      state.chatContentTab = action.payload
    },

    setHighlightedAttachment: (state, action) => {
      state.highlightedAttachmentId = action.payload
    },

    // Manually update session pending state (e.g. on WebSocket event)
    updateSessionPendingState: (state, action) => {
      const { sessionId, has_pending_request } = action.payload;
      if (state.sessions.data) {
        const sessionIndex = state.sessions.data.findIndex(s => s.id === sessionId || s.session_id === sessionId);
        if (sessionIndex !== -1) {
          state.sessions.data[sessionIndex].has_pending_request = has_pending_request;
          if (!has_pending_request) {
            state.sessions.data[sessionIndex].pending_request = {};
          }
        }
      }
      // Also update currentActiveSession if it matches
      if (state.currentActiveSession && (state.currentActiveSession.id === sessionId || state.currentActiveSession.session_id === sessionId)) {
        state.currentActiveSession.has_pending_request = has_pending_request;
        if (!has_pending_request) {
          state.currentActiveSession.pending_request = {};
        }
      }
    },



  },
  extraReducers: (builder) => {
    builder
      // ✅ Get conversations by session ID
      .addCase(getConverstionsBySessionId.pending, (state) => {
        state.conversations.loading = true;
        state.conversations.error = null;
      })
      .addCase(getConverstionsBySessionId.fulfilled, (state, action) => {
        state.conversations.loading = false;
        const sessionData = action.payload?.data?.data || {};
        state.conversations.data = sessionData.conversation || [];

        // Sync currentActiveSession if it matches the fetched session
        if (state.currentActiveSession &&
          (state.currentActiveSession.id === action.meta.arg ||
            state.currentActiveSession.session_id === action.meta.arg)) {
          // Merge to preserve any local state if needed, but the server data is the source of truth
          state.currentActiveSession = {
            ...state.currentActiveSession,
            ...sessionData
          };
        }
      })
      .addCase(getConverstionsBySessionId.rejected, (state, action) => {
        state.conversations.loading = false;
        state.conversations.error = action.payload?.error || 'Failed to fetch conversations';
      })

      // ✅ List all sessions (always store as array)
      .addCase(ListAllSession.pending, (state, action) => {
        if (!action.meta.arg.append) {
          state.sessions.loading = true;
        }
        state.sessions.error = null;
      })
      .addCase(ListAllSession.fulfilled, (state, action) => {
        state.sessions.loading = false;

        // action.payload is { ...response.data, append }
        // Based on workspaceSlice, response.data has a .data property which has .items

        const payload = action.payload || {};
        const responseData = payload.data || {}; // This is where items and meta are likely located

        // Extract items: Try payload.items (direct) or payload.data.items (nested) or responseData itself
        const items = Array.isArray(responseData) ? responseData : (responseData.items || payload.items || []);

        // Extract cursor from meta
        const meta = responseData.meta || payload.meta || {};
        state.sessions.cursor = meta.next_cursor || null;
        state.sessions.hasMore = !!meta.next_cursor;

        if (payload.append) {
          const existingIds = new Set(state.sessions.data.map(s => s.id));
          const uniqueNewSessions = items.filter(s => !existingIds.has(s.id));

          if (uniqueNewSessions.length > 0) {
            state.sessions.data = [...state.sessions.data, ...uniqueNewSessions];
          } else if (items.length > 0) {
            // We received items but they were all duplicates. 
            // This suggests a loop or invalid pagination state. Stop fetching.
            state.sessions.hasMore = false;
          }
        } else {
          state.sessions.data = Array.isArray(items) ? items : [items];
        }

        // Safety: If no items returned, we are definitely done.
        if (!items || items.length === 0) {
          state.sessions.hasMore = false;
        }
      })
      .addCase(ListAllSession.rejected, (state, action) => {
        state.sessions.loading = false;
        state.sessions.error = action.payload?.error || 'Failed to fetch sessions';
      })


      // All agents card for chat app
      .addCase(getAgentCards.pending, (state) => {
        state.allAgentCards.loading = true;
        state.allAgentCards.error = null;
      })
      .addCase(getAgentCards.fulfilled, (state, action) => {
        state.allAgentCards.loading = false;
        const agents = action.payload?.data?.data || [];
        state.allAgentCards.data = agents;
        if (state.currentActiveAgent?.agent_id) {
          const latest = agents.find(a => a.agent_id === state.currentActiveAgent.agent_id);
          if (latest) {
            state.currentActiveAgent = latest;
            localStorage.setItem('currentActiveAgent', JSON.stringify(latest));
          }
        }
      })
      .addCase(getAgentCards.rejected, (state, action) => {
        state.allAgentCards.loading = false;
        state.allAgentCards.error = action.payload?.error || 'Failed to fetch all agents';
      })

      .addCase(getUsageReport.pending, (state) => {
        state.usageReport.loading = true;
        state.usageReport.error = null;
      })
      .addCase(getUsageReport.fulfilled, (state, action) => {
        state.usageReport.loading = false;
        state.usageReport.data = action.payload?.data || {};
      })
      .addCase(getUsageReport.rejected, (state, action) => {
        state.usageReport.loading = false;
        state.usageReport.error = action.payload?.error || 'Failed to fetch usage report';
      })

      .addCase(promptEnhancer.pending, (state) => {
        state.promptEnhancer.loading = true;
        state.promptEnhancer.error = null;
      })
      .addCase(promptEnhancer.fulfilled, (state, action) => {
        state.promptEnhancer.loading = false;
        state.promptEnhancer.data = action.payload?.data?.data || {};
      })
      .addCase(promptEnhancer.rejected, (state, action) => {
        state.promptEnhancer.loading = false;
        state.promptEnhancer.error = action.payload?.error || 'Failed to fetch prompt enhancer';
      })


      .addCase(getUserTeams.pending, (state) => {
        state.userTeams.loading = true;
        state.userTeams.error = null;
      })
      .addCase(getUserTeams.fulfilled, (state, action) => {
        state.userTeams.loading = false;
        const teams = action.payload?.data || [];
        state.userTeams.data = teams;
        if (state.currentActiveTeams?.team_id) {
          const latest = teams.find(t => t.team_id === state.currentActiveTeams.team_id);
          if (latest) {
            state.currentActiveTeams = latest;
            localStorage.setItem('currentActiveTeams', JSON.stringify(latest));
          }
        }
      })
      .addCase(getUserTeams.rejected, (state, action) => {
        state.userTeams.loading = false;
        state.userTeams.error = action.payload || 'Failed to fetch user teams';
      })



      .addCase(getListSupportSubject.pending, (state) => {
        state.listSupportSubject.loading = true;
        state.listSupportSubject.error = null;
      })
      .addCase(getListSupportSubject.fulfilled, (state, action) => {
        state.listSupportSubject.loading = false;
        state.listSupportSubject.data = action.payload?.data || [];
      })
      .addCase(getListSupportSubject.rejected, (state, action) => {
        state.listSupportSubject.loading = false;
        state.listSupportSubject.error = action.payload || 'Failed to fetch list of subject';
      })


      .addCase(getListPlatformSubject.pending, (state) => {
        state.listPlatformSubject.loading = true;
        state.listPlatformSubject.error = null;
      })
      .addCase(getListPlatformSubject.fulfilled, (state, action) => {
        state.listPlatformSubject.loading = false;
        state.listPlatformSubject.data = action.payload?.data || [];
      })
      .addCase(getListPlatformSubject.rejected, (state, action) => {
        state.listPlatformSubject.loading = false;
        state.listPlatformSubject.error = action.payload || 'Failed to fetch list of subject';
      })

      .addCase(createSupportTicket.pending, (state) => {
        state.supportTicket.loading = true;
        state.supportTicket.error = null;
      })
      .addCase(createSupportTicket.fulfilled, (state, action) => {
        state.supportTicket.loading = false;
        state.supportTicket.data = action.payload?.data || [];
      })
      .addCase(createSupportTicket.rejected, (state, action) => {
        state.supportTicket.loading = false;
        state.supportTicket.error = action.payload || 'Failed to fetch list of subject';
      })


      .addCase(getTokenUsageByTeam.pending, (state, action) => {
        state.tokenUsageByTeam.loading = true;
        state.tokenUsageByTeam.error = null;
        // Clear stale data immediately so previous team's data is not shown
        state.tokenUsageByTeam.data = null;
        state.tokenUsageByTeam.teamId = action.meta.arg || null; // arg is the teamId passed
      })
      .addCase(getTokenUsageByTeam.fulfilled, (state, action) => {
        state.tokenUsageByTeam.loading = false;
        // Only store data if it still belongs to the team we requested
        if (state.tokenUsageByTeam.teamId === action.meta.arg) {
          state.tokenUsageByTeam.data = action.payload?.data || null;
        }
      })
      .addCase(getTokenUsageByTeam.rejected, (state, action) => {
        state.tokenUsageByTeam.loading = false;
        state.tokenUsageByTeam.data = null;
        state.tokenUsageByTeam.error = action.payload || 'Failed to fetch token usage';
      })


      .addCase(getUserProfile.pending, (state) => {
        state.userProfile.loading = true;
        state.userProfile.error = null;
      })
      .addCase(getUserProfile.fulfilled, (state, action) => {
        state.userProfile.loading = false;
        state.userProfile.data = action.payload || null;

      })
      .addCase(getUserProfile.rejected, (state, action) => {
        state.userProfile.loading = false;
        state.userProfile.error = action.payload || 'Failed to fetch User Profile';
      })




      // ✅ List all sessions (always store as array)
      .addCase(s3UploadedAttachments.pending, (state) => {
        state.s3UploadedAttachments.loading = true;
        state.s3UploadedAttachments.error = null;
      })
      .addCase(s3UploadedAttachments.fulfilled, (state, action) => {
        state.s3UploadedAttachments.loading = false;
        console.log("s3UploadedAttachments action.payload:", action.payload);
        // action.payload is array or []
        state.s3UploadedAttachments.data = action.payload?.data?.attachments || [];
      })
      .addCase(s3UploadedAttachments.rejected, (state, action) => {
        state.s3UploadedAttachments.loading = false;
        state.s3UploadedAttachments.error = action.payload?.data?.message || 'Failed to show attachments of S3';
      })

      // Industries
      .addCase(masterFilterAgents.pending, (state) => {
        state.masterFilterAgents.loading = true;
        state.masterFilterAgents.error = null;
      })
      .addCase(masterFilterAgents.fulfilled, (state, action) => {
        state.masterFilterAgents.loading = false;
        state.masterFilterAgents.data = action.payload || [];
      })
      .addCase(masterFilterAgents.rejected, (state, action) => {
        state.masterFilterAgents.loading = false;
        state.masterFilterAgents.error = action.payload || 'Failed to fetch industries';
      })

      // Session Attachments (uploaded)
      .addCase(getSessionAttachments.pending, (state) => {
        state.sessionAttachments.loading = true;
        state.sessionAttachments.error = null;
      })
      .addCase(getSessionAttachments.fulfilled, (state, action) => {
        state.sessionAttachments.loading = false;
        const d = action.payload?.data || action.payload || {};
        const m = d?.meta || {};
        state.sessionAttachments.data = d?.attachments || [];
        state.sessionAttachments.total = m?.total ?? d?.total ?? 0;
        state.sessionAttachments.page = m?.page ?? d?.page ?? 1;
        state.sessionAttachments.pageSize = m?.size ?? d?.size ?? 5;
      })
      .addCase(getSessionAttachments.rejected, (state, action) => {
        state.sessionAttachments.loading = false;
        state.sessionAttachments.error = action.payload?.message || 'Failed to fetch session attachments';
      })

      // Session Archived Attachments
      .addCase(getSessionArchivedAttachments.pending, (state) => {
        state.sessionArchivedAttachments.loading = true;
        state.sessionArchivedAttachments.error = null;
      })
      .addCase(getSessionArchivedAttachments.fulfilled, (state, action) => {
        state.sessionArchivedAttachments.loading = false;
        const d = action.payload?.data || action.payload || {};
        const m = d?.meta || {};
        state.sessionArchivedAttachments.data = d?.attachments || [];
        state.sessionArchivedAttachments.total = m?.total ?? d?.total ?? 0;
        state.sessionArchivedAttachments.page = m?.page ?? d?.page ?? 1;
        state.sessionArchivedAttachments.pageSize = m?.size ?? d?.size ?? 5;
      })
      .addCase(getSessionArchivedAttachments.rejected, (state, action) => {
        state.sessionArchivedAttachments.loading = false;
        state.sessionArchivedAttachments.error = action.payload?.message || 'Failed to fetch archived attachments';
      })

      // Restore S3 Attachments
      .addCase(restoreS3Attachments.pending, (state) => {
        state.restoreS3Attachments.loading = true;
        state.restoreS3Attachments.error = null;
      })
      .addCase(restoreS3Attachments.fulfilled, (state) => {
        state.restoreS3Attachments.loading = false;
      })
      .addCase(restoreS3Attachments.rejected, (state, action) => {
        state.restoreS3Attachments.loading = false;
        state.restoreS3Attachments.error = action.payload?.message || 'Failed to restore attachments';
      })

      // Restore Embedding Attachments
      .addCase(restoreEmbeddingAttachments.pending, (state) => {
        state.restoreEmbeddingAttachments.loading = true;
        state.restoreEmbeddingAttachments.error = null;
      })
      .addCase(restoreEmbeddingAttachments.fulfilled, (state) => {
        state.restoreEmbeddingAttachments.loading = false;
      })
      .addCase(restoreEmbeddingAttachments.rejected, (state, action) => {
        state.restoreEmbeddingAttachments.loading = false;
        state.restoreEmbeddingAttachments.error = action.payload?.message || 'Failed to restore embedding attachments';
      })

      // User uploaded attachments (profile)
      .addCase(getUserUploadedAttachments.pending, (state) => {
        state.userUploadedAttachments.loading = true;
        state.userUploadedAttachments.error = null;
      })
      .addCase(getUserUploadedAttachments.fulfilled, (state, action) => {
        state.userUploadedAttachments.loading = false;
        state.userUploadedAttachments.agents = action.payload?.agents || action.payload?.data?.agents || [];
      })
      .addCase(getUserUploadedAttachments.rejected, (state, action) => {
        state.userUploadedAttachments.loading = false;
        state.userUploadedAttachments.error = action.payload?.message || 'Failed to fetch attachments';
      })

      // User archived attachments (profile)
      .addCase(getUserArchivedAttachments.pending, (state) => {
        state.userArchivedAttachments.loading = true;
        state.userArchivedAttachments.error = null;
      })
      .addCase(getUserArchivedAttachments.fulfilled, (state, action) => {
        state.userArchivedAttachments.loading = false;
        const d = action.payload?.data || action.payload || {};
        const ap = d?.agent_pagination || {};
        state.userArchivedAttachments.agents = d?.agents || [];
        state.userArchivedAttachments.total = ap?.total || 0;
        state.userArchivedAttachments.page = ap?.page || action.meta.arg?.agentPage || 1;
        state.userArchivedAttachments.pageSize = ap?.size || action.meta.arg?.agentSize || 10;
        state.userArchivedAttachments.hasMore = ap?.has_next || false;
      })
      .addCase(getUserArchivedAttachments.rejected, (state, action) => {
        state.userArchivedAttachments.loading = false;
        state.userArchivedAttachments.error = action.payload?.message || 'Failed to fetch archived attachments';
      })

      // All attachments by agent (no agent filter)
      .addCase(getAllAttachmentsByAgent.pending, (state) => {
        state.allAttachmentsByAgent.loading = true;
        state.allAttachmentsByAgent.error = null;
      })
      .addCase(getAllAttachmentsByAgent.fulfilled, (state, action) => {
        state.allAttachmentsByAgent.loading = false;
        const d = action.payload?.data || action.payload || {};
        const ap = d?.agent_pagination || {};
        state.allAttachmentsByAgent.agents = d?.agents || [];
        state.allAttachmentsByAgent.total = ap?.total || 0;
        state.allAttachmentsByAgent.page = ap?.page || action.meta.arg?.agentPage || 1;
        state.allAttachmentsByAgent.pageSize = ap?.size || action.meta.arg?.agentSize || 10;
        state.allAttachmentsByAgent.hasMore = ap?.has_next || false;
      })
      .addCase(getAllAttachmentsByAgent.rejected, (state, action) => {
        state.allAttachmentsByAgent.loading = false;
        state.allAttachmentsByAgent.error = action.payload?.message || 'Failed to fetch attachments by agent';
      })

      // Attachments for a specific agent (keyed by agentId so multiple open accordions don't clobber each other)
      .addCase(getAttachmentsByAgent.pending, (state, action) => {
        const { agentId, archived = false } = action.meta.arg || {};
        const key = agentId ? `${agentId}_${archived ? 'archived' : 'uploaded'}` : null;
        if (!state.attachmentsByAgent.byAgentId) state.attachmentsByAgent.byAgentId = {};
        state.attachmentsByAgent.loading = true;
        if (key) {
          const prev = state.attachmentsByAgent.byAgentId[key] || {};
          state.attachmentsByAgent.byAgentId[key] = { ...prev, loading: true, error: null };        }
      })
      .addCase(getAttachmentsByAgent.fulfilled, (state, action) => {
        const { agentId, archived = false } = action.meta.arg || {};
        const key = agentId ? `${agentId}_${archived ? 'archived' : 'uploaded'}` : null;
        if (!state.attachmentsByAgent.byAgentId) state.attachmentsByAgent.byAgentId = {};
        state.attachmentsByAgent.loading = false;
        if (key) {
          const payload = action.payload?.data || action.payload || {};
          // API may return a single agent object OR wrap it inside an agents array
          const agentPayload = payload?.agents?.[0] || payload;
          state.attachmentsByAgent.byAgentId[key] = {
            data: agentPayload?.attachments || [],
            pagination: agentPayload?.pagination || null,
            loading: false,
            error: null,
          };
        }
      })
      .addCase(getAttachmentsByAgent.rejected, (state, action) => {
        const { agentId, archived = false } = action.meta.arg || {};
        const key = agentId ? `${agentId}_${archived ? 'archived' : 'uploaded'}` : null;
        if (!state.attachmentsByAgent.byAgentId) state.attachmentsByAgent.byAgentId = {};
        state.attachmentsByAgent.loading = false;
        if (key) {
          const prev = state.attachmentsByAgent.byAgentId[key] || {};
          state.attachmentsByAgent.byAgentId[key] = { ...prev, loading: false, error: action.payload };
        }
      });



  },
});


export const { updateLiveTokenUsage, setCurrentActiveTabforSwitch, setActiveSidebarContent, resetLoadingStates, setLoadingForSession, setCurrentActiveSession, setNewConversations, setTokenUsageByTeam, setMessageToEmptyForChat, setCurrentActiveTeams, setCurrentLoggedInUserProfile, setAllSupportListToNull, setCurrentActiveAgent, updateSessionPendingState, setChatContentTab, setHighlightedAttachment } = chatSlice.actions;

export default chatSlice.reducer;
