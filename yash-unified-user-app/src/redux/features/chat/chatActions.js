import { createAsyncThunk } from "@reduxjs/toolkit";

import { URL } from "../../../utils/constants";
import {
  getService,
  postService,
  putService,
  deleteService,
} from "../../../Services";

// Async thunk for creating a new session
export const getConverstionsBySessionId = createAsyncThunk(
  "local/getConverstionsBySessionId",
  async (session_id, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/session/${session_id}?size=-1&cursor=string&order=asc`;
      const response = await getService(url);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create session"
      );
    }
  }
);

export const getAgentCards = createAsyncThunk(
  "chat/getAgentCards",
  async ({ userId, teamId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/messagesuser_agents`;
      const response = await getService(url, {
        user_id: userId,
        team_id: teamId,
      });
      console.log(" getAgentCards response:", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create session"
      );
    }
  }
);

export const promptEnhancer = createAsyncThunk(
  "chat/promptEnhancer",
  async ({ prompt, teamId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/messages/execute-task`;
      const response = await postService(url, {
        task: "prompt_enhancer",
        prompt,
        team_id: teamId,
      });
      console.log("promptEnhancer response:", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to enhance prompt"
      );
    }
  }
);

export const sessionTitleMaker = createAsyncThunk(
  "chat/sessionTitleMaker",
  async ({ message, teamId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/messages/execute-task`;
      const response = await postService(url, {
        task: "conversation_title",
        conversations: message,
        team_id: teamId,
      });
      console.log("promptEnhancer response:", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to enhance prompt"
      );
    }
  }
);

export const startNewSession = createAsyncThunk(
  "chat/startNewSession",
  async ({ userId, query }, { rejectWithValue }) => {
    try {
      const url = `${URL}/user/session/chat/${userId}`;
      const formData = new FormData();
      formData.append("query", query);

      const response = await postService(url, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      console.log("startNewSession response:", response);
      return { ...response };
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to start new session"
      );
    }
  }
);

