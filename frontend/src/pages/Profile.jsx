import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { changePassword, logout, updateProfile } from '../store/authSlice';
import toast from 'react-hot-toast';
import { KeyIcon, ShieldCheckIcon, UserCircleIcon, ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { UserAvatar } from '../components/ui/Badges';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';

export default function Profile() {
  const dispatch = useAppDispatch();
  const { user, loading } = useAppSelector((state) => state.auth);
  const [activeTab, setActiveTab] = useState('profile');
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [nameError, setNameError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwdError, setPwdError] = useState('');

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    setDisplayName(user?.name || '');
  }, [user?.name]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      setNameError('Name is required');
      return;
    }
    if (trimmed.length > 50) {
      setNameError('Name cannot exceed 50 characters');
      return;
    }
    setNameError('');
    try {
      await dispatch(updateProfile({ name: trimmed })).unwrap();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update profile');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      setPwdError('Current password is required');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('New passwords do not match');
      return;
    }
    setPwdError('');
    try {
      await dispatch(changePassword({ currentPassword, newPassword })).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Password updated successfully');
    } catch (err) {
      toast.error(err?.message || 'Failed to change password');
    }
  };

  const handleConfirmLogout = async () => {
    try {
      await dispatch(logout()).unwrap();
      toast.success('Logged out successfully');
    } catch {
      toast.error('Failed to logout');
    } finally {
      setLogoutConfirmOpen(false);
    }
  };

  const formatMemberSince = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your account details, password, and active session."
      />

      <section className="card" aria-labelledby="profile-header">
        <div className="px-6 py-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <UserAvatar name={user?.name} size="xl" />
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <h2 id="profile-header" className="text-xl font-semibold text-neutral-900 truncate">{user?.name}</h2>
            <p className="mt-0.5 text-sm text-neutral-500 truncate">{user?.email}</p>
            <p className="mt-2 text-xs text-neutral-400 inline-flex items-center gap-1.5">
              <UserCircleIcon className="w-4 h-4" aria-hidden="true" />
              Member since {formatMemberSince(user?.createdAt)}
            </p>
          </div>
        </div>

        <div className="border-t border-neutral-200 px-6">
          <nav className="tabs -mb-px" aria-label="Account settings">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`tab inline-flex items-center gap-2 ${activeTab === 'profile' ? 'tab-active' : ''}`}
            >
              <UserCircleIcon className="w-4 h-4" aria-hidden="true" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`tab inline-flex items-center gap-2 ${activeTab === 'security' ? 'tab-active' : ''}`}
            >
              <ShieldCheckIcon className="w-4 h-4" aria-hidden="true" />
              Security
            </button>
          </nav>
        </div>

        <div className="card-body">
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="form-group">
                <label htmlFor="profile-name" className="label label-required">Full Name</label>
                <input
                  id="profile-name"
                  className={`input ${nameError ? 'input-error' : ''}`}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  maxLength={50}
                  disabled={loading}
                />
                {nameError && <p className="form-error" role="alert">{nameError}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="profile-email" className="label">Email Address</label>
                <input
                  id="profile-email"
                  className="input"
                  value={user?.email || ''}
                  disabled
                  readOnly
                />
                <p className="form-hint text-xs">Your email is tied to authentication and workspace invitations.</p>
              </div>

              <div className="flex justify-end pt-2 border-t border-neutral-100">
                <button type="submit" className="btn-primary btn-sm" disabled={loading || displayName.trim() === user?.name}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'security' && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-2 rounded-lg bg-primary-50 text-primary-600">
                  <KeyIcon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-neutral-900">Change Password</h3>
                  <p className="text-xs text-neutral-500">Use at least 6 characters (128 max).</p>
                </div>
              </div>

              {pwdError && (
                <div className="bg-danger-50 border border-danger-200 text-danger-700 px-3.5 py-2.5 rounded-lg text-sm" role="alert">
                  {pwdError}
                </div>
              )}

              <div className="form-group">
                <label htmlFor="current-password" className="label label-required">Current Password</label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  className="input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="form-group">
                  <label htmlFor="new-password" className="label label-required">New Password</label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    className="input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="confirm-new-password" className="label label-required">Confirm New Password</label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    autoComplete="new-password"
                    className="input"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-neutral-100">
                <button type="submit" className="btn-primary btn-sm" disabled={loading}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Update Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="card border-danger-200/80 bg-danger-50/20" aria-labelledby="danger-zone-header">
        <div className="card-body flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-danger-100 rounded-xl text-danger-600 flex-shrink-0">
              <ArrowRightOnRectangleIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="danger-zone-header" className="text-base font-semibold text-neutral-900">Sign out</h3>
              <p className="mt-0.5 text-sm text-neutral-500">End your current authenticated session on this device.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="btn-danger btn-sm"
          >
            Logout
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Sign out"
        description="Are you sure you want to log out of TaskFlow Pro?"
        confirmLabel="Logout"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
