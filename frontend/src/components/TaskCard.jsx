import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PencilIcon, TrashIcon, CalendarIcon, ClockIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { useAppDispatch } from '../hooks/redux';
import { deleteTask } from '../store/taskSlice';
import { PriorityBadge, StatusBadge } from './ui/Badges';
import ConfirmDialog from './ui/ConfirmDialog';
import toast from 'react-hot-toast';

const priorityBorderMap = {
  low: 'border-l-neutral-300',
  medium: 'border-l-warning-400',
  high: 'border-l-danger-500',
  urgent: 'border-l-danger-900'
};

export default function TaskCard({ task }) {
  const dispatch = useAppDispatch();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await dispatch(deleteTask(task._id)).unwrap();
      toast.success('Task deleted successfully');
      setConfirmOpen(false);
    } catch (error) {
      toast.error(error?.message || 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'completed';

  return (
    <>
      <article className={`card-interactive p-5 border-l-4 ${priorityBorderMap[task.priority] || 'border-l-primary-500'} group flex flex-col`}>
        <div className="flex items-start justify-between gap-2 mb-2">
          <Link
            to={`/tasks/${task._id}`}
            className="font-semibold text-neutral-900 leading-snug line-clamp-2 group-hover:text-primary-600 transition-colors"
          >
            {task.title}
          </Link>
          <div className="task-card-actions flex items-center gap-0.5 flex-shrink-0">
            <Link
              to={`/tasks/${task._id}/edit`}
              onClick={(e) => e.stopPropagation()}
              className="btn-ghost btn-icon-sm text-neutral-400 hover:text-neutral-700"
              aria-label={`Edit ${task.title}`}
            >
              <PencilIcon className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setConfirmOpen(true);
              }}
              className="btn-ghost btn-icon-sm text-neutral-400 hover:text-danger-600"
              aria-label={`Delete ${task.title}`}
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-sm text-neutral-500 mb-4 line-clamp-2 flex-1">{task.description}</p>

        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <StatusBadge status={task.status} size="sm" />
          <PriorityBadge priority={task.priority} size="sm" />
        </div>

        {Array.isArray(task.labels) && task.labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {task.labels.slice(0, 4).map((label) => (
              <span key={label} className="badge-outline-secondary badge-sm">#{label}</span>
            ))}
            {task.labels.length > 4 && (
              <span className="text-[11px] text-neutral-400">+{task.labels.length - 4}</span>
            )}
          </div>
        )}

        {task.dueDate && (
          <div className="flex items-center text-xs mb-3">
            <CalendarIcon className={`w-3.5 h-3.5 mr-1.5 flex-shrink-0 ${isOverdue ? 'text-danger-500' : 'text-neutral-400'}`} aria-hidden="true" />
            <span className={isOverdue ? 'text-danger-600 font-semibold' : 'text-neutral-500'}>
              Due {format(new Date(task.dueDate), 'MMM d, yyyy')}
              {isOverdue && ' (Overdue)'}
            </span>
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 text-[11px] text-neutral-400">
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="w-3.5 h-3.5" aria-hidden="true" />
            Created {format(new Date(task.createdAt), 'MMM d, yyyy')}
          </span>
          <span>Updated {format(new Date(task.updatedAt), 'MMM d, yyyy')}</span>
        </div>
      </article>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete task"
        description={`Are you sure you want to delete "${task.title}"? This will also remove its comments and activity history.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
