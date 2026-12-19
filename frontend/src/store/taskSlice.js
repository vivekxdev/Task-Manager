import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/api';

const getRequestError = (error) => {
  const status = error?.response?.status;
  const responseData = error?.response?.data;
  const message = responseData?.message || responseData?.errors?.[0]?.message;

  if (typeof message === 'string') {
    return { message, status };
  }
  if (!error?.response) {
    return { message: 'Unable to reach the server. Check your connection and try again.' };
  }

  return { message: `Request failed with status ${status}. Please try again.`, status };
};

const isValidInteger = (value, { minimum = 0 } = {}) => (
  Number.isSafeInteger(Number(value)) && Number(value) >= minimum
);

export const fetchTasks = createAsyncThunk(
  'tasks/fetchTasks',
  async (params, { rejectWithValue }) => {
    try {
      const response = await api.get('/tasks', { params });
      const payload = response.data;
      const page = Number(payload?.pagination?.page);
      const limit = Number(payload?.pagination?.limit);
      const total = Number(payload?.pagination?.total ?? payload?.total);

      if (
        !Array.isArray(payload?.data) ||
        !isValidInteger(page, { minimum: 1 }) ||
        !isValidInteger(limit, { minimum: 1 }) ||
        !isValidInteger(total)
      ) {
        return rejectWithValue({ message: 'The server returned an invalid task list response.' });
      }

      return {
        ...payload,
        total,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      return rejectWithValue(getRequestError(error));
    }
  },
  {
    condition: (params, { getState }) => {
      const state = getState().tasks;
      const requestKey = JSON.stringify(params ?? {});
      return !(state.listStatus === 'loading' && state.listRequestKey === requestKey);
    }
  }
);

export const fetchTask = createAsyncThunk(
  'tasks/fetchTask',
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.get(`/tasks/${id}`);
      if (!response.data?.data || typeof response.data.data !== 'object') {
        return rejectWithValue({ message: 'The server returned an invalid task response.' });
      }
      return response.data;
    } catch (error) {
      return rejectWithValue(getRequestError(error));
    }
  },
  {
    condition: (id, { getState }) => {
      const state = getState().tasks;
      return !(state.currentTaskLoading && state.currentTaskId === id);
    }
  }
);

export const createTask = createAsyncThunk('tasks/createTask', async (taskData, { rejectWithValue }) => {
  try {
    const response = await api.post('/tasks', taskData);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const updateTask = createAsyncThunk('tasks/updateTask', async ({ id, data }, { rejectWithValue }) => {
  try {
    const response = await api.put(`/tasks/${id}`, data);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const deleteTask = createAsyncThunk('tasks/deleteTask', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/tasks/${id}`);
    return id;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const fetchDashboardStats = createAsyncThunk(
  'tasks/fetchDashboardStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/tasks/dashboard');
      if (!response.data?.data || typeof response.data.data !== 'object') {
        return rejectWithValue({ message: 'The server returned invalid dashboard statistics.' });
      }
      return response.data;
    } catch (error) {
      return rejectWithValue(getRequestError(error));
    }
  },
  {
    condition: (_, { getState }) => !getState().tasks.dashboardLoading
  }
);

const initialState = {
  tasks: [],
  currentTask: null,
  currentTaskId: null,
  currentTaskRequestId: null,
  currentTaskLoading: false,
  currentTaskError: null,
  mutationLoading: false,
  mutationError: null,
  dashboardStats: null,
  dashboardLoading: false,
  dashboardError: null,
  pagination: {
    page: 1,
    limit: 10,
    totalPages: 0,
    total: 0
  },
  filters: {
    search: '',
    status: '',
    priority: '',
    overdue: '',
    sortBy: 'createdAt',
    sortOrder: 'desc'
  },
  loading: false,
  error: null,
  listStatus: 'idle',
  listRequestKey: null,
  listRequestId: null
};

const taskSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearFilters: (state) => {
      state.filters = initialState.filters;
    },
    setPage: (state, action) => {
      state.pagination.page = action.payload;
    },
    clearError: (state) => {
      state.error = null;
      state.currentTaskError = null;
      state.mutationError = null;
      state.dashboardError = null;
    },
    clearCurrentTask: (state) => {
      state.currentTask = null;
      state.currentTaskId = null;
      state.currentTaskRequestId = null;
      state.currentTaskLoading = false;
      state.currentTaskError = null;
      state.mutationError = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.listStatus = 'loading';
        state.listRequestKey = JSON.stringify(action.meta.arg ?? {});
        state.listRequestId = action.meta.requestId;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.error = null;
        state.listStatus = 'succeeded';
        state.tasks = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.listStatus = 'failed';
        state.tasks = [];
        state.error = action.payload?.message || 'Failed to fetch tasks';
      })
      .addCase(fetchTask.pending, (state, action) => {
        state.currentTask = null;
        state.currentTaskId = action.meta.arg;
        state.currentTaskRequestId = action.meta.requestId;
        state.currentTaskLoading = true;
        state.currentTaskError = null;
      })
      .addCase(fetchTask.fulfilled, (state, action) => {
        if (state.currentTaskRequestId !== action.meta.requestId) return;
        state.currentTask = action.payload.data;
        state.currentTaskId = action.meta.arg;
        state.currentTaskRequestId = null;
        state.currentTaskLoading = false;
        state.currentTaskError = null;
      })
      .addCase(fetchTask.rejected, (state, action) => {
        if (state.currentTaskRequestId !== action.meta.requestId) return;
        state.currentTask = null;
        state.currentTaskRequestId = null;
        state.currentTaskLoading = false;
        state.currentTaskError = action.payload?.message || 'Failed to load this task';
      })
      .addCase(createTask.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
      })
      .addCase(createTask.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = null;
        state.tasks.unshift(action.payload.data);
        state.pagination.total += 1;
        state.pagination.totalPages = Math.ceil(state.pagination.total / state.pagination.limit);
      })
      .addCase(createTask.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload?.message || 'Failed to create task';
      })
      .addCase(updateTask.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = null;
        const index = state.tasks.findIndex((task) => task._id === action.payload.data._id);
        if (index !== -1) {
          state.tasks[index] = action.payload.data;
        }
        if (state.currentTask?._id === action.payload.data._id) {
          state.currentTask = action.payload.data;
        }
      })
      .addCase(updateTask.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload?.message || 'Failed to update task';
      })
      .addCase(deleteTask.pending, (state) => {
        state.mutationLoading = true;
        state.mutationError = null;
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = null;
        state.tasks = state.tasks.filter((task) => task._id !== action.payload);
        state.pagination.total = Math.max(0, state.pagination.total - 1);
        state.pagination.totalPages = Math.ceil(state.pagination.total / state.pagination.limit);
        if (state.pagination.totalPages === 0) {
          state.pagination.page = 1;
        } else if (state.pagination.page > state.pagination.totalPages) {
          state.pagination.page = state.pagination.totalPages;
        }
      })
      .addCase(deleteTask.rejected, (state, action) => {
        state.mutationLoading = false;
        state.mutationError = action.payload?.message || 'Failed to delete task';
      })
      .addCase(fetchDashboardStats.pending, (state) => {
        state.dashboardLoading = true;
        state.dashboardError = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        state.dashboardLoading = false;
        state.dashboardError = null;
        state.dashboardStats = action.payload.data;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        state.dashboardLoading = false;
        state.dashboardError = action.payload?.message || 'Failed to fetch dashboard statistics';
      });
  }
});

export const {
  setFilters,
  clearFilters,
  setPage,
  clearError,
  clearCurrentTask
} = taskSlice.actions;
export default taskSlice.reducer;
