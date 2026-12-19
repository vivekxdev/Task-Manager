import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/api';

const getError = (error) => {
  const data = error?.response?.data;
  const message = data?.message || data?.errors?.[0]?.message;
  if (typeof message === 'string') return { message, status: error?.response?.status };
  if (!error?.response) return { message: 'Unable to reach the server. Please try again.' };
  return { message: `Request failed with status ${error.response.status}.`, status: error.response.status };
};

export const fetchWorkspaces = createAsyncThunk('workspaces/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/workspaces');
    return Array.isArray(response?.data?.data) ? response.data.data : [];
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const createWorkspace = createAsyncThunk('workspaces/create', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/workspaces', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const updateWorkspace = createAsyncThunk('workspaces/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const response = await api.put(`/workspaces/${id}`, data);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const archiveWorkspace = createAsyncThunk('workspaces/archive', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/workspaces/${id}`);
    return id;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const setDefaultWorkspace = createAsyncThunk('workspaces/setDefault', async (id, { rejectWithValue }) => {
  try {
    await api.post(`/workspaces/${id}/default`);
    return id;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const fetchMembers = createAsyncThunk('workspaces/fetchMembers', async (workspaceId, { rejectWithValue }) => {
  try {
    const response = await api.get(`/workspaces/${workspaceId}/members`);
    return Array.isArray(response?.data?.data) ? response.data.data : [];
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const updateMemberRole = createAsyncThunk('workspaces/updateMemberRole', async ({ workspaceId, userId, role }, { rejectWithValue }) => {
  try {
    const response = await api.put(`/workspaces/${workspaceId}/members/${userId}`, { role });
    return response.data.data;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const removeMember = createAsyncThunk('workspaces/removeMember', async ({ workspaceId, userId }, { rejectWithValue }) => {
  try {
    await api.delete(`/workspaces/${workspaceId}/members/${userId}`);
    return { workspaceId, userId };
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const fetchWorkspaceInvitations = createAsyncThunk('workspaces/fetchInvitations', async (workspaceId, { rejectWithValue }) => {
  try {
    const response = await api.get(`/workspaces/${workspaceId}/invitations`);
    return Array.isArray(response?.data?.data) ? response.data.data : [];
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const sendInvitation = createAsyncThunk('workspaces/sendInvitation', async ({ workspaceId, email, role }, { rejectWithValue }) => {
  try {
    const response = await api.post(`/workspaces/${workspaceId}/invitations`, { email, role });
    return response.data.data;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const revokeInvitation = createAsyncThunk('workspaces/revokeInvitation', async ({ workspaceId, invitationId }, { rejectWithValue }) => {
  try {
    await api.delete(`/workspaces/${workspaceId}/invitations/${invitationId}`);
    return invitationId;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const fetchMyInvitations = createAsyncThunk('workspaces/fetchMyInvitations', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/invitations');
    return Array.isArray(response?.data?.data) ? response.data.data : [];
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const acceptInvitation = createAsyncThunk('workspaces/acceptInvitation', async (invitationId, { rejectWithValue }) => {
  try {
    const response = await api.post(`/invitations/${invitationId}/accept`);
    return { invitationId, ...response.data.data };
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

export const rejectInvitation = createAsyncThunk('workspaces/rejectInvitation', async (invitationId, { rejectWithValue }) => {
  try {
    await api.post(`/invitations/${invitationId}/reject`);
    return invitationId;
  } catch (error) {
    return rejectWithValue(getError(error));
  }
});

const ACTIVE_WS_KEY = 'taskflow_active_workspace';

const readStoredWorkspaceId = () => {
  try {
    return window.localStorage.getItem(ACTIVE_WS_KEY) || null;
  } catch {
    return null;
  }
};

const writeStoredWorkspaceId = (id) => {
  try {
    if (id) window.localStorage.setItem(ACTIVE_WS_KEY, id);
    else window.localStorage.removeItem(ACTIVE_WS_KEY);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
};

const initialState = {
  workspaces: [],
  activeWorkspaceId: readStoredWorkspaceId(),
  members: [],
  workspaceInvitations: [],
  myInvitations: [],
  loading: false,
  membersLoading: false,
  invitationsLoading: false,
  error: null
};

const workspaceSlice = createSlice({
  name: 'workspaces',
  initialState,
  reducers: {
    setActiveWorkspace: (state, action) => {
      if (state.activeWorkspaceId !== action.payload) {
        state.members = [];
        state.workspaceInvitations = [];
      }
      state.activeWorkspaceId = action.payload;
      writeStoredWorkspaceId(action.payload);
    },
    clearWorkspaceState: () => {
      writeStoredWorkspaceId(null);
      return { ...initialState, activeWorkspaceId: null };
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loading = false;
        state.workspaces = action.payload;
        const stillExists = state.workspaces.some((w) => w.id === state.activeWorkspaceId);
        if (!stillExists) {
          const defaultWs = state.workspaces.find((w) => w.isDefault) || state.workspaces[0];
          state.activeWorkspaceId = defaultWs ? defaultWs.id : null;
          writeStoredWorkspaceId(state.activeWorkspaceId);
        }
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Failed to load workspaces';
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.workspaces.push(action.payload);
        state.activeWorkspaceId = action.payload.id;
        state.members = [];
        state.workspaceInvitations = [];
        writeStoredWorkspaceId(action.payload.id);
      })
      .addCase(updateWorkspace.fulfilled, (state, action) => {
        const idx = state.workspaces.findIndex((w) => w.id === action.payload.id);
        if (idx !== -1) state.workspaces[idx] = action.payload;
      })
      .addCase(archiveWorkspace.fulfilled, (state, action) => {
        state.workspaces = state.workspaces.filter((w) => w.id !== action.payload);
        if (state.activeWorkspaceId === action.payload) {
          const fallback = state.workspaces.find((w) => w.isDefault) || state.workspaces[0];
          state.activeWorkspaceId = fallback ? fallback.id : null;
        }
      })
      .addCase(setDefaultWorkspace.fulfilled, (state, action) => {
        state.workspaces = state.workspaces.map((w) => ({
          ...w,
          isDefault: w.id === action.payload
        }));
      })
      .addCase(fetchMembers.pending, (state) => {
        state.membersLoading = true;
      })
      .addCase(fetchMembers.fulfilled, (state, action) => {
        state.membersLoading = false;
        state.members = action.payload;
      })
      .addCase(fetchMembers.rejected, (state, action) => {
        state.membersLoading = false;
        state.error = action.payload?.message || 'Failed to load members';
      })
      .addCase(updateMemberRole.fulfilled, (state, action) => {
        const member = state.members.find((m) => m.userId === action.payload.userId);
        if (member) member.role = action.payload.role;
      })
      .addCase(removeMember.fulfilled, (state, action) => {
        state.members = state.members.filter((m) => m.userId !== action.payload.userId);
      })
      .addCase(fetchWorkspaceInvitations.pending, (state) => {
        state.invitationsLoading = true;
      })
      .addCase(fetchWorkspaceInvitations.fulfilled, (state, action) => {
        state.invitationsLoading = false;
        state.workspaceInvitations = action.payload;
      })
      .addCase(fetchWorkspaceInvitations.rejected, (state) => {
        state.invitationsLoading = false;
        state.workspaceInvitations = [];
      })
      .addCase(sendInvitation.fulfilled, (state, action) => {
        state.workspaceInvitations.unshift(action.payload);
      })
      .addCase(revokeInvitation.fulfilled, (state, action) => {
        state.workspaceInvitations = state.workspaceInvitations.filter((inv) => inv.id !== action.payload);
      })
      .addCase(fetchMyInvitations.fulfilled, (state, action) => {
        state.myInvitations = action.payload;
      })
      .addCase(acceptInvitation.fulfilled, (state, action) => {
        state.myInvitations = state.myInvitations.filter((inv) => inv.id !== action.payload.invitationId);
      })
      .addCase(rejectInvitation.fulfilled, (state, action) => {
        state.myInvitations = state.myInvitations.filter((inv) => inv.id !== action.payload);
      });
  }
});

export const { setActiveWorkspace, clearWorkspaceState } = workspaceSlice.actions;
export default workspaceSlice.reducer;
