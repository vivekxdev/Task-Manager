import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences
} from '../store/notificationSlice';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { BellIcon, CheckIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

const PREF_LABELS = [
  { key: 'inApp', label: 'Enable in-app notifications' },
  { key: 'taskAssigned', label: 'Task assignments' },
  { key: 'taskComments', label: 'Task comments & mentions' },
  { key: 'taskStatusChanges', label: 'Task status & project updates' },
  { key: 'invitations', label: 'Workspace invitations' }
];

export default function Notifications() {
  const dispatch = useAppDispatch();
  const { items, unreadCount, preferences, connected, loading, error } = useAppSelector(
    (state) => state.notifications
  );
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    dispatch(fetchNotifications(unreadOnly));
  }, [dispatch, unreadOnly]);

  useEffect(() => {
    dispatch(fetchNotificationPreferences());
  }, [dispatch]);

  const handleTogglePref = async (key) => {
    try {
      await dispatch(updateNotificationPreferences({ [key]: !preferences[key] })).unwrap();
      toast.success('Notification preference saved');
    } catch (err) {
      toast.error(err || 'Failed to update preference');
    }
  };

  const handleMarkAll = async () => {
    try {
      await dispatch(markAllNotificationsRead()).unwrap();
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(err || 'Failed to mark all as read');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Notifications</h1>
          <p className="mt-1 text-sm text-neutral-500 flex items-center gap-2">
            <span>{unreadCount} unread</span>
            <span className="inline-flex items-center gap-1 text-xs">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-success-500' : 'bg-neutral-400'}`} />
              {connected ? 'Live updates connected' : 'Offline / reconnecting'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              className="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />
            Unread only
          </label>
          {unreadCount > 0 && (
            <button type="button" className="btn-secondary btn-sm" onClick={handleMarkAll}>
              <CheckIcon className="w-4 h-4" />
              Mark all read
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-3" aria-label="Notification list">
          {error && (
            <div className="card p-4 border-danger-200 bg-danger-50 text-sm text-danger-700" role="alert">
              {error}
            </div>
          )}
          {loading ? (
            <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
          ) : items.length === 0 ? (
            <div className="card empty-state">
              <BellIcon className="empty-state-icon" />
              <h2 className="empty-state-title">You&apos;re all caught up</h2>
              <p className="empty-state-description">No notifications to display right now.</p>
            </div>
          ) : (
            items.map((n) => (
              <article
                key={n.id}
                className={`card p-4 flex items-start justify-between gap-4 ${n.read ? 'opacity-80' : 'border-l-4 border-primary-500'}`}
              >
                <div className="min-w-0">
                  <Link
                    to={n.link || '/dashboard'}
                    onClick={() => { if (!n.read) dispatch(markNotificationRead(n.id)); }}
                    className="text-sm font-semibold text-neutral-900 hover:text-primary-600"
                  >
                    {n.title}
                  </Link>
                  <p className="text-sm text-neutral-600 mt-0.5">{n.message}</p>
                  <p className="text-xs text-neutral-400 mt-1">
                    {format(new Date(n.createdAt), 'MMM d, HH:mm')}
                  </p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    className="btn-outline btn-sm flex-shrink-0"
                    onClick={() => dispatch(markNotificationRead(n.id))}
                  >
                    Mark read
                  </button>
                )}
              </article>
            ))
          )}
        </section>

        <section className="card p-5 h-fit" aria-label="Notification preferences">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Notification Preferences</h2>
          <div className="space-y-3">
            {PREF_LABELS.map(({ key, label }) => (
              <label key={key} className="flex items-center justify-between gap-3 text-sm text-neutral-700 cursor-pointer">
                <span>{label}</span>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={Boolean(preferences[key])}
                  onChange={() => handleTogglePref(key)}
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
