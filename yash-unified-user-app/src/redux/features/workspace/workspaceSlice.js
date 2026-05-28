import { createSlice } from '@reduxjs/toolkit';
import { createWorkspace, fetchActivityThread, fetchWorkspaceLiveModeConversation, fetchDbUsers, fetchListOfSessionByWorkspace, fetchListOfWorkspaces, fetchUsersOfTeams, fetchWorkspaceDetails, fetchWorkspaceDocuments, deleteWorkspaceDocuments, getWorkspaceConverstionsBySessionId, UpdateWorkspace, uploadLocalKnowledgeBase, sendWorkspaceNotification, embedDocumentByAttachments, fetchPlanEndDate } from './workspaceActions';


const initialState = {
    dbUsersList: {
        data: null,
        loading: false,
        error: null,
    },

    powerUsers: {
        data: null,
        loading: false,
        error: null,
    },

    allUserOfTeams: {
        data: null,
        loading: false,
        error: null,
    },

    allListOfWorkspace: {
        data: [],
        loading: false,
        error: null,
    },

    createWorkspace: {
        data: null,
        loading: false,
        error: null,
    },

    updateWorkspace: {
        data: null,
        loading: false,
        error: null,
    },

    allListOfSessionByWorkspace: {
        data: [],
        loading: false,
        error: null,
    },

    workspaceDetails: {
        data: null,
        loading: false,
        error: null,
    },

    activityThread: {
        data: null,
        loading: false,
        error: null,
    },

    workspaceConversations: {
        data: [],
        loading: false,
        error: null,
    },

    workspaceLiveModeConversation: {
        data: [],
        loading: false,
        error: null,
        cursor: null,
        hasMore: false,
    },

    uploadLocalKnowledgeBase: {
        data: null,
        loading: false,
        error: null,
    },

    workspaceDocuments: {
        data: {},
        loading: false,
        error: null,
    },

    sendWorkspaceNotification: {
        data: null,
        loading: false,
        error: null,
    },

    embedDocumentByAttachments: {
        data: null,
        loading: false,
        error: null,
        embedded: false,
    },

    planEndDate: {
        data: null,
        loading: false,
        error: null,
    },

    // Non-async state properties
    currentActiveWorkspace: null,
    currentActiveWorkspaceSession: null,
    currentActiveWorkspaceAgent: null,
    workspaceNewConversations: true,
    newWorkspaceConversation: false,
    loadingBySession: {}, // Map of sessionId -> boolean
    pendingWorkspaceTab: null,
};

