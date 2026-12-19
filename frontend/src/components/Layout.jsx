import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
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
  Cog6ToothIcon,
  PlusIcon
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
import { fetchDashboardStats } from '../store/taskSlice';
import { connectSocket, disconnectSocket, joinWorkspaceRoom, leaveWorkspaceRoom } from '../services/socket';
import { BrandMark, UserAvatar } from './ui/Badges';
import toast from 'react-hot-toast';

export default function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const { workspaces, activeWorkspaceId, myInvitations } = useAppSelector((state) => state.workspaces);
  const { unreadCount, connected } = useAppSelector((state) => state.notifications);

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
      onPresence: (payload) => dispatch(setOnlineUsers(payload?.onlineUserIds || [])),
      onTaskEvent: (evt) => {
        if (evt === 'task:created' || evt === 'task:updated' || evt === 'task:deleted') {
          dispatch(fetchDashboardStats());
          window.dispatchEvent(new CustomEvent('taskflow:task-event', { detail: { type: evt } }));
        }
      }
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
    setMobileMenuOpen(false);
  };

  const handleWorkspaceChange = (workspaceId) => {
    dispatch(setActiveWorkspace(workspaceId));
    toast.success('Switched workspace');
  };

  const primaryNav = [
    { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
    { name: 'Projects', href: '/projects', icon: FolderIcon },
    { name: 'Tasks', href: '/tasks', icon: ClipboardDocumentListIcon },
    { name: 'Analytics', href: '/analytics', icon: ChartBarIcon }
  ];

  const collaborateNav = [
    { name: 'Team', href: '/team', icon: UserGroupIcon },
    { name: 'Invitations', href: '/invitations', icon: EnvelopeIcon, badge: myInvitations.length },
    { name: 'AI', href: '/ai', icon: SparklesIcon }
  ];

  const accountNav = [
    { name: 'Workspaces', href: '/workspaces', icon: BuildingOffice2Icon },
    { name: 'Settings', href: '/settings', icon: Cog6ToothIcon },
    { name: 'Profile', href: '/profile', icon: UserCircleIcon }
  ];

  const allMobileNav = [...primaryNav, ...collaborateNav, ...accountNav];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const renderSidebarLink = (item, onClick) => (
    <NavLink
      key={item.name}
      to={item.href}
      onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
          isActive
            ? 'bg-primary-50 text-primary-700'
            : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex items-center gap-2.5 min-w-0">
            <item.icon
              className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-neutral-400 group-hover:text-neutral-600'}`}
              aria-hidden="true"
            />
            <span className="truncate">{item.name}</span>
          </span>
          {item.badge > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary-600 text-white text-[11px] font-semibold tabular-nums">
              {item.badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex">
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-neutral-200/80 z-30"
        aria-label="Sidebar"
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-neutral-100 flex-shrink-0">
          <NavLink
            to="/dashboard"
            className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg"
            aria-label="TaskFlow Pro Home"
          >
            <BrandMark className="w-8 h-8" />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-neutral-900 group-hover:text-primary-700 transition-colors">
                TaskFlow Pro
              </span>
              <span className="block text-[10px] font-medium text-neutral-400 uppercase tracking-wider">
                Workspace OS
              </span>
            </div>
          </NavLink>
        </div>

        {/* Workspace Switcher */}
        {workspaces.length > 0 && (
          <div className="px-3 pt-4 pb-2 flex-shrink-0">
            <label htmlFor="sidebar-workspace-select" className="block px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Workspace
            </label>
            <select
              id="sidebar-workspace-select"
              aria-label="Active workspace"
              value={activeWorkspaceId || ''}
              onChange={(e) => handleWorkspaceChange(e.target.value)}
              className="select input-sm bg-neutral-50 border-neutral-200 font-medium text-neutral-800"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>{ws.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-5" aria-label="Main">
          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Workspace
            </p>
            {primaryNav.map((item) => renderSidebarLink(item))}
          </div>

          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Collaborate
            </p>
            {collaborateNav.map((item) => renderSidebarLink(item))}
          </div>

          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Manage
            </p>
            {accountNav.map((item) => renderSidebarLink(item))}
          </div>
        </nav>

        {/* Connection + User Footer */}
        <div className="p-3 border-t border-neutral-100 flex-shrink-0">
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg bg-neutral-50">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar name={user?.name} size="sm" online={connected} />
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-semibold text-neutral-900 truncate">{user?.name}</p>
                <p className="text-[11px] text-neutral-500 truncate">
                  {connected ? 'Live sync on' : 'Reconnecting...'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-ghost btn-icon-sm text-neutral-400 hover:text-danger-600"
              aria-label="Sign out"
              title="Sign out"
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        {/* Slim Sticky Top Header */}
        <header
          className="h-16 bg-white/90 backdrop-blur-md border-b border-neutral-200/80 sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 lg:px-8 gap-3"
          aria-label="Main navigation"
        >
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden btn-ghost btn-icon-sm text-neutral-600 hover:text-neutral-900"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
            </button>

            <NavLink to="/dashboard" className="flex md:hidden items-center gap-2 min-w-0" aria-label="TaskFlow Pro Home">
              <BrandMark className="w-7 h-7" />
              <span className="text-sm font-bold text-neutral-900 truncate">TaskFlow Pro</span>
            </NavLink>

            {activeWorkspace && (
              <div className="hidden md:flex items-center gap-2 text-sm text-neutral-500 min-w-0">
                <BuildingOffice2Icon className="w-4 h-4 text-neutral-400 flex-shrink-0" aria-hidden="true" />
                <span className="truncate font-medium text-neutral-700">{activeWorkspace.name}</span>
                <span className="badge-secondary badge-sm capitalize">{activeWorkspace.role}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <Link to="/tasks/new" className="hidden sm:inline-flex btn-primary btn-sm">
              <PlusIcon className="w-4 h-4" aria-hidden="true" />
              New Task
            </Link>

            <NavLink
              to="/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative btn-ghost btn-icon-sm text-neutral-600 hover:text-neutral-900"
            >
              <BellIcon className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
              <span
                title={connected ? 'Real-time connected' : 'Real-time disconnected'}
                className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-white ${connected ? 'bg-success-500' : 'bg-neutral-400'}`}
              />
            </NavLink>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 p-1 rounded-full hover:bg-neutral-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
                aria-label={`User menu for ${user?.name}`}
              >
                <UserAvatar name={user?.name} size="sm" />
                <span className="hidden lg:inline-block text-sm font-medium text-neutral-700 max-w-[130px] truncate">
                  {user?.name}
                </span>
                <ChevronDownIcon
                  className={`hidden sm:block w-4 h-4 text-neutral-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {userMenuOpen && (
                <div
                  className="dropdown absolute right-0 mt-2 w-56 animate-fade-in-zoom"
                  role="menu"
                  aria-orientation="vertical"
                >
                  <div className="px-3.5 py-2.5 border-b border-neutral-100">
                    <p className="text-sm font-semibold text-neutral-900 truncate">{user?.name}</p>
                    <p className="text-xs text-neutral-500 truncate">{user?.email}</p>
                  </div>
                  <NavLink to="/workspaces" onClick={() => setUserMenuOpen(false)} className="dropdown-item" role="menuitem">
                    <BuildingOffice2Icon className="w-4 h-4" aria-hidden="true" />
                    Workspaces
                  </NavLink>
                  <NavLink to="/settings" onClick={() => setUserMenuOpen(false)} className="dropdown-item" role="menuitem">
                    <Cog6ToothIcon className="w-4 h-4" aria-hidden="true" />
                    Settings
                  </NavLink>
                  <NavLink to="/profile" onClick={() => setUserMenuOpen(false)} className="dropdown-item" role="menuitem">
                    <UserCircleIcon className="w-4 h-4" aria-hidden="true" />
                    Profile
                  </NavLink>
                  <div className="dropdown-divider" role="separator" />
                  <button
                    type="button"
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
        </header>

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-modal flex">
            <div
              className="fixed inset-0 bg-neutral-950/40 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              id="mobile-menu"
              className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col animate-slide-down"
              role="navigation"
              aria-label="Mobile navigation"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-neutral-100">
                <div className="flex items-center gap-2.5">
                  <BrandMark className="w-7 h-7" />
                  <span className="text-base font-bold text-neutral-900">TaskFlow Pro</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-ghost btn-icon-sm text-neutral-500"
                  aria-label="Close navigation drawer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {workspaces.length > 0 && (
                <div className="px-4 pt-4 pb-2 border-b border-neutral-100">
                  <label htmlFor="mobile-workspace-select" className="block mb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Workspace
                  </label>
                  <select
                    id="mobile-workspace-select"
                    value={activeWorkspaceId || ''}
                    onChange={(e) => handleWorkspaceChange(e.target.value)}
                    className="select input-sm bg-neutral-50"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>{ws.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                {allMobileNav.map((item) => renderSidebarLink(item, () => setMobileMenuOpen(false)))}
              </div>

              <div className="p-3 border-t border-neutral-100 space-y-2">
                <Link
                  to="/tasks/new"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-primary w-full justify-center"
                >
                  <PlusIcon className="w-4 h-4" />
                  New Task
                </Link>
                <button
                  type="button"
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

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
