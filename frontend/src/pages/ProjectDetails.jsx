import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  archiveProject,
  clearCurrentProject,
  fetchProject,
  updateProject
} from '../store/projectSlice';
import { fetchMembers, fetchWorkspaces } from '../store/workspaceSlice';
import { fetchTasks } from '../store/taskSlice';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';
import TaskCard from '../components/TaskCard';

export default function ProjectDetails() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const { workspaces, activeWorkspaceId, members } = useAppSelector((state) => state.workspaces);
  const { currentProject, detailLoading, detailError } = useAppSelector((state) => state.projects);
  const { tasks, loading: tasksLoading } = useAppSelector((state) => state.tasks);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const canManage = activeWorkspace && ['admin', 'manager'].includes(activeWorkspace.role);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('active');
  const [deadline, setDeadline] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (workspaces.length === 0) {
      dispatch(fetchWorkspaces());
    }
  }, [dispatch, workspaces.length]);

  useEffect(() => {
    if (!activeWorkspaceId || !projectId) return;
    dispatch(fetchProject({ workspaceId: activeWorkspaceId, projectId }));
    dispatch(fetchMembers(activeWorkspaceId));
    dispatch(fetchTasks({ workspace: activeWorkspaceId, project: projectId, limit: 50 }));
    return () => {
      dispatch(clearCurrentProject());
    };
  }, [dispatch, activeWorkspaceId, projectId]);

  useEffect(() => {
    if (!currentProject) return;
    setName(currentProject.name);
    setDescription(currentProject.description || '');
    setStatus(currentProject.status);
    setDeadline(currentProject.deadline ? new Date(currentProject.deadline).toISOString().split('T')[0] : '');
    setSelectedMembers((currentProject.members || []).map((m) => (typeof m === 'object' ? m.id : m)));
  }, [currentProject]);

  const toggleMember = (userId) => {
    setSelectedMembers((prev) => (
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    ));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await dispatch(updateProject({
        workspaceId: activeWorkspaceId,
        projectId,
        data: {
          name: name.trim(),
          description: description.trim(),
          status,
          deadline: deadline || null,
          members: selectedMembers
        }
      })).unwrap();
      setEditing(false);
      toast.success('Project updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update project');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!window.confirm(`Archive "${currentProject?.name}"?`)) return;
    try {
      await dispatch(archiveProject({ workspaceId: activeWorkspaceId, projectId })).unwrap();
      toast.success('Project archived');
      navigate('/projects');
    } catch (err) {
      toast.error(err?.message || 'Failed to archive project');
    }
  };

  if (detailLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>;
  }

  if (detailError || !currentProject) {
    return (
      <div className="error-state card" role="alert">
        <h1 className="error-state-title">Unable to load project</h1>
        <p className="error-state-description">{detailError || 'Project not found'}</p>
        <Link to="/projects" className="btn-primary">Back to Projects</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-neutral-900">{currentProject.name}</h1>
            <span className="badge-primary capitalize">{currentProject.status.replace('_', ' ')}</span>
          </div>
          {currentProject.description && (
            <p className="mt-1 text-sm text-neutral-600 max-w-2xl">{currentProject.description}</p>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            Progress: {currentProject.stats?.progress || 0}% ({currentProject.stats?.completedTasks || 0}/{currentProject.stats?.totalTasks || 0} completed)
            {currentProject.deadline && ` · Due ${format(new Date(currentProject.deadline), 'MMM d, yyyy')}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/tasks/new?project=${currentProject.id}`} className="btn-primary btn-sm">
            <PlusIcon className="w-4 h-4" />
            Add Task
          </Link>
          {canManage && (
            <>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(!editing)}>
                {editing ? 'Cancel Edit' : 'Edit Project'}
              </button>
              {!currentProject.isArchived && (
                <button type="button" className="btn-danger-outline btn-sm" onClick={handleArchive}>
                  <TrashIcon className="w-4 h-4" />
                  Archive
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {editing && canManage && (
        <section className="card p-6" aria-label="Edit project">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label htmlFor="edit-proj-name" className="label label-required">Name</label>
                <input id="edit-proj-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label htmlFor="edit-proj-status" className="label">Status</label>
                <select id="edit-proj-status" className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="edit-proj-desc" className="label">Description</label>
              <textarea id="edit-proj-desc" className="textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="form-group sm:max-w-xs">
              <label htmlFor="edit-proj-deadline" className="label">Deadline</label>
              <input id="edit-proj-deadline" type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <fieldset className="space-y-2">
              <legend className="label">Assigned Members</legend>
              <div className="flex flex-wrap gap-3">
                {members.map((member) => (
                  <label key={member.userId} className="inline-flex items-center gap-2 text-sm text-neutral-700">
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={selectedMembers.includes(member.userId)}
                      onChange={() => toggleMember(member.userId)}
                    />
                    {member.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4" aria-label="Project tasks">
        <h2 className="text-lg font-semibold text-neutral-900">Tasks ({tasks.length})</h2>
        {tasksLoading ? (
          <div className="flex justify-center py-8"><LoadingSpinner /></div>
        ) : tasks.length === 0 ? (
          <div className="card empty-state">
            <h3 className="empty-state-title">No tasks in this project yet</h3>
            <p className="empty-state-description">Add a task to start tracking progress.</p>
            <Link to={`/tasks/new?project=${currentProject.id}`} className="btn-primary">
              Add First Task
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tasks.map((task) => (
              <TaskCard key={task._id} task={task} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