export const workspaceSlice = createSlice({
    name: 'workspace',
    initialState,
    reducers: {

        // current active workspace
        setCurrentActiveWorkspace: (state, action) => {
            state.currentActiveWorkspace = action.payload
        },

        // current active workspace session
        setCurrentActiveWorkspaceSession: (state, action) => {
            state.currentActiveWorkspaceSession = action.payload
        },

        // current active workspace agent
        setCurrentActiveWorkspaceAgent: (state, action) => {
            state.currentActiveWorkspaceAgent = action.payload
        },

        // workspace new conversations
        setWorkspaceNewConversations: (state, action) => {
            state.workspaceNewConversations = action.payload
        },

        // new workspace conversation (singular, mirroring chat slice pattern)
        setNewWorkspaceConversation: (state, action) => {
            state.newWorkspaceConversation = action.payload
            if (action.payload) {
                state.currentActiveWorkspaceSession = null;
            }
        },

        setPendingWorkspaceTab: (state, action) => {
            state.pendingWorkspaceTab = action.payload
        },

        // set workspace conversations
        setWorkspaceConversations: (state, action) => {
            state.workspaceConversations.data = action.payload || []
        },

        // add workspace message
        addWorkspaceMessage: (state, action) => {
            state.workspaceConversations.data.push(action.payload)
        },

        // append live mode messages from WebSocket
        appendLiveModeMessages: (state, action) => {
            const newMessages = action.payload;
            if (Array.isArray(newMessages)) {
                newMessages.forEach(msg => {
                    // Check if message already exists by message_id
                    const exists = state.workspaceLiveModeConversation.data.some(
                        existing => existing.message_id === msg.message_id
                    );
                    if (!exists) {
                        state.workspaceLiveModeConversation.data.push(msg);
                    }
                });
            } else if (newMessages?.message_id) {
                // Single message
                const exists = state.workspaceLiveModeConversation.data.some(
                    existing => existing.message_id === newMessages.message_id
                );
                if (!exists) {
                    state.workspaceLiveModeConversation.data.push(newMessages);
                }
            }
        },
        setLoadingForWorkspaceSession: (state, action) => {
            const { sessionId, loading } = action.payload;
            state.loadingBySession[sessionId] = loading;
        },
        updateWorkspaceSessionPendingState: (state, action) => {
            const { sessionId, has_pending_request } = action.payload;
            if (state.currentActiveWorkspaceSession?.session_id === sessionId) {
                state.currentActiveWorkspaceSession.has_pending_request = has_pending_request;
                if (!has_pending_request) {
                    state.currentActiveWorkspaceSession.pending_request = null;
                }
            }
        },
    },
    extraReducers: (builder) => {

        // Fetch all yash Users
        builder
            .addCase(fetchDbUsers.pending, (state) => {
                state.powerUsers.loading = true;
                state.powerUsers.error = null;
            })
            .addCase(fetchDbUsers.fulfilled, (state, action) => {
                state.powerUsers.loading = false;
                state.powerUsers.data = action.payload?.data?.items;
                console.log("users---", state.powerUsers.data)
            })
            .addCase(fetchDbUsers.rejected, (state, action) => {
                state.powerUsers.loading = false;
                state.powerUsers.error = action.payload?.message || 'Failed to fetch users';
                state.powerUsers.data = null;
            })

            //all users belongs in teams
            .addCase(fetchUsersOfTeams.pending, (state) => {
                state.allUserOfTeams.loading = true;
                state.allUserOfTeams.error = null;
            })
            .addCase(fetchUsersOfTeams.fulfilled, (state, action) => {
                state.allUserOfTeams.loading = false;
                state.allUserOfTeams.data = action.payload?.data;
                console.log("users---", state.allUserOfTeams.data)
            })
            .addCase(fetchUsersOfTeams.rejected, (state, action) => {
                state.allUserOfTeams.loading = false;
                state.allUserOfTeams.error = action.payload?.message || 'Failed to fetch users';
                state.allUserOfTeams.data = null;
            })


            //all workspaces of teams & userId
            .addCase(fetchListOfWorkspaces.pending, (state) => {
                state.allListOfWorkspace.loading = true;
                state.allListOfWorkspace.error = null;
            })
            .addCase(fetchListOfWorkspaces.fulfilled, (state, action) => {
                state.allListOfWorkspace.loading = false;
                state.allListOfWorkspace.data = action.payload?.data;

            })
            .addCase(fetchListOfWorkspaces.rejected, (state, action) => {
                state.allListOfWorkspace.loading = false;
                state.allListOfWorkspace.error = action.payload?.message || 'Failed to fetch workspaces';
            })

            // create workspace
            .addCase(createWorkspace.pending, (state) => {
                state.createWorkspace.loading = true;
                state.createWorkspace.error = null;
            })
            .addCase(createWorkspace.fulfilled, (state, action) => {
                state.createWorkspace.loading = false;
                state.createWorkspace.data = action.payload?.data;
            })
            .addCase(createWorkspace.rejected, (state, action) => {
                state.createWorkspace.loading = false;
                state.createWorkspace.error = action.payload?.message || 'Failed to create workspace';
            })

            //update workspace
            .addCase(UpdateWorkspace.pending, (state) => {
                state.updateWorkspace.loading = true;
                state.updateWorkspace.error = null;
            })
            .addCase(UpdateWorkspace.fulfilled, (state, action) => {
                state.updateWorkspace.loading = false;
                state.updateWorkspace.data = action.payload?.data;
            })
            .addCase(UpdateWorkspace.rejected, (state, action) => {
                state.updateWorkspace.loading = false;
                state.updateWorkspace.error = action.payload?.message || 'Failed to update workspace';
            })


            .addCase(fetchListOfSessionByWorkspace.pending, (state) => {
                state.allListOfSessionByWorkspace.loading = true;
                state.allListOfSessionByWorkspace.error = null;
            })
            .addCase(fetchListOfSessionByWorkspace.fulfilled, (state, action) => {
                state.allListOfSessionByWorkspace.loading = false;
                state.allListOfSessionByWorkspace.data = action.payload?.data?.items;

            })
            .addCase(fetchListOfSessionByWorkspace.rejected, (state, action) => {
                state.allListOfSessionByWorkspace.loading = false;
                state.allListOfSessionByWorkspace.error = action.payload?.message || 'Failed to fetch workspaces';
            })


            .addCase(fetchWorkspaceDetails.pending, (state) => {
                state.workspaceDetails.loading = true;
                state.workspaceDetails.error = null;
            })
            .addCase(fetchWorkspaceDetails.fulfilled, (state, action) => {
                state.workspaceDetails.loading = false;
                state.workspaceDetails.data = action.payload?.data;

            })
            .addCase(fetchWorkspaceDetails.rejected, (state, action) => {
                state.workspaceDetails.loading = false;
                state.workspaceDetails.error = action.payload?.message || 'Failed to fetch workspaces';
            })



            //activity thread by workspace
            .addCase(fetchActivityThread.pending, (state) => {
                state.activityThread.loading = true;
                state.activityThread.error = null;
            })
            .addCase(fetchActivityThread.fulfilled, (state, action) => {
                state.activityThread.loading = false;
                // Handle potential nested data structure (common in some API wrappers)
                const payloadData = action.payload?.data || {};
                const responseData = payloadData.data || payloadData;
                const newActivities = responseData.activities || [];

                // Extract cursor info
                const nextCursor = responseData.cursor || responseData.meta?.next_cursor;
                state.activityThread.cursor = nextCursor;
                state.activityThread.hasMore = !!nextCursor || responseData.has_more;

                if (action.payload.append && state.activityThread.data?.activities) {
                    const existingIds = new Set(state.activityThread.data.activities.map(a => a.id));
                    const uniqueNewActivities = newActivities.filter(a => !existingIds.has(a.id));

                    state.activityThread.data = {
                        ...state.activityThread.data, // Keep existing metadata
                        ...responseData, // Update with new metadata
                        activities: [...state.activityThread.data.activities, ...uniqueNewActivities] // Merge activities
                    };
                } else {
                    state.activityThread.data = responseData;
                }
            })
            .addCase(fetchActivityThread.rejected, (state, action) => {
                state.activityThread.loading = false;
                state.activityThread.error = action.payload?.message || 'Failed to fetch workspaces activity thread';
            })

            // Workspace conversations by session ID
            .addCase(getWorkspaceConverstionsBySessionId.pending, (state) => {
                state.workspaceConversations.loading = true;
                state.workspaceConversations.error = null;
            })
            .addCase(getWorkspaceConverstionsBySessionId.fulfilled, (state, action) => {
                state.workspaceConversations.loading = false;
                console.log("Full workspace action.payload:", action.payload?.data?.data?.conversation);
                state.workspaceConversations.data = action.payload?.data?.data?.conversation || [];
            })
            .addCase(getWorkspaceConverstionsBySessionId.rejected, (state, action) => {
                state.workspaceConversations.loading = false;
                state.workspaceConversations.error = action.payload?.error || 'Failed to fetch workspace conversations';
            })

            // Workspace live mode conversation by session ID and agent ID
            .addCase(fetchWorkspaceLiveModeConversation.pending, (state) => {
                state.workspaceLiveModeConversation.loading = true;
                state.workspaceLiveModeConversation.error = null;
            })
            .addCase(fetchWorkspaceLiveModeConversation.fulfilled, (state, action) => {
                state.workspaceLiveModeConversation.loading = false;

                // Extract data and meta from response
                // The API structure seems to be response.data.conversation and response.data.meta 
                // OR response.data.data.conversation depending on the getService wrapper
                const responseData = action.payload?.data || {};
                const conversation = responseData.conversation || responseData.data?.conversation || [];
                const meta = responseData.meta || responseData.data?.meta || {};

                console.log("Workspace live mode conversation response:", responseData);

                // Check the order from the request arguments
                // We can access the original arguments via action.meta.arg
                const requestOrder = action.meta.arg?.order || 'asc';

                // Ensure messages are stored chronologically (Oldest -> Newest)
                let newMessages = [...conversation];
                if (newMessages.length > 1) {
                    const firstTimestamp = new Date(newMessages[0].timestamp).getTime();
                    const lastTimestamp = new Date(newMessages.at(-1).timestamp).getTime();
                    // If Newest -> Oldest (Descending), reverse to be Oldest -> Newest (Ascending)
                    if (firstTimestamp > lastTimestamp) {
                        newMessages.reverse();
                    }
                } else if (conversation.length > 1 && requestOrder === 'desc') {
                    // Fallback: If timestamps are missing/invalid, assume API obeyed 'desc'
                    newMessages.reverse();
                }

                if (action.payload.append) {
                    // Identify duplicate IDs
                    const existingIds = new Set(state.workspaceLiveModeConversation.data.map(msg => msg.message_id));
                    const uniqueNewMessages = newMessages.filter(msg => !existingIds.has(msg.message_id));

                    if (requestOrder === 'desc') {
                        // "Load Previous" - Prepend older messages to the start
                        state.workspaceLiveModeConversation.data = [...uniqueNewMessages, ...state.workspaceLiveModeConversation.data];
                    } else {
                        // "Load More" (forward) - Append newer messages to the end
                        state.workspaceLiveModeConversation.data = [...state.workspaceLiveModeConversation.data, ...uniqueNewMessages];
                    }
                } else {
                    // Replace all messages
                    state.workspaceLiveModeConversation.data = newMessages;
                }

                // Update cursor and pagination state
                const nextCursor = meta.next_cursor;
                state.workspaceLiveModeConversation.cursor = nextCursor;
                state.workspaceLiveModeConversation.hasMore = !!nextCursor;
            })
            .addCase(fetchWorkspaceLiveModeConversation.rejected, (state, action) => {
                state.workspaceLiveModeConversation.loading = false;
                state.workspaceLiveModeConversation.error = action.payload?.error || 'Failed to fetch workspace live mode conversation';
            })

            // Upload local knowledge base
            .addCase(uploadLocalKnowledgeBase.pending, (state) => {
                state.uploadLocalKnowledgeBase.loading = true;
                state.uploadLocalKnowledgeBase.error = null;
            })
            .addCase(uploadLocalKnowledgeBase.fulfilled, (state, action) => {
                state.uploadLocalKnowledgeBase.loading = false;
                state.uploadLocalKnowledgeBase.data = action.payload?.data;
            })
            .addCase(uploadLocalKnowledgeBase.rejected, (state, action) => {
                state.uploadLocalKnowledgeBase.loading = false;
                state.uploadLocalKnowledgeBase.error = action.payload?.message || 'Failed to upload knowledge base';
            })

            // Fetch workspace documents/attachments
            .addCase(fetchWorkspaceDocuments.pending, (state) => {
                state.workspaceDocuments.loading = true;
                state.workspaceDocuments.error = null;
            })
            .addCase(fetchWorkspaceDocuments.fulfilled, (state, action) => {
                state.workspaceDocuments.loading = false;
                state.workspaceDocuments.data = action.payload?.data?.data || action.payload?.data || {};
            })
            .addCase(fetchWorkspaceDocuments.rejected, (state, action) => {
                state.workspaceDocuments.loading = false;
                state.workspaceDocuments.error = action.payload?.message || 'Failed to fetch workspace documents';
            })

            // Delete workspace documents
            .addCase(deleteWorkspaceDocuments.pending, (state) => {
                state.workspaceDocuments.loading = true;
                state.workspaceDocuments.error = null;
            })
            .addCase(deleteWorkspaceDocuments.fulfilled, (state, _action) => {
                state.workspaceDocuments.loading = false;
                // Note: After deletion, you may want to refetch documents
            })
            .addCase(deleteWorkspaceDocuments.rejected, (state, action) => {
                state.workspaceDocuments.loading = false;
                state.workspaceDocuments.error = action.payload?.message || 'Failed to delete workspace documents';
            })

            // Send workspace notification
            .addCase(sendWorkspaceNotification.pending, (state) => {
                state.sendWorkspaceNotification.loading = true;
                state.sendWorkspaceNotification.error = null;
            })
            .addCase(sendWorkspaceNotification.fulfilled, (state, action) => {
                state.sendWorkspaceNotification.loading = false;
                state.sendWorkspaceNotification.data = action.payload?.data;
            })
            .addCase(sendWorkspaceNotification.rejected, (state, action) => {
                state.sendWorkspaceNotification.loading = false;
                state.sendWorkspaceNotification.error = action.payload?.message || 'Failed to send notification';
            })


            // Embed document by attachments
            .addCase(embedDocumentByAttachments.pending, (state) => {
                state.embedDocumentByAttachments.loading = true;
                state.embedDocumentByAttachments.error = null;
                state.embedDocumentByAttachments.embedded = false;
            })
            .addCase(embedDocumentByAttachments.fulfilled, (state, action) => {
                state.embedDocumentByAttachments.loading = false;
                state.embedDocumentByAttachments.data = action.payload;
                state.embedDocumentByAttachments.embedded = true;
            })
            .addCase(embedDocumentByAttachments.rejected, (state, action) => {
                state.embedDocumentByAttachments.loading = false;
                state.embedDocumentByAttachments.error = action.payload?.message || 'Failed to embed document';
                state.embedDocumentByAttachments.embedded = false;
            })

            // Plan end date
            .addCase(fetchPlanEndDate.pending, (state) => {
                state.planEndDate.loading = true;
                state.planEndDate.error = null;
            })
            .addCase(fetchPlanEndDate.fulfilled, (state, action) => {
                state.planEndDate.loading = false;
                state.planEndDate.data = action.payload?.data?.data?.end_date || null;
            })
            .addCase(fetchPlanEndDate.rejected, (state, action) => {
                state.planEndDate.loading = false;
                state.planEndDate.error = action.payload || 'Failed to fetch plan end date';
            })
            ;
    },
});


export const { setCurrentActiveWorkspace, setCurrentActiveWorkspaceSession, setCurrentActiveWorkspaceAgent, setWorkspaceNewConversations, setNewWorkspaceConversation, addWorkspaceMessage, setWorkspaceConversations, appendLiveModeMessages, setLoadingForWorkspaceSession, updateWorkspaceSessionPendingState, setPendingWorkspaceTab } = workspaceSlice.actions;


export default workspaceSlice.reducer;
