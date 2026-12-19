import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/api';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (unreadOnly = false, { rejectWithValue }) => {
    try {
      const response = await api.get('/notifications', {
        params: unreadOnly ? { unreadOnly: 'true' } : undefined
      });
      return {
        data: Array.isArray(response?.data?.data) ? response.data.data : [],
        unreadCount: Number(response?.data?.unreadCount || 0)
      };
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || 'Failed to load notifications');
    }
  }
);

export const markNotificationRead = createAsyncThunk(
  'notifications/markRead',
  async (id, { rejectWithValue }) => {
    try {
      await api.post(`/notifications/${id}/read`);
      return id;
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || 'Failed to mark notification read');
    }
  }
);

export const markAllNotificationsRead = createAsyncThunk(
  'notifications/markAllRead',
  async (_, { rejectWithValue }) => {
    try {
      await api.post('/notifications/read-all');
      return true;
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || 'Failed to mark all read');
    }
  }
);

export const fetchNotificationPreferences = createAsyncThunk(
  'notifications/fetchPreferences',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/notifications/preferences');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || 'Failed to load preferences');
    }
  }
);

export const updateNotificationPreferences = createAsyncThunk(
  'notifications/updatePreferences',
  async (prefs, { rejectWithValue }) => {
    try {
      const response = await api.put('/notifications/preferences', prefs);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || 'Failed to save preferences');
    }
  }
);

const initialState = {
  items: [],
  unreadCount: 0,
  preferences: {
    inApp: true,
    taskAssigned: true,
    taskComments: true,
    taskStatusChanges: true,
    invitations: true
  },
  connected: false,
  onlineUserIds: [],
  loading: false,
  error: null
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    notificationReceived: (state, action) => {
      const incoming = action.payload;
      if (!incoming) return;
      if (incoming.id && state.items.some((item) => item.id === incoming.id)) return;
      state.items.unshift(incoming);
      if (!incoming.read) state.unreadCount += 1;
    },
    setSocketConnected: (state, action) => {
      state.connected = Boolean(action.payload);
    },
    setOnlineUsers: (state, action) => {
      state.onlineUserIds = Array.isArray(action.payload) ? action.payload : [];
    },
    clearNotifications: () => initialState
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.data;
        state.unreadCount = action.payload.unreadCount;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load notifications';
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const target = state.items.find((n) => n.id === action.payload);
        if (target && !target.read) {
          target.read = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.items = state.items.map((n) => ({ ...n, read: true }));
        state.unreadCount = 0;
      })
      .addCase(fetchNotificationPreferences.fulfilled, (state, action) => {
        if (action.payload) state.preferences = action.payload;
      })
      .addCase(updateNotificationPreferences.fulfilled, (state, action) => {
        if (action.payload) state.preferences = action.payload;
      });
  }
});

export const {
  notificationReceived,
  setSocketConnected,
  setOnlineUsers,
  clearNotifications
} = notificationSlice.actions;
export default notificationSlice.reducer;
