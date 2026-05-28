import { createAsyncThunk } from "@reduxjs/toolkit";

import { URL } from "../../../utils/constants";
import {
  getService,
  postService,
  putService,
  deleteService,
} from "../../../Services";

// Workspace-specific version of getConverstionsBySessionId
export const getWorkspaceConverstionsBySessionId = createAsyncThunk(
  "workspace/getWorkspaceConverstionsBySessionId",
  async (session_id, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/session/${session_id}?size=-1&cursor=string&order=asc`;
      console.log("Fetching workspace conversations from URL:", url);
      console.log("Session ID:", session_id);
      const response = await getService(url);
      console.log("Workspace conversations API response:", response);
      return response;
    } catch (error) {
      console.error("Error in getWorkspaceConverstionsBySessionId:", error);
      return rejectWithValue(
        error.response?.data || "Failed to get workspace conversations"
      );
    }
  }
);



export const createWorkspace = createAsyncThunk(
  "chat/CreateWorkSpace",
  async (createWorkSpaceDetails, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces`;
      const response = await postService(url, createWorkSpaceDetails);
      console.log("CreateWorkSpace", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to enhance prompt"
      );
    }
  }
);

export const UpdateWorkspace = createAsyncThunk(
  "chat/UpdateWorkspace",
  async ({ workspaceId, updateWorkSpaceDetails }, { rejectWithValue }) => {
    try {
      console.log("updateWorkSpaceDetails", updateWorkSpaceDetails)
      const url = `${URL}/workspaces/${workspaceId}`;
      const response = await putService(url, updateWorkSpaceDetails);
      console.log("UpdateWorkspace", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to enhance prompt"
      );
    }
  }
);


