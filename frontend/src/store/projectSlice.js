import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/api';

const getError = (error) => {
  const data = error?.response?.data;
  const message = data?.message || data?.errors?.[0]?.message;
  if (typeof message === 'string') return { message, status: error?.response?.status };
  if (!error?.response) return { message: 'Unable to reach the server. Please try again.' };
  return { message: `Request failed with status ${error.response.status}.`, status: error.response.status };
};

export const fetchProjects = createAsyncThunk(
  'projects/fetchAll',
  async ({ workspaceId, includeArchived = false, status }, { rejectWithValue }) => {
    try {
      const params = {};
      if (includeArchived) params.includeArchived = 'true';
      if (status) params.status = status;
      const response = await api.get(`/workspaces/${workspaceId}/projects`, { params });
      return Array.isArray(response?.data?.data) ? response.data.data : [];
    } catch (error) {
      return rejectWithValue(getError(error));
    }
  }
);

export const fetchProject = createAsyncThunk(
  'projects/fetchOne',
  async ({ workspaceId, projectId }, { rejectWithValue }) => {
    try {
      const response = await api.get(`/workspaces/${workspaceId}/projects/${projectId}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(getError(error));
    }
  }
);

export const createProject = createAsyncThunk(
  'projects/create',
  async ({ workspaceId, data }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/workspaces/${workspaceId}/projects`, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(getError(error));
    }
  }
);

export const updateProject = createAsyncThunk(
  'projects/update',
  async ({ workspaceId, projectId, data }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/workspaces/${workspaceId}/projects/${projectId}`, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(getError(error));
    }
  }
);

export const archiveProject = createAsyncThunk(
  'projects/archive',
  async ({ workspaceId, projectId }, { rejectWithValue }) => {
    try {
      await api.delete(`/workspaces/${workspaceId}/projects/${projectId}`);
      return projectId;
    } catch (error) {
      return rejectWithValue(getError(error));
    }
  }
);

const initialState = {
  projects: [],
  currentProject: null,
  loading: false,
  detailLoading: false,
  error: null,
  detailError: null
};

const projectSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    clearCurrentProject: (state) => {
      state.currentProject = null;
      state.detailError = null;
    },
    clearProjects: () => initialState
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        state.projects = action.payload;
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.projects = [];
        state.error = action.payload?.message || 'Failed to load projects';
      })
      .addCase(fetchProject.pending, (state) => {
        state.detailLoading = true;
        state.detailError = null;
        state.currentProject = null;
      })
      .addCase(fetchProject.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.currentProject = action.payload;
      })
      .addCase(fetchProject.rejected, (state, action) => {
        state.detailLoading = false;
        state.detailError = action.payload?.message || 'Failed to load project';
      })
      .addCase(createProject.fulfilled, (state, action) => {
        state.projects.unshift(action.payload);
      })
      .addCase(updateProject.fulfilled, (state, action) => {
        const idx = state.projects.findIndex((p) => p.id === action.payload.id);
        if (idx !== -1) state.projects[idx] = action.payload;
        if (state.currentProject?.id === action.payload.id) {
          state.currentProject = action.payload;
        }
      })
      .addCase(archiveProject.fulfilled, (state, action) => {
        state.projects = state.projects.filter((p) => p.id !== action.payload);
        if (state.currentProject?.id === action.payload) {
          state.currentProject = { ...state.currentProject, status: 'archived', isArchived: true };
        }
      });
  }
});

export const { clearCurrentProject, clearProjects } = projectSlice.actions;
export default projectSlice.reducer;
