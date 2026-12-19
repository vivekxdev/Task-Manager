import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/api';

const getRequestError = (error) => {
  const status = error?.response?.status;
  const message = error?.response?.data?.message;
  if (typeof message === 'string') {
    return { message, status };
  }

  if (!error?.response) {
    return { message: 'Unable to reach the server. Please try again.', status };
  }

  return {
    message: `Request failed with status ${status}. Please try again.`,
    status
  };
};

export const register = createAsyncThunk('auth/register', async (userData, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/register', userData);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const login = createAsyncThunk('auth/login', async (userData, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/login', userData);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const logout = createAsyncThunk('auth/logout', async (_, { rejectWithValue }) => {
  try {
    const response = await api.post('/auth/logout');
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const getMe = createAsyncThunk(
  'auth/getMe',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/auth/me');
      return response.data;
    } catch (error) {
      return rejectWithValue(getRequestError(error));
    }
  },
  {
    condition: (_, { getState }) => !getState().auth.sessionCheckStarted
  }
);

export const updateProfile = createAsyncThunk('auth/updateProfile', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.put('/auth/me', payload);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

export const changePassword = createAsyncThunk('auth/changePassword', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.put('/auth/password', payload);
    return response.data;
  } catch (error) {
    return rejectWithValue(getRequestError(error));
  }
});

const initialState = {
  user: null,
  isAuthenticated: false,
  sessionStatus: 'checking',
  sessionCheckStarted: false,
  loading: false,
  error: null
};

const setAuthenticatedUser = (state, user) => {
  state.loading = false;
  state.isAuthenticated = true;
  state.sessionStatus = 'authenticated';
  state.sessionCheckStarted = true;
  state.user = user;
  state.error = null;
};

const clearAuthenticatedUser = (state) => {
  state.isAuthenticated = false;
  state.user = null;
  state.sessionStatus = 'unauthenticated';
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    resetSessionCheck: (state) => {
      state.sessionStatus = 'checking';
      state.sessionCheckStarted = false;
      state.error = null;
    },
    sessionExpired: (state) => {
      clearAuthenticatedUser(state);
      state.sessionCheckStarted = true;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        setAuthenticatedUser(state, action.payload.user);
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Registration failed';
      })
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        setAuthenticatedUser(state, action.payload.user);
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Login failed';
      })
      .addCase(logout.pending, (state) => {
        clearAuthenticatedUser(state);
        state.sessionCheckStarted = true;
        state.error = null;
      })
      .addCase(logout.fulfilled, (state) => {
        clearAuthenticatedUser(state);
        state.sessionCheckStarted = true;
      })
      .addCase(logout.rejected, (state, action) => {
        clearAuthenticatedUser(state);
        state.sessionCheckStarted = true;
        state.error = action.payload?.message || 'Logout failed';
      })
      .addCase(getMe.pending, (state) => {
        state.sessionStatus = 'checking';
        state.sessionCheckStarted = true;
        state.error = null;
      })
      .addCase(getMe.fulfilled, (state, action) => {
        setAuthenticatedUser(state, action.payload.data);
      })
      .addCase(getMe.rejected, (state, action) => {
        state.sessionCheckStarted = true;
        if (action.payload?.status === 401) {
          clearAuthenticatedUser(state);
          state.error = null;
          return;
        }

        state.sessionStatus = 'unavailable';
        state.error = action.payload?.message || 'Unable to verify your session.';
      })
      .addCase(updateProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.data;
        state.error = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Failed to update profile';
      })
      .addCase(changePassword.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(changePassword.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload?.user) {
          state.user = action.payload.user;
        }
        state.error = null;
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Failed to change password';
      });
  }
});

export const { clearError, resetSessionCheck, sessionExpired } = authSlice.actions;
export default authSlice.reducer;
