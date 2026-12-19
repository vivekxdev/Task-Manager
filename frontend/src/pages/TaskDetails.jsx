import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { clearCurrentTask, createTask, deleteTask, fetchTask, updateTask } from '../store/taskSlice';
import api from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  CalendarIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  PaperClipIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon
} from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

const priorityBadgeMap = {
  low: 'badge-low',
  medium: 'badge-medium',
  high: 'badge-high',
  urgent: 'badge-urgent'
};

export default function TaskDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { currentTask, currentTaskLoading, currentTaskError } = useAppSelector((state) => state.tasks);

  const [subtasks, setSubtasks] = useState([]);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState('');

  useEffect(() => {
    dispatch(clearCurrentTask());
    dispatch(fetchTask(id));
    return () => {
      dispatch(clearCurrentTask());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!currentTask || currentTask._id !== id) return;
    let active = true;
    Promise.allSettled([
      api.get(`/tasks/${id}/subtasks`),
      api.get(`/tasks/${id}/comments`),
      api.get(`/tasks/${id}/activities`)
    ]).then(([subRes, comRes, actRes]) => {
      if (!active) return;
      if (subRes.status === 'fulfilled') setSubtasks(subRes.value.data?.data || []);
      if (comRes.status === 'fulfilled') setComments(comRes.value.data?.data || []);
      if (actRes.status === 'fulfilled') setActivities(actRes.value.data?.data || []);
    });
    return () => { active = false; };
  }, [currentTask, id]);

  const handleQuickStatus = async (status) => {
    try {
      await dispatch(updateTask({ id, data: { status } })).unwrap();
      toast.success('Status updated');
      const act = await api.get(`/tasks/${id}/activities`);
      setActivities(act.data?.data || []);
    } catch (err) {
      toast.error(err?.message || 'Failed to update status');
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await dispatch(deleteTask(id)).unwrap();
      toast.success('Task deleted');
      navigate('/tasks');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete task');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await api.post(`/tasks/${id}/comments`, { content: commentText.trim() });
      setComments((prev) => [...prev, res.data.data]);
      setCommentText('');
      const act = await api.get(`/tasks/${id}/activities`);
      setActivities(act.data?.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await api.delete(`/tasks/${id}/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast.success('Comment deleted');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete comment');
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!subtaskTitle.trim() || !currentTask) return;
    setAddingSubtask(true);
    try {
      const payload = {
        title: subtaskTitle.trim(),
        description: `Subtask of ${currentTask.title}`.slice(0, 1000),
        parentTask: currentTask._id,
        status: 'todo',
        priority: currentTask.priority
      };
      if (currentTask.workspace) payload.workspace = currentTask.workspace;
      if (currentTask.project) payload.project = currentTask.project;
      const res = await dispatch(createTask(payload)).unwrap();
      setSubtasks((prev) => [...prev, res.data]);
      setSubtaskTitle('');
      toast.success('Subtask added');
    } catch (err) {
      toast.error(err?.message || 'Failed to add subtask');
    } finally {
      setAddingSubtask(false);
    }
  };

  const handleRequestAttachmentUpload = async () => {
    setAttachmentNotice('');
    try {
      await api.post(`/tasks/${id}/attachments/signature`);
      setAttachmentNotice('Cloudinary upload signature generated. Select a file uploader integration to finalize upload.');
    } catch (err) {
      setAttachmentNotice(err?.response?.data?.message || 'File upload is currently unavailable.');
    }
  };

  if (currentTaskLoading && !currentTask) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>;
  }

  if (currentTaskError || !currentTask) {
    return (
      <div className="error-state card" role="alert">
        <h1 className="error-state-title">Unable to load task</h1>
        <p className="error-state-description">{currentTaskError || 'Task not found'}</p>
        <Link to="/tasks" className="btn-primary">Back to Tasks</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-neutral-900">{currentTask.title}</h1>
            <span className={priorityBadgeMap[currentTask.priority] || 'badge-secondary'}>
              {currentTask.priority}
            </span>
          </div>
          <p className="text-sm text-neutral-600 max-w-3xl whitespace-pre-wrap">{currentTask.description}</p>
          {Array.isArray(currentTask.labels) && currentTask.labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {currentTask.labels.map((lbl) => (
                <span key={lbl} className="badge-outline-secondary">#{lbl}</span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500">
            {currentTask.dueDate && (
              <span className="inline-flex items-center gap-1">
                <CalendarIcon className="w-4 h-4" />
                Due {format(new Date(currentTask.dueDate), 'MMM d, yyyy')}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="w-4 h-4" />
              Updated {format(new Date(currentTask.updatedAt), 'MMM d, yyyy')}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Task status"
            className="select input-sm w-36"
            value={currentTask.status}
            onChange={(e) => handleQuickStatus(e.target.value)}
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          <Link to={`/tasks/${currentTask._id}/edit`} className="btn-secondary btn-sm">
            <PencilIcon className="w-4 h-4" />
            Edit
          </Link>
          <button type="button" className="btn-danger-outline btn-sm" onClick={handleDeleteTask}>
            <TrashIcon className="w-4 h-4" />
            Delete
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="card p-5 space-y-4" aria-label="Subtasks">
            <h2 className="text-lg font-semibold text-neutral-900">Subtasks ({subtasks.length})</h2>
            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <input
                className="input flex-1"
                placeholder="Add a subtask..."
                value={subtaskTitle}
                onChange={(e) => setSubtaskTitle(e.target.value)}
                maxLength={100}
                aria-label="Subtask title"
              />
              <button type="submit" className="btn-primary btn-sm" disabled={addingSubtask}>
                <PlusIcon className="w-4 h-4" />
                Add
              </button>
            </form>
            {subtasks.length === 0 ? (
              <p className="text-sm text-neutral-500">No subtasks yet.</p>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {subtasks.map((st) => (
                  <li key={st._id} className="py-2 flex items-center justify-between gap-2">
                    <Link to={`/tasks/${st._id}`} className="text-sm font-medium text-neutral-800 hover:text-primary-600">
                      {st.title}
                    </Link>
                    <span className="badge-secondary badge-sm">{st.status.replace('_', ' ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 space-y-4" aria-label="Comments">
            <h2 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
              <ChatBubbleLeftRightIcon className="w-5 h-5 text-primary-600" />
              Comments ({comments.length})
            </h2>
            <form onSubmit={handleAddComment} className="space-y-2">
              <textarea
                className="textarea"
                rows={2}
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={2000}
                aria-label="Comment content"
              />
              <div className="flex justify-end">
                <button type="submit" className="btn-primary btn-sm" disabled={postingComment}>
                  {postingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>
            {comments.length === 0 ? (
              <p className="text-sm text-neutral-500">No comments yet.</p>
            ) : (
              <div className="divide-y divide-neutral-200">
                {comments.map((comment) => (
                  <div key={comment.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span className="font-medium text-neutral-800">{comment.author?.name || 'User'}</span>
                      <div className="flex items-center gap-2">
                        <span>{format(new Date(comment.createdAt), 'MMM d, HH:mm')}</span>
                        {comment.author?.id === user?.id && (
                          <button
                            type="button"
                            className="text-danger-600 hover:underline"
                            onClick={() => handleDeleteComment(comment.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-neutral-700 whitespace-pre-wrap">{comment.content}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5 space-y-3" aria-label="Attachments">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
                <PaperClipIcon className="w-4 h-4 text-primary-600" />
                Attachments ({currentTask.attachments?.length || 0})
              </h2>
              <button type="button" className="btn-outline btn-sm" onClick={handleRequestAttachmentUpload}>
                Upload
              </button>
            </div>
            {attachmentNotice && (
              <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded p-2">
                {attachmentNotice}
              </p>
            )}
            {(currentTask.attachments || []).length === 0 ? (
              <p className="text-sm text-neutral-500">No attachments yet.</p>
            ) : (
              <ul className="space-y-2">
                {currentTask.attachments.map((att) => (
                  <li key={att._id} className="text-sm">
                    <a href={att.url} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">
                      {att.originalName}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 space-y-3" aria-label="Activity history">
            <h2 className="text-base font-semibold text-neutral-900">Activity History</h2>
            {activities.length === 0 ? (
              <p className="text-sm text-neutral-500">No activity recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {activities.map((item) => (
                  <li key={item.id} className="text-xs text-neutral-600 border-l-2 border-primary-200 pl-3 py-0.5">
                    <p className="text-neutral-800">{item.details || item.action.replace('_', ' ')}</p>
                    <p className="text-neutral-400">
                      {item.actor?.name || 'System'} · {format(new Date(item.createdAt), 'MMM d, HH:mm')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