export const ListAllSession = createAsyncThunk(
  "local/ListAllSession",
  async (
    {
      page = 1,
      size = 10,
      cursor = null,
      order = "desc",
      useCursor = true,
      teamId,
      append = false,
    },
    { rejectWithValue }
  ) => {
    try {
      let url = `${URL}/sessions?size=${size}&order=${order}&team_id=${teamId}`;
      if (useCursor) {
        url += `&use_cursor=true`;
      } else {
        url += `&page=${page}`;
      }

      if (cursor) {
        url += `&cursor=${encodeURIComponent(cursor)}`;
      }

      const response = await getService(url);
      console.log("ListAllSession response:", response);
      return { ...response.data, append };
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const getListSupportSubject = createAsyncThunk(
  "local/getListSuppoertSubject",
  async (issueOrFeedback, { rejectWithValue }) => {
    try {
      const url = `${URL}/support-ticket/subjects?page=1&size=-1&type=${issueOrFeedback}`;
      const response = await getService(url);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);
export const getListPlatformSubject = createAsyncThunk(
  "local/getListPlatformSubject",
  async (platform, { rejectWithValue }) => {
    try {
      console.log("called", platform)
      const url = `${URL}/support-ticket/subjects?page=1&size=-1&type=${platform}`;
      const response = await getService(url);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const createSupportTicket = createAsyncThunk(
  "supportTickets/createSupportTicket",
  async (ticketData, { rejectWithValue }) => {
    try {
      const url = `${URL}/support-ticket/tickets`;
      const response = await postService(url, ticketData);
      console.log("createSupportTicket response:", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create support ticket"
      );
    }
  }
);

export const getUserTeams = createAsyncThunk(
  "teams/getUserTeams",
  async (_, { rejectWithValue }) => {
    try {
      const userId = localStorage.getItem("user_id");
      const url = `${URL}/teams/user-teams?user_id=${userId}`;
      const response = await getService(url);
      console.log("getUserTeams response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const getTokenUsageByTeam = createAsyncThunk(
  "teams/getTokenUsageByTeam",
  async (userId, { rejectWithValue }) => {
    try {
      const url = `${URL}/teams/token-summary?team_id=${userId}`;
      const response = await getService(url);
      console.log("getTokenUsageByTeam response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const getUserProfile = createAsyncThunk(
  "teams/getUserProfile",
  async (userId, { rejectWithValue }) => {
    try {
      const url = `${URL}/users/profile-info`;
      const response = await getService(url);
      console.log("getTokenUsageByTeam response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const deleteBySessionId = createAsyncThunk(
  "local/deleteBySessionId",
  async (sessionId, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/${sessionId}`;
      const response = await deleteService(url);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create session"
      );
    }
  }
);

export const renameBySessionId = createAsyncThunk(
  "local/renameBySessionId",
  async ({ sessionId, sessionTitle }, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/${sessionId}/title`;
      const response = await putService(url, { session_title: sessionTitle });
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create session"
      );
    }
  }
);


export const userGuide = createAsyncThunk(
  "chat/userGuide",
  async ({ userId, teamId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/users/agent_user_guide?user_id=${userId}&team_id=${teamId}`;
      const response = await getService(url);

      // Fix path to "objects"
      const files = response?.data || [];
      return files;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to fetch files"
      );
    }
  }
);

export const stopSpeech = () => (dispatch) => {
  // stop speech globally
  if ("speechSynthesis" in globalThis) {
    globalThis.speechSynthesis.cancel();
  }
  dispatch({ type: "chat/stopSpeech" });
};


export const fetchTerms = createAsyncThunk(
  "terms/fetchTerms",
  async (userId, { rejectWithValue }) => {
    try {
      const url = `${URL}/users/terms`;
      const idToUse = userId || localStorage.getItem("user_id");
      const response = await postService(url, { action: "get", user_id: idToUse });

      if (response?.data) {
        return response.data;
      }
      return rejectWithValue("No response from server");
    } catch (error) {
      const errMsg = error.response?.data?.detail || error.message || "Failed to fetch terms";
      return rejectWithValue(errMsg);
    }
  }
);

export const acceptTerms = createAsyncThunk(
  "terms/acceptTerms",
  async ({ userId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/users/terms`;
      const idToUse = userId || localStorage.getItem("user_id");
      const response = await postService(url, { action: "accept", user_id: idToUse });

      if (response?.data) {
        return response.data;
      }
      return rejectWithValue("No response from server");
    } catch (error) {
      const errMsg = error.response?.data?.detail || error.message || "Failed to accept terms";
      return rejectWithValue(errMsg);
    }
  }
);

export const s3UploadedAttachments = createAsyncThunk(
  "chat/s3UploadedAttachments",
  async ({ userId, agentId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/${userId}/agent/${agentId}`;
      const response = await getService(url);
      return response?.data || [];
    } catch (error) {
      return rejectWithValue(
        error.response?.message || "attachments fetch failed"
      );
    }
  }
);



// All agents with their documents (agentId = null → all; agentId provided → filtered)
export const getAllAttachmentsByAgent = createAsyncThunk(
  "chat/getAllAttachmentsByAgent",
  async ({ agentPage = 1, agentSize = 10, page = 1, size = 10, filterType = 'all' }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/by-agent?agent_page=${agentPage}&agent_size=${agentSize}&page=${page}&size=${size}&type=${filterType}`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch attachments by agent");
    }
  }
);

export const getAttachmentsByAgent = createAsyncThunk(
  "chat/getAttachmentsByAgent",
  async ({ agentId, page = 1, size = 10, archived = false, filterType = 'all' }, { rejectWithValue }) => {
    try {
      let url = `${URL}/attachments/by-agent?agent_id=${agentId}&page=${page}&size=${size}&type=${filterType}`;
      if (archived) url += `&archived=true`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch agent attachments");
    }
  }
);

export const getUserUploadedAttachments = createAsyncThunk(
  "chat/getUserUploadedAttachments",
  async ({ userId }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/${userId}`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch user attachments");
    }
  }
);

export const getUserArchivedAttachments = createAsyncThunk(
  "chat/getUserArchivedAttachments",
  async ({ agentPage = 1, agentSize = 10, page = 1, size = 10, filterType = 'all' }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/by-agent?agent_page=${agentPage}&agent_size=${agentSize}&page=${page}&size=${size}&archived=true&type=${filterType}`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch archived attachments");
    }
  }
);

export const restoreS3Attachments = createAsyncThunk(
  "chat/restoreS3Attachments",
  async ({ attachmentIds }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/restore-s3`;
      const response = await postService(url, { attachment_ids: attachmentIds });
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to restore attachments");
    }
  }
);

export const restoreEmbeddingAttachments = createAsyncThunk(
  "chat/restoreEmbeddingAttachments",
  async ({ attachmentIds }, { rejectWithValue }) => {
    try {
      const url = `${URL}/attachments/restore-embeddings`;
      const response = await postService(url, { attachment_ids: attachmentIds });
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to restore embedding attachments");
    }
  }
);

export const getSessionAttachments = createAsyncThunk(
  "chat/getSessionAttachments",
  async ({ sessionId, page = 1, pageSize = 5, filterType = 'all' }, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/${sessionId}/attachments?page=${page}&size=${pageSize}&type=${filterType}`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch session attachments");
    }
  }
);

export const getSessionArchivedAttachments = createAsyncThunk(
  "chat/getSessionArchivedAttachments",
  async ({ sessionId, page = 1, pageSize = 5, filterType = 'all' }, { rejectWithValue }) => {
    try {
      const url = `${URL}/sessions/${sessionId}/attachments/archived?page=${page}&size=${pageSize}&type=${filterType}`;
      const response = await getService(url);
      return response?.data || {};
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch archived attachments");
    }
  }
);

export const invokeServerBackend = createAsyncThunk(
  "agent/invokeServerBackend",
  async ({ agentBackendHostname, agentHostname, agentType }, { rejectWithValue }) => {
    try {
      const url = `${URL}/agents/invoke-health-check`;
      const response = await postService(url, {
        agentBackendHostname,
        agentHostname,
        agentType
      });

      if (response?.data) {
        return response.data;
      }
      return rejectWithValue("No response from server");
    } catch (error) {
      const errMsg = error.response?.data?.detail || error.message || "Failed to invoke server backend";
      return rejectWithValue(errMsg);
    }
  }
);


export const getUsageReport = createAsyncThunk(
  "teams/getUsageReport",
  async ({ teamId, startDate, endDate, type }, { rejectWithValue }) => {
    try {
      const url = `${URL}/teams/${teamId}/usage?from_date=${startDate}&to_date=${endDate}&type=${type}`;
      const response = await getService(url);
      console.log("getUsageReport response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);


export const createFavorite = createAsyncThunk(
  "favorites/createFavorite",
  async (favoriteData, { rejectWithValue }) => {
    try {
      const url = `${URL}/favorite`;
      const response = await postService(url, favoriteData);
      console.log("createFavorite response:", response);
      return response;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || "Failed to create favorite"
      );
    }
  }
);

export const masterFilterAgents = createAsyncThunk(
  "chat/masterFilterAgents",
  async (_, { rejectWithValue }) => {
    try {
      const url = `${URL}/master-data/industries`;
      const response = await getService(url);
      console.log("masterFilterAgents response:", response);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || "Failed to fetch industries");
    }
  }
);