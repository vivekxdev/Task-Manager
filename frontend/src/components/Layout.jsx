import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  Bars3Icon,
  XMarkIcon,
  ArrowRightOnRectangleIcon,
  HomeIcon,
  ClipboardDocumentListIcon,
  UserCircleIcon,
  ChevronDownIcon,
  FolderIcon,
  UserGroupIcon,
  EnvelopeIcon,
  BuildingOffice2Icon,
  BellIcon,
  SparklesIcon,
  ChartBarIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline';
import { useState, useRef, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { logout } from '../store/authSlice';
import {
  clearWorkspaceState,
  fetchMyInvitations,
  fetchWorkspaces,
  setActiveWorkspace
} from '../store/workspaceSlice';
import {
  clearNotifications,
  fetchNotifications,
  notificationReceived,
  setOnlineUsers,
  setSocketConnected
} from '../store/notificationSlice';
import { connectSocket, disconnectSocket, joinWorkspaceRoom, leaveWorkspaceRoom } from '../services/socket';
import toast from 'react-hot-toast';

export default function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector(state => state.auth);
  const { workspaces, activeWorkspaceId, myInvitations } = useAppSelector(state => state.workspaces);
  const { unreadCount, connected } = useAppSelector(state => state.notifications);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    dispatch(fetchWorkspaces());
    dispatch(fetchMyInvitations());
    dispatch(fetchNotifications());

    if (import.meta.env.MODE === 'test') return undefined;

    connectSocket({
      onConnect: () => dispatch(setSocketConnected(true)),
      onDisconnect: () => dispatch(setSocketConnected(false)),
      onNotification: (payload) => {
        dispatch(notificationReceived(payload));
        if (payload?.title) toast(payload.title);
      },
      onPresence: (payload) => dispatch(setOnlineUsers(payload?.onlineUserIds || []))
    });

    return () => {
      disconnectSocket();
      dispatch(setSocketConnected(false));
    };
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !activeWorkspaceId || import.meta.env.MODE === 'test') return undefined;
    joinWorkspaceRoom(activeWorkspaceId);
    return () => leaveWorkspaceRoom(activeWorkspaceId);
  }, [isAuthenticated, activeWorkspaceId]);

  const handleLogout = async () => {
    try {
      await dispatch(logout()).unwrap();
      disconnectSocket();
      dispatch(clearWorkspaceState());
      dispatch(clearNotifications());
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Failed to logout');
    }
    setUserMenuOpen(false);
  };

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
    { name: 'Projects', href: '/projects', icon: FolderIcon },
    { name: 'Tasks', href: '/tasks', icon: ClipboardDocumentListIcon },
    { name: 'Team', href: '/team', icon: UserGroupIcon },
    { name: 'Invitations', href: '/invitations', icon: EnvelopeIcon, badge: myInvitations.length },
    { name: 'AI', href: '/ai', icon: SparklesIcon },
    { name: 'Analytics', href: '/analytics', icon: ChartBarIcon }
  ];

  // Close user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };

    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userMenuOpen]);

  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200 sticky top-0 z-sticky shadow-xs" aria-label="Main navigation">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Brand + Navigation */}
            <div className="flex items-center flex-1 min-w-0">
              <NavLink
                to="/dashboard"
                className="flex-shrink-0 text-xl font-bold text-primary-600 hover:text-primary-700 transition-colors"
                aria-label="TaskFlow Pro Home"
              >
                TaskFlow Pro
              </NavLink>

              <nav className="hidden md:flex md:ml-8 md:items-center md:space-x-0.5" aria-label="Main">
                {navigation.map((item) => (
                  <NavLink
                    key={item.name}
                    to={item.href}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-primary-50 text-primary-700'
                          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-neutral-400'}`}
                          aria-hidden="true"
                        />
                        {item.name}
                        {item.badge > 0 && (
                          <span className="ml-1 badge-primary badge-sm">{item.badge}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* User Section */}
            <div className="flex items-center space-x-3 flex-shrink-0">
              {workspaces.length > 0 && (
                <select
                  aria-label="Active workspace"
                  value={activeWorkspaceId || ''}
                  onChange={(e) => dispatch(setActiveWorkspace(e.target.value))}
                  className="hidden lg:block select input-sm max-w-[180px]"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>{ws.name}</option>
                  ))}
                </select>
              )}
              <NavLink
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative btn-ghost btn-icon-sm text-neutral-600 hover:text-neutral-900"
              >
                <BellIcon className="w-5 h-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
                <span
                  title={connected ? 'Real-time connected' : 'Real-time disconnected'}
                  className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${connected ? 'bg-success-500' : 'bg-neutral-400'}`}
                />
              </NavLink>
              <div className="hidden sm:flex sm:items-center sm:space-x-3" ref={userMenuRef}>
                <span className="text-sm font-medium text-neutral-700 hidden lg:inline-block">
                  {user?.name}
                </span>

                <div className="relative">
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-full hover:bg-neutral-100 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                    aria-label={`User menu for ${user?.name}`}
                  >
                    <div className="avatar avatar-sm bg-primary-100 text-primary-700">
                      {getInitials(user?.name)}
                    </div>
                    <ChevronDownIcon
                      className={`w-4 h-4 text-neutral-500 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {userMenuOpen && (
                    <div
                      className="dropdown absolute right-0 mt-2 w-56 animate-fade-in-zoom"
                      role="menu"
                      aria-orientation="vertical"
                    >
                      <div className="px-3 py-2.5 border-b border-neutral-100">
                        <p className="text-sm font-medium text-neutral-900 truncate">{user?.name}</p>
                        <p className="text-xs text-neutral-500 truncate">{user?.email}</p>
                      </div>
                      <NavLink
                        to="/workspaces"
                        onClick={() => setUserMenuOpen(false)}
                        className="dropdown-item"
                        role="menuitem"
                      >
                        <BuildingOffice2Icon className="w-4 h-4" aria-hidden="true" />
                        Workspaces
                      </NavLink>
                      <NavLink
                        to="/settings"
                        onClick={() => setUserMenuOpen(false)}
                        className="dropdown-item"
                        role="menuitem"
                      >
                        <Cog6ToothIcon className="w-4 h-4" aria-hidden="true" />
                        Settings
                      </NavLink>
                      <NavLink
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="dropdown-item"
                        role="menuitem"
                      >
                        <UserCircleIcon className="w-4 h-4" aria-hidden="true" />
                        Profile
                      </NavLink>
                      <div className="dropdown-divider" role="separator" />
                      <button
                        onClick={handleLogout}
                        className="dropdown-item dropdown-item-danger w-full text-left"
                        role="menuitem"
                      >
                        <ArrowRightOnRectangleIcon className="w-4 h-4" aria-hidden="true" />
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile menu toggle */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden btn-ghost btn-icon p-2 rounded-lg text-neutral-600 hover:text-neutral-900"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-menu"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileMenuOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div
            id="mobile-menu"
            className="md:hidden border-t border-neutral-200 animate-slide-down bg-white"
            role="navigation"
            aria-label="Mobile navigation"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-1">
              {navigation.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-neutral-400'}`}
                        aria-hidden="true"
                      />
                      {item.name}
                    </>
                  )}
                </NavLink>
              ))}
              <div className="pt-3 border-t border-neutral-200">
                <button
                  onClick={handleLogout}
                  className="dropdown-item dropdown-item-danger w-full justify-start px-3 py-2 rounded-lg"
                >
                  <ArrowRightOnRectangleIcon className="w-5 h-5" aria-hidden="true" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}