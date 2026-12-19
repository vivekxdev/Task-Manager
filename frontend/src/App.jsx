import { Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks/redux';
import { getMe, resetSessionCheck, sessionExpired } from './store/authSlice';
import Layout from './components/Layout';
import LoadingSpinner from './components/LoadingSpinner';
import { BrandMark } from './components/ui/Badges';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tasks = lazy(() => import('./pages/Tasks'));
const TaskDetails = lazy(() => import('./pages/TaskDetails'));
const TaskForm = lazy(() => import('./pages/TaskForm'));
const Profile = lazy(() => import('./pages/Profile'));
const Workspaces = lazy(() => import('./pages/Workspaces'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectDetails = lazy(() => import('./pages/ProjectDetails'));
const Team = lazy(() => import('./pages/Team'));
const Invitations = lazy(() => import('./pages/Invitations'));
const Notifications = lazy(() => import('./pages/Notifications'));
const AiAssistant = lazy(() => import('./pages/AiAssistant'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-[320px]" aria-busy="true" aria-label="Loading page">
      <LoadingSpinner size="lg" />
    </div>
  );
}

function FullPageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#f7f8fa]">
      <BrandMark className="w-11 h-11" />
      <LoadingSpinner size="md" />
      <p className="text-sm text-neutral-500">Loading TaskFlow Pro...</p>
    </div>
  );
}

function PrivateRoute({ children }) {
  const { isAuthenticated, sessionStatus, error } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();

  if (sessionStatus === 'checking') {
    return <FullPageLoader />;
  }
  if (sessionStatus === 'unavailable') {
    return (
      <SessionUnavailable
        error={error}
        onRetry={() => {
          dispatch(resetSessionCheck());
          dispatch(getMe());
        }}
      />
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" />;
}

function PublicRoute({ children }) {
  const { isAuthenticated, sessionStatus } = useAppSelector((state) => state.auth);

  if (sessionStatus === 'checking') {
    return <FullPageLoader />;
  }

  return isAuthenticated ? <Navigate to="/dashboard" /> : children;
}

function SessionUnavailable({ error, onRetry }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f8fa] px-4">
      <div className="card max-w-md w-full p-8 text-center space-y-4">
        <div className="flex justify-center">
          <BrandMark className="w-11 h-11" />
        </div>
        <h1 className="text-lg font-semibold text-neutral-900">Connection issue</h1>
        <p role="alert" className="text-sm text-neutral-600">
          Unable to verify your session because the server is unavailable.
        </p>
        {error && (
          <p className="text-xs font-mono bg-neutral-100 text-neutral-700 rounded-lg px-3 py-2 break-words">
            {error}
          </p>
        )}
        <button type="button" className="btn-primary w-full justify-center" onClick={onRetry}>
          Retry
        </button>
      </div>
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
    <div className="min-h-screen bg-[#f7f8fa]">
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
          <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
          <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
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
      </Suspense>
    </div>
  );
}

export default App;
