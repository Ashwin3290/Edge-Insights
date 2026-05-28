import { createSlice } from '@reduxjs/toolkit';
import { fetchAllActualNotifications } from './notificationsSaga';

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: {
    agentResponses: {
      data: [],
      loading: true,
      error: null,
    },
    agentEvents: {
      data: [],
      loading: true,
      error: null,
    },
    agentReasoning: {
      data: [],
      loading: true,
      error: null,
    },
    documentEmbedding: {
      data: [],
      loading: false,
      error: null,
    },
    allActualNotifications: {
      data: [],
      loading: false,
      error: null,
    },
    triggerWorkspaceLiveMode: {
      data: [],
      loading: false,
      error: null,
    },
    workspacePresence: {
      data: null, // { workspace_id, agent_id, users: [] }
      loading: false,
      error: null,
    },
    workspaceTyping: {
      data: [], // [{ workspace_id, agent_id, user_id, user_name, timestamp }]
      loading: false,
      error: null,
    },
    latestBroadcast: {
      data: null,
      loading: false,
      error: null,
    },
    mcpConnection: {
      data: null,
      loading: false,
      error: null,
    },
    broadcastQueue: [],
    bulkDeleteStatus: {
      loading: false,
      error: null,
      success: false,
    },
    tokenRefreshTrigger: {
      data: [],
      loading: false,
      error: null,
    },
  },
  reducers: {
    fetchAgentNotifications(state) {
      state.agentResponses.loading = true;
      state.agentEvents.loading = true;
      state.agentResponses.error = null;
      state.agentEvents.error = null;
    },
    addAgentResponse(state, action) {
      const notif = action.payload?.data || action.payload;
      // Robust unique ID selection
      const uniqueId = notif.timestamp || notif.broadcast_id || notif.notification_id || Date.now();

      // Separate broadcast messages to store in latestBroadcast for UI triggers
      if (notif?.type === "broadcast") {
        state.latestBroadcast.data = { ...notif, id: uniqueId, timestamp: uniqueId };
        state.latestBroadcast.loading = false;
        state.latestBroadcast.error = null;
      }

      // Avoid duplicates using the uniqueId
      if (!state.agentResponses.data.some(n => (n.timestamp === uniqueId || n.id === uniqueId))) {
        state.agentResponses.data.push({ ...notif, id: uniqueId });
      }
      state.agentResponses.loading = false;
    },
    clearLatestBroadcast(state) {
      state.latestBroadcast.data = null;
      state.latestBroadcast.loading = false;
      state.latestBroadcast.error = null;
    },
    setLatestBroadcastLoading(state, action) {
      state.latestBroadcast.loading = action.payload;
    },
    setLatestBroadcastError(state, action) {
      state.latestBroadcast.error = action.payload;
      state.latestBroadcast.loading = false;
    },
    addBroadcast: (state, action) => {
      state.broadcastQueue.push({
        ...action.payload,
        notificationId: action.payload.broadcast_id || action.payload.id || `notif_${crypto.randomUUID()}`
      });
    },
    removeBroadcast: (state, action) => {
      state.broadcastQueue = state.broadcastQueue.filter(b => b.notificationId !== action.payload);
    },
    clearBulkDeleteStatus: (state) => {
      state.bulkDeleteStatus = {
        loading: false,
        error: null,
        success: false,
      };
    },
    addAgentEvent(state, action) {
      const notif = action.payload?.data || action.payload;
      const uniqueId = notif.timestamp;
      if (!state.agentEvents.data.some(n => n.timestamp === uniqueId)) {
        state.agentEvents.data.push({ ...notif, id: uniqueId });
      }
      state.agentEvents.loading = false;
    },
    addAgentReasoning(state, action) {
      const notif = action.payload?.data || action.payload;
      const uniqueId = notif.timestamp || `${notif.session_id}_${Date.now()}`;
      if (!state.agentReasoning.data.some(n => n.timestamp === uniqueId)) {
        state.agentReasoning.data.push({ ...notif, id: uniqueId });
      }
      state.agentReasoning.loading = false;
    },
    setAgentReasoningLoading(state, action) {
      state.agentReasoning.loading = action.payload;
    },
    setAgentReasoningError(state, action) {
      state.agentReasoning.error = action.payload;
      state.agentReasoning.loading = false;
    },
    clearAgentReasoning(state) {
      state.agentReasoning.data = [];
    },
    clearAgentReasoningForSession: (state, action) => {
      const sessionId = action.payload;
      state.agentReasoning.data = state.agentReasoning.data.filter(notif => notif?.session_id !== sessionId);
    },
    addDocumentEmbedding(state, action) {
      const notif = action.payload?.data || action.payload;
      const uniqueId = notif.s3_key || notif.attachment_id || notif.timestamp || `embedding_${Date.now()}`;
      const existingIndex = state.documentEmbedding.data.findIndex(
        n => n.s3_key && notif.s3_key && n.s3_key === notif.s3_key
      );
      if (existingIndex >= 0) {
        state.documentEmbedding.data[existingIndex] = { ...notif, id: uniqueId };
      } else {
        state.documentEmbedding.data.push({ ...notif, id: uniqueId });
      }
      state.documentEmbedding.loading = notif.progress !== 100;
    },
    setDocumentEmbeddingError(state, action) {
      state.documentEmbedding.error = action.payload;
      state.documentEmbedding.loading = false;
    },
    clearDocumentEmbedding(state) {
      state.documentEmbedding.data = [];
      state.documentEmbedding.loading = false;
    },
    clearDocumentEmbeddingForWorkspace: (state, action) => {
      const workspaceId = action.payload;
      state.documentEmbedding.data = state.documentEmbedding.data.filter(notif => notif?.workspace_id !== workspaceId);
    },
    setAllActualNotificationsLoading(state, action) {
      state.allActualNotifications.loading = action.payload;
    },
    setAllActualNotificationsError(state, action) {
      state.allActualNotifications.error = action.payload;
      state.allActualNotifications.loading = false;
    },
    addTriggerWorkspaceLiveMode(state, action) {
      const notif = action.payload?.data || action.payload;
      state.triggerWorkspaceLiveMode.data.push(notif);
    },
    addTokenRefreshTrigger(state, action) {
      const notif = action.payload?.data || action.payload;
      state.tokenRefreshTrigger.data.push(notif);
    },
    clearTokenRefreshTrigger(state) {
      state.tokenRefreshTrigger.data = [];
    },
    setWorkspacePresence(state, action) {
      const notif = action.payload?.data || action.payload;
      state.workspacePresence.data = {
        workspace_id: notif.workspace_id,
        agent_id: notif.agent_id,
        users: notif.users || [],
        timestamp: notif.timestamp || Date.now(),
      };
    },
    clearWorkspacePresence(state) {
      state.workspacePresence.data = null;
    },
    setMCPConnection(state, action) {
      const notif = action.payload?.data || action.payload;
      state.mcpConnection.data = {
        agent_id: notif.agent_id,
        status: notif.status,
      };
    },
    clearMCPConnection(state) {
      state.mcpConnection.data = null;
    },
    setWorkspaceTyping(state, action) {
      const notif = action.payload?.data || action.payload;
      const workspaceId = notif.workspace_id;
      const agentId = notif.agent_id;
      const users = notif.users || [];

      // Remove old typing indicators for this workspace
      state.workspaceTyping.data = state.workspaceTyping.data.filter(
        t => t.workspace_id !== workspaceId
      );

      // Add new typing indicators for each user
      const timestamp = Date.now();
      users.forEach(user => {
        state.workspaceTyping.data.push({
          workspace_id: workspaceId,
          agent_id: agentId,
          user_id: user.user_id,
          user_name: user.name,
          is_typing: true,
          timestamp: timestamp,
        });
      });
    },
    removeWorkspaceTyping(state, action) {
      const { userId, workspaceId } = action.payload;
      state.workspaceTyping.data = state.workspaceTyping.data.filter(
        t => !(t.user_id === userId && t.workspace_id === workspaceId)
      );
    },
    clearWorkspaceTyping(state) {
      state.workspaceTyping.data = [];
    },
    clearAgentResponsesNotificationsForSession: (state, action) => {
      const sessionId = action.payload;
      state.agentResponses.data = state.agentResponses.data.filter(notif => notif?.session_id !== sessionId);
    },
    clearAgentEventsNotificationsForSession: (state, action) => {
      const sessionId = action.payload;
      state.agentEvents.data = state.agentEvents.data.filter(notif => notif?.session_id !== sessionId);
    },
    setNotificationError(state, action) {
      state.agentResponses.error = action.payload;
      state.agentEvents.error = action.payload;
      state.agentResponses.loading = false;
      state.agentEvents.loading = false;
    },
    markAgentResponseRead(state, action) {
      const id = action.payload;
      const notif = state.agentResponses.data.find(n => n.id === id);
      if (notif) notif.read = true;
    },
    markAgentEventRead(state, action) {
      const id = action.payload;
      const notif = state.agentEvents.data.find(n => n.id === id);
      if (notif) notif.read = true;
    },
    clearAgentResponses(state) {
      state.agentResponses.data = [];
    },
    clearAgentEvents(state) {
      state.agentEvents.data = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllActualNotifications.pending, (state) => {
        state.allActualNotifications.loading = true;
        state.allActualNotifications.error = null;
      })
      .addCase(fetchAllActualNotifications.fulfilled, (state, action) => {
        state.allActualNotifications.loading = false;
        state.allActualNotifications.data = action.payload?.data?.data || [];
      })
      .addCase(fetchAllActualNotifications.rejected, (state, action) => {
        state.allActualNotifications.loading = false;
        state.allActualNotifications.error = action.payload?.data?.message || 'Failed to fetch notifications';
      });
  },
});

