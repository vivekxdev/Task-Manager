import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks/redux';
import { getMe, resetSessionCheck, sessionExpired } from './store/authSlice';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Tasks from './pages/Tasks';
import TaskDetails from './pages/TaskDetails';
import TaskForm from './pages/TaskForm';
import Profile from './pages/Profile';
import Workspaces from './pages/Workspaces';
import Projects from './pages/Projects';
import ProjectDetails from './pages/ProjectDetails';
import Team from './pages/Team';
import Invitations from './pages/Invitations';
import Notifications from './pages/Notifications';
import AiAssistant from './pages/AiAssistant';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import LoadingSpinner from './components/LoadingSpinner';

function PrivateRoute({ children }) {
  const { isAuthenticated, sessionStatus, error } = useAppSelector(state => state.auth);
  const dispatch = useAppDispatch();

  if (sessionStatus === 'checking') {
    return <LoadingSpinner />;
  }
  if (sessionStatus === 'unavailable') {
    return <SessionUnavailable error={error} onRetry={() => {
      dispatch(resetSessionCheck());
      dispatch(getMe());
    }} />;
  }

  return isAuthenticated ? children : <Navigate to="/login" />;
}

function PublicRoute({ children }) {
  const { isAuthenticated, sessionStatus } = useAppSelector(state => state.auth);

  if (sessionStatus === 'checking') {
    return <LoadingSpinner />;
  }

  return isAuthenticated ? <Navigate to="/dashboard" /> : children;
}

function SessionUnavailable({ error, onRetry }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <p role="alert">Unable to verify your session because the server is unavailable.</p>
      {error && <p className="text-sm text-neutral-600">{error}</p>}
      <button className="btn-primary" onClick={onRetry}>Retry</button>
    </div>
  );
}

function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const handleSessionExpired = () => dispatch(sessionExpired());
    window.addEventListener('taskflow:auth-expired', handleSessionExpired);
    dispatch(getMe());

    return () => window.removeEventListener('taskflow:auth-expired', handleSessionExpired);
  }, [dispatch]);

  return (
    <div className="min-h-screen bg-neutral-50">
      <Routes>
        <Route path="/login" element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        } />
        <Route path="/register" element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        } />
        <Route element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/workspaces" element={<Workspaces />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectDetails />} />
          <Route path="/team" element={<Team />} />
          <Route path="/invitations" element={<Invitations />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/ai" element={<AiAssistant />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/tasks/new" element={<TaskForm />} />
          <Route path="/tasks/:id" element={<TaskDetails />} />
          <Route path="/tasks/:id/edit" element={<TaskForm />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </div>
  );
}

export default App;