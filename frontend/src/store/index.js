import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import taskReducer from './taskSlice';
import workspaceReducer from './workspaceSlice';
import projectReducer from './projectSlice';
import notificationReducer from './notificationSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    tasks: taskReducer,
    workspaces: workspaceReducer,
    projects: projectReducer,
    notifications: notificationReducer
  }
});