export const {
  fetchAgentNotifications,
  addAgentResponse,
  addAgentEvent,
  addAgentReasoning,
  setAgentReasoningLoading,
  setAgentReasoningError,
  clearAgentReasoning,
  clearAgentReasoningForSession,
  addDocumentEmbedding,
  setDocumentEmbeddingError,
  clearDocumentEmbedding,
  clearDocumentEmbeddingForWorkspace,
  setAllActualNotificationsLoading,
  setAllActualNotificationsError,
  addTriggerWorkspaceLiveMode,
  addTokenRefreshTrigger,
  clearTokenRefreshTrigger,
  setWorkspacePresence,
  setWorkspaceTyping,
  removeWorkspaceTyping,
  clearWorkspaceTyping,
  clearWorkspacePresence,
  setMCPConnection,
  clearMCPConnection,
  clearAgentResponsesNotificationsForSession,
  clearAgentEventsNotificationsForSession,
  setNotificationError,
  markAgentResponseRead,
  markAgentEventRead,
  clearAgentResponses,
  clearAgentEvents,
  clearLatestBroadcast,
  setLatestBroadcastLoading,
  setLatestBroadcastError,
  addBroadcast,
  removeBroadcast,
  clearBulkDeleteStatus,
} = notificationsSlice.actions;

export default notificationsSlice.reducer;