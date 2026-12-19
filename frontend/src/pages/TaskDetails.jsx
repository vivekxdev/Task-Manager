import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { clearCurrentTask, createTask, deleteTask, fetchTask, updateTask } from '../store/taskSlice';
import api from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  BellIcon,
  CalendarIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ClockIcon,
  PaperClipIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UserIcon
} from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { PriorityBadge, StatusBadge, UserAvatar } from '../components/ui/Badges';
import { CardSkeleton, ErrorState } from '../components/ui/Feedback';
import ConfirmDialog from '../components/ui/ConfirmDialog';

export default function TaskDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { currentTask, currentTaskLoading, currentTaskError } = useAppSelector((state) => state.tasks);
  const { members } = useAppSelector((state) => state.workspaces);

  const [subtasks, setSubtasks] = useState([]);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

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

  const handleToggleSubtask = async (subtask) => {
    const nextStatus = subtask.status === 'completed' ? 'todo' : 'completed';
    try {
      const res = await dispatch(updateTask({ id: subtask._id, data: { status: nextStatus } })).unwrap();
      setSubtasks((prev) => prev.map((s) => (s._id === subtask._id ? res.data : s)));
      toast.success(nextStatus === 'completed' ? 'Subtask completed' : 'Subtask reopened');
    } catch (err) {
      toast.error(err?.message || 'Failed to update subtask');
    }
  };

  const handleDeleteTask = async () => {
    setDeletingTask(true);
    try {
      await dispatch(deleteTask(id)).unwrap();
      toast.success('Task deleted');
      navigate('/tasks');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete task');
    } finally {
      setDeletingTask(false);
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
      toast.success('Comment posted');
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
    setUploadingAttachment(true);
    try {
      const sigRes = await api.post(`/tasks/${id}/attachments/signature`);
      const sig = sigRes.data?.data;
      if (!sig?.signature || !sig?.cloudName) {
        setAttachmentNotice('Cloudinary upload signature generated. Complete the direct file upload to attach files.');
        return;
      }
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,.pdf,.doc,.docx,.txt,.csv,.zip';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
          toast.error('File must be 10 MB or smaller');
          return;
        }
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('api_key', sig.apiKey);
          formData.append('timestamp', String(sig.timestamp));
          formData.append('signature', sig.signature);
          formData.append('folder', sig.folder);
          const uploadRes = await fetch(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/auto/upload`,
            { method: 'POST', body: formData }
          );
          if (!uploadRes.ok) throw new Error('Cloudinary upload failed');
          const uploaded = await uploadRes.json();
          await api.post(`/tasks/${id}/attachments`, {
            publicId: uploaded.public_id,
            url: uploaded.secure_url,
            originalName: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size
          });
          dispatch(fetchTask(id));
          toast.success('Attachment uploaded');
        } catch (err) {
          toast.error(err?.response?.data?.message || err?.message || 'Upload failed');
        }
      };
      input.click();
    } catch (err) {
      setAttachmentNotice(err?.response?.data?.message || 'File upload is currently unavailable.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    try {
      await api.delete(`/tasks/${id}/attachments/${attachmentId}`);
      dispatch(fetchTask(id));
      toast.success('Attachment removed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to remove attachment');
    }
  };

  if (currentTaskLoading && !currentTask) {
    return (
      <div className="space-y-6">
        <CardSkeleton lines={3} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6"><CardSkeleton lines={4} /><CardSkeleton lines={4} /></div>
          <div className="space-y-6"><CardSkeleton lines={3} /><CardSkeleton lines={4} /></div>
        </div>
      </div>
    );
  }

  if (currentTaskError || !currentTask) {
    return (
      <div className="card">
        <ErrorState
          title="Unable to load task"
          description={currentTaskError || 'Task not found'}
          action={<Link to="/tasks" className="btn-primary btn-sm">Back to Tasks</Link>}
        />
      </div>
    );
  }

  const completedSubtasks = subtasks.filter((s) => s.status === 'completed').length;
  const assigneeMember = members.find((m) => m.userId === currentTask.assignee) || null;
  const isOverdue = currentTask.dueDate && new Date(currentTask.dueDate) < new Date() && currentTask.status !== 'completed';

  return (
    <div className="space-y-6">
      <PageHeader
        title={currentTask.title}
        backTo="/tasks"
        backLabel="Back to tasks"
        badge={(
          <>
            <StatusBadge status={currentTask.status} />
            <PriorityBadge priority={currentTask.priority} />
          </>
        )}
        actions={(
          <>
            <select
              aria-label="Task status"
              className="select input-sm w-36 bg-white"
              value={currentTask.status}
              onChange={(e) => handleQuickStatus(e.target.value)}
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
            <Link to={`/tasks/${currentTask._id}/edit`} className="btn-outline btn-sm bg-white">
              <PencilIcon className="w-4 h-4" />
              Edit
            </Link>
            <button type="button" className="btn-danger-outline btn-sm" onClick={() => setConfirmDeleteOpen(true)}>
              <TrashIcon className="w-4 h-4" />
              Delete
            </button>
          </>
        )}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <section className="card p-6 space-y-4" aria-label="Task description">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">Description</h2>
            <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap">{currentTask.description}</p>
            {Array.isArray(currentTask.labels) && currentTask.labels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {currentTask.labels.map((lbl) => (
                  <span key={lbl} className="badge-outline-secondary badge-sm">#{lbl}</span>
                ))}
              </div>
            )}
          </section>

          {/* Subtasks */}
          <section className="card p-6 space-y-4" aria-label="Subtasks">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-neutral-900">
                Subtasks ({subtasks.length})
              </h2>
              {subtasks.length > 0 && (
                <span className="text-xs font-medium text-neutral-500 tabular-nums">
                  {completedSubtasks}/{subtasks.length} done
                </span>
              )}
            </div>
            {subtasks.length > 0 && (
              <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-success-500 rounded-full transition-all"
                  style={{ width: `${Math.round((completedSubtasks / subtasks.length) * 100)}%` }}
                />
              </div>
            )}
            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <input
                className="input input-sm flex-1"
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
              <p className="text-sm text-neutral-400 py-2">No subtasks yet. Break this task into smaller steps.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {subtasks.map((st) => (
                  <li key={st._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSubtask(st)}
                        aria-label={`Mark ${st.title} as ${st.status === 'completed' ? 'incomplete' : 'completed'}`}
                        className={`flex-shrink-0 transition-colors ${st.status === 'completed' ? 'text-success-600' : 'text-neutral-300 hover:text-primary-600'}`}
                      >
                        <CheckCircleIcon className="w-5 h-5" />
                      </button>
                      <Link
                        to={`/tasks/${st._id}`}
                        className={`text-sm font-medium truncate hover:text-primary-600 ${
                          st.status === 'completed' ? 'line-through text-neutral-400' : 'text-neutral-800'
                        }`}
                      >
                        {st.title}
                      </Link>
                    </div>
                    <StatusBadge status={st.status} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Comments */}
          <section className="card p-6 space-y-4" aria-label="Comments">
            <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <ChatBubbleLeftRightIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
              Comments ({comments.length})
            </h2>
            <form onSubmit={handleAddComment} className="space-y-2.5">
              <textarea
                className="textarea"
                rows={3}
                placeholder="Write a comment or share an update..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={2000}
                aria-label="Comment content"
              />
              <div className="flex justify-end">
                <button type="submit" className="btn-primary btn-sm" disabled={postingComment || !commentText.trim()}>
                  {postingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>
            {comments.length === 0 ? (
              <p className="text-sm text-neutral-400 py-2">No comments yet. Start the discussion.</p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {comments.map((comment) => (
                  <div key={comment.id} className="py-3.5 flex items-start gap-3">
                    <UserAvatar name={comment.author?.name || 'User'} size="sm" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-neutral-900">{comment.author?.name || 'User'}</span>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span>{format(new Date(comment.createdAt), 'MMM d, HH:mm')}</span>
                          {comment.author?.id === user?.id && (
                            <button
                              type="button"
                              className="text-danger-600 hover:underline font-medium"
                              onClick={() => handleDeleteComment(comment.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">{comment.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar Metadata */}
        <div className="space-y-6">
          <section className="card p-5 space-y-4" aria-label="Task details sidebar">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">Properties</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-neutral-400" />
                  Due date
                </dt>
                <dd className={`font-medium ${isOverdue ? 'text-danger-600' : 'text-neutral-900'}`}>
                  {currentTask.dueDate ? (
                    <>
                      {format(new Date(currentTask.dueDate), 'MMM d, yyyy')}
                      {isOverdue && ' (Overdue)'}
                    </>
                  ) : (
                    <span className="text-neutral-400 font-normal">None</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                  <UserIcon className="w-4 h-4 text-neutral-400" />
                  Assignee
                </dt>
                <dd className="font-medium text-neutral-900">
                  {assigneeMember ? assigneeMember.name : (currentTask.assignee ? 'Assigned member' : <span className="text-neutral-400 font-normal">Unassigned</span>)}
                </dd>
              </div>
              {currentTask.reminderAt && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                    <BellIcon className="w-4 h-4 text-neutral-400" />
                    Reminder
                  </dt>
                  <dd className="font-medium text-neutral-900">
                    {format(new Date(currentTask.reminderAt), 'MMM d, HH:mm')}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100 text-xs">
                <dt className="text-neutral-400 inline-flex items-center gap-1">
                  <ClockIcon className="w-3.5 h-3.5" />
                  Updated
                </dt>
                <dd className="text-neutral-600">{format(new Date(currentTask.updatedAt), 'MMM d, yyyy')}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-5 space-y-3" aria-label="Attachments">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                <PaperClipIcon className="w-4 h-4 text-primary-600" />
                Attachments ({currentTask.attachments?.length || 0})
              </h2>
              <button type="button" className="btn-outline btn-sm" onClick={handleRequestAttachmentUpload} disabled={uploadingAttachment}>
                {uploadingAttachment ? 'Preparing...' : 'Upload'}
              </button>
            </div>
            {attachmentNotice && (
              <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-lg p-2.5 leading-relaxed">
                {attachmentNotice}
              </p>
            )}
            {(currentTask.attachments || []).length === 0 ? (
              <p className="text-xs text-neutral-400">No attachments yet.</p>
            ) : (
              <ul className="space-y-2">
                {currentTask.attachments.map((att) => (
                  <li key={att._id} className="text-sm flex items-center justify-between gap-2">
                    <a href={att.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-primary-600 hover:underline min-w-0 truncate">
                      <PaperClipIcon className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                      <span className="truncate">{att.originalName}</span>
                    </a>
                    <button
                      type="button"
                      className="text-xs text-danger-600 hover:underline flex-shrink-0"
                      onClick={() => handleDeleteAttachment(att._id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 space-y-3" aria-label="Activity history">
            <h2 className="text-sm font-semibold text-neutral-900">Activity History</h2>
            {activities.length === 0 ? (
              <p className="text-xs text-neutral-400">No activity recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {activities.map((item) => (
                  <li key={item.id} className="text-xs text-neutral-600 border-l-2 border-primary-200 pl-3 py-0.5 space-y-0.5">
                    <p className="text-neutral-800 font-medium">{item.details || item.action.replace('_', ' ')}</p>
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

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete task"
        description={`Are you sure you want to delete "${currentTask.title}"? Comments and activity logs will also be removed.`}
        confirmLabel="Delete"
        loading={deletingTask}
        onConfirm={handleDeleteTask}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