export const fetchDbUsers = createAsyncThunk(
  'workspace/fetchDbUsers',
  async (_, { rejectWithValue }) => {
    try {
      const url = `${URL}/users?page=1&size=-1`;
      const response = await getService(url);
      console.log(response?.data)
      return response?.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);


export const fetchUsersOfTeams = createAsyncThunk(
  'workspace/fetchUsersOfTeams',
  async (teamID, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/team-users?team_id=${teamID}`;
      const response = await getService(url);
      console.log(response?.data)
      return response?.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);




export const fetchListOfWorkspaces = createAsyncThunk(
  'workspace/fetchListOfWorkspaces',
  async ({ teamId, userId, agentId }, { rejectWithValue }) => {
    try {
      const agentParam = agentId ? `&agent_id=${agentId}` : '';
      const url = `${URL}/workspaces/user-team-workspaces?team_id=${teamId}&user_id=${userId}${agentParam}`;
      const response = await getService(url);
      console.log("api data", response?.data)
      return response?.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchWorkspaceDetails = createAsyncThunk(
  'workspace/fetchWorkspaceDetails',
  async (workspaceId, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/get_workspace/${workspaceId}`;
      const response = await getService(url);
      console.log("api data", response?.data)
      return response?.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchActivityThread = createAsyncThunk(
  'workspace/fetchActivityThread',
  async ({ workspaceId, agentId: _agentId, size = 10, order = 'desc', cursor = null, append = false }, { rejectWithValue }) => {
    try {
      let url = `${URL}/workspaces/${workspaceId}/activities?size=${-1}&order=${order}`;
      if (cursor) {
        url += `&cursor=${encodeURIComponent(cursor)}`;
      }
      const response = await getService(url);
      console.log("api data", response?.data)
      return { ...response, append };
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchListOfSessionByWorkspace = createAsyncThunk(
  "workspace/fetchListOfSessionByWorkspace",
  async (
    {
      page = 1,
      size = -1,
      cursor = "string",
      order = "desc",
      useCursor = false,
      teamId,
      workspaceId
    },
    { rejectWithValue }
  ) => {
    try {
      const url = `${URL}/sessions?page=${page}&size=${size}&cursor=${cursor}&order=${order}&use_cursor=${useCursor}&team_id=${teamId}&workspace_id=${workspaceId}`;
      const response = await getService(url);
      console.log("ListAllSession response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);


export const uploadLocalKnowledgeBase = createAsyncThunk(
  "chat/uploadLocalKnowledgeBase",
  async ({ workspaceId, agentId: _agentId, document }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/${workspaceId}/agents/documents/embed`;
      const response = await postService(url, document);
      console.log("CreateWorkSpace", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to enhance prompt"
      );
    }
  }
);

// Fetch workspace live mode conversation by workspace ID and agent ID
export const fetchWorkspaceLiveModeConversation = createAsyncThunk(
  "workspace/fetchWorkspaceLiveModeConversation",
  async ({ workspaceId, agentId: _agentId, size = 50, order = "asc", cursor = null, append = false, userId = null, userIds = [], fromDate = null, toDate = null }, { rejectWithValue }) => {
    try {
      // Prepare user_ids array from either single userId or userIds array
      let finalUserIds = [];
      if (userId) {
        finalUserIds = [userId];
      } else if (userIds && userIds.length > 0) {
        finalUserIds = userIds;
      }

      // If userIds are provided, we still use the size param for pagination if desired, 
      // or the caller can pass size=-1 if they want everything. 
      // We no longer force size=-1 just because filters are present.
      const actualSize = size;

      let url = `${URL}/sessions/${workspaceId}/agents/conversation/filter-users?size=${actualSize}&order=${order}`;

      if (cursor) {
        // Use cursor for pagination regardless of whether filters are applied
        url += `&cursor=${encodeURIComponent(cursor)}`;
      }

      if (fromDate) {
        url += `&from_date=${encodeURIComponent(fromDate)}`;
      }

      if (toDate) {
        url += `&to_date=${encodeURIComponent(toDate)}`;
      }

      const body = {
        user_ids: finalUserIds
      };

      console.log("Fetching workspace live mode conversation from URL:", url);
      console.log("With body:", body);

      const response = await postService(url, body);
      console.log("Workspace live mode conversation API response:", response);
      // Pass the append flag along with the response
      return { ...response, append };
    } catch (error) {
      console.error("Error in fetchWorkspaceLiveModeConversation:", error);
      return rejectWithValue(
        error.response?.data || "Failed to fetch workspace live mode conversation"
      );
    }
  }
);

// Fetch workspace documents/attachments
export const fetchWorkspaceDocuments = createAsyncThunk(
  "workspace/fetchWorkspaceDocuments",
  async ({ workspaceId, includeDeleted = true }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/workspaces/${workspaceId}/attachments?include_deleted=${includeDeleted}`;
      console.log("Fetching workspace documents from URL:", url);
      const response = await getService(url);
      console.log("Workspace documents API response:", response);
      return response;
    } catch (error) {
      console.error("Error in fetchWorkspaceDocuments:", error);
      return rejectWithValue(
        error.response?.data || "Failed to fetch workspace documents"
      );
    }
  }
);

// Delete workspace documents (attachmentIds should always be an array)
export const deleteWorkspaceDocuments = createAsyncThunk(
  "workspace/deleteWorkspaceDocuments",
  async ({ workspaceId, attachmentIds }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/workspaces/${workspaceId}/documents`;
      console.log("Deleting workspace documents from URL:", url);
      console.log("Attachment IDs to delete:", attachmentIds);

      const response = await deleteService(url, { attachment_ids: attachmentIds });
      console.log("Delete workspace documents API response:", response);

      // Return the deleted IDs along with the response for reducer to update state
      return { ...response, deletedIds: attachmentIds };
    } catch (error) {
      console.error("Error in deleteWorkspaceDocuments:", error);
      return rejectWithValue(
        error.response?.data || "Failed to delete workspace documents"
      );
    }
  }
);

// Send notification to workspace users
export const sendWorkspaceNotification = createAsyncThunk(
  "workspace/sendWorkspaceNotification",
  async ({ workspaceId, message }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/workspaces/${workspaceId}/notify`;
      console.log("Sending notification to workspace:", workspaceId);
      console.log("Notification message:", message);

      const response = await postService(url, { message });
      console.log("Send notification API response:", response);

      return response;
    } catch (error) {
      console.error("Error in sendWorkspaceNotification:", error);
      return rejectWithValue(
        error.response?.data || "Failed to send notification"
      );
    }
  }
);

// Embed document by attachment IDs
export const embedDocumentByAttachments = createAsyncThunk(
  "workspace/embedDocumentByAttachments",
  async ({ workspaceId, attachmentIds }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/${workspaceId}/agents/documents/embed-by-attachments`;
      console.log("Embedding document by attachments from URL:", url);
      console.log("Attachment IDs to embed:", attachmentIds);
      const response = await postService(url, { attachment_ids: attachmentIds });
      console.log("Embed document by attachments API response:", response);
      return response;
    } catch (error) {
      console.error("Error in embedDocumentByAttachments:", error);
      return rejectWithValue(
        error.response?.data || "Failed to embed document by attachments"
      );
    }
  }
);

// Fetch plan end date by org ID
export const fetchPlanEndDate = createAsyncThunk(
  "workspace/fetchPlanEndDate",
  async (org_id, { rejectWithValue }) => {
    try {
      const url = `${URL}/plan-end-date?org_id=${org_id}`;
      const response = await getService(url);
      console.log("Plan end date API response:", response);
      return response;
    } catch (error) {
      console.error("Error in fetchPlanEndDate:", error);
      return rejectWithValue(
        error.response?.data || "Failed to fetch plan end date"
      );
    }
  }
);

// Embed document by attachment IDs (Response only)
export const embedDocumentByAttachmentsResponse = createAsyncThunk(
  "workspace/embedDocumentByAttachmentsResponse",
  async ({ workspaceId, attachmentIds }, { rejectWithValue }) => {
    try {
      const url = `${URL}/workspaces/${workspaceId}/documents/embed-by-attachments-response`;
      console.log("Embedding document by attachments (response) from URL:", url);
      console.log("Attachment IDs to embed:", attachmentIds);
      const response = await postService(url, { attachment_ids: attachmentIds });
      console.log("Embed document by attachments response API response:", response);
      return response;
    } catch (error) {
      console.error("Error in embedDocumentByAttachmentsResponse:", error);
      return rejectWithValue(
        error.response?.data || "Failed to embed document by attachments (response)"
      );
    }
  }
);