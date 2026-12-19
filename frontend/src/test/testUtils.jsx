import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import authReducer from '../store/authSlice';
import taskReducer from '../store/taskSlice';
import workspaceReducer from '../store/workspaceSlice';
import projectReducer from '../store/projectSlice';
import notificationReducer from '../store/notificationSlice';

export const createTestStore = (preloadedState) => configureStore({
  reducer: {
    auth: authReducer,
    tasks: taskReducer,
    workspaces: workspaceReducer,
    projects: projectReducer,
    notifications: notificationReducer
  },
  preloadedState
});

export const renderWithProviders = (ui, { route = '/', store = createTestStore() } = {}) => ({
  store,
  ...render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Provider>
  )
});
