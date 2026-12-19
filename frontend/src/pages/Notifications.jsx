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
import PageHeader from '../components/ui/PageHeader';
import { CardSkeleton, EmptyState, ErrorState } from '../components/ui/Feedback';

const PREF_LABELS = [
  { key: 'inApp', label: 'Enable in-app notifications', desc: 'Show alerts inside TaskFlow Pro.' },
  { key: 'taskAssigned', label: 'Task assignments', desc: 'When someone assigns a task to you.' },
  { key: 'taskComments', label: 'Task comments & mentions', desc: 'New replies on tasks you follow.' },
  { key: 'taskStatusChanges', label: 'Task status & project updates', desc: 'When work moves forward.' },
  { key: 'invitations', label: 'Workspace invitations', desc: 'When you are invited to join a team.' }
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
      <PageHeader
        title="Notifications"
        subtitle={(
          <span className="inline-flex flex-wrap items-center gap-3">
            <span className="tabular-nums font-medium text-neutral-700">{unreadCount} unread</span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full ${
              connected ? 'bg-success-50 text-success-700' : 'bg-neutral-100 text-neutral-500'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-success-500' : 'bg-neutral-400'}`} />
              {connected ? 'Live updates connected' : 'Offline / reconnecting'}
            </span>
          </span>
        )}
        actions={(
          <>
            <label className="inline-flex items-center gap-2 text-sm text-neutral-600 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                className="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
              />
              Unread only
            </label>
            {unreadCount > 0 && (
              <button type="button" className="btn-outline btn-sm bg-white" onClick={handleMarkAll}>
                <CheckIcon className="w-4 h-4" />
                Mark all read
              </button>
            )}
          </>
        )}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-3" aria-label="Notification list">
          {error && (
            <div className="card">
              <ErrorState
                title="Unable to load notifications"
                description={error}
                onRetry={() => dispatch(fetchNotifications(unreadOnly))}
              />
            </div>
          )}
          {loading ? (
            <div className="space-y-3"><CardSkeleton lines={2} /><CardSkeleton lines={2} /><CardSkeleton lines={2} /></div>
          ) : items.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={BellIcon}
                title="You're all caught up"
                description={unreadOnly ? 'No unread notifications right now.' : 'No notifications to display right now.'}
              />
            </div>
          ) : (
            items.map((n) => (
              <article
                key={n.id}
                className={`card p-4 sm:p-5 flex items-start justify-between gap-4 transition-all ${
                  n.read ? 'opacity-80' : 'border-l-4 border-l-primary-500 bg-white'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${n.read ? 'bg-neutral-200' : 'bg-primary-600'}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <Link
                      to={n.link || '/dashboard'}
                      onClick={() => { if (!n.read) dispatch(markNotificationRead(n.id)); }}
                      className="text-sm font-semibold text-neutral-900 hover:text-primary-600 transition-colors"
                    >
                      {n.title}
                    </Link>
                    <p className="text-sm text-neutral-600 mt-0.5 leading-relaxed">{n.message}</p>
                    <p className="text-xs text-neutral-400 mt-1.5">
                      {format(new Date(n.createdAt), 'MMM d, HH:mm')}
                    </p>
                  </div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    className="btn-outline btn-sm flex-shrink-0 bg-white"
                    onClick={() => dispatch(markNotificationRead(n.id))}
                  >
                    Mark read
                  </button>
                )}
              </article>
            ))
          )}
        </section>

        <section className="card p-5 h-fit lg:sticky lg:top-24" aria-label="Notification preferences">
          <h2 className="text-base font-semibold text-neutral-900 mb-1">Notification Preferences</h2>
          <p className="text-xs text-neutral-500 mb-4">Changes are saved automatically.</p>
          <div className="divide-y divide-neutral-100">
            {PREF_LABELS.map(({ key, label, desc }) => (
              <div key={key} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <label htmlFor={`notif-pref-${key}`} className="block text-sm font-medium text-neutral-800 cursor-pointer">
                    {label}
                  </label>
                  <p id={`notif-pref-${key}-desc`} className="block text-xs text-neutral-400 mt-0.5">{desc}</p>
                </div>
                <input
                  id={`notif-pref-${key}`}
                  type="checkbox"
                  className="checkbox mt-0.5 flex-shrink-0"
                  aria-describedby={`notif-pref-${key}-desc`}
                  checked={Boolean(preferences[key])}
                  onChange={() => handleTogglePref(key)}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
