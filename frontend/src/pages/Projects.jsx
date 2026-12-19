import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createProject, fetchProjects } from '../store/projectSlice';
import { fetchWorkspaces } from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { CalendarIcon, FolderIcon, PlusIcon, UsersIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

const statusBadgeMap = {
  planning: 'badge-secondary',
  active: 'badge-primary',
  on_hold: 'badge-warning',
  completed: 'badge-success',
  archived: 'badge-secondary'
};

export default function Projects() {
  const dispatch = useAppDispatch();
  const { workspaces, activeWorkspaceId } = useAppSelector((state) => state.workspaces);
  const { projects, loading, error } = useAppSelector((state) => state.projects);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const canManageProjects = activeWorkspace && ['admin', 'manager'].includes(activeWorkspace.role);

  const [includeArchived, setIncludeArchived] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState('active');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (workspaces.length === 0) {
      dispatch(fetchWorkspaces());
    }
  }, [dispatch, workspaces.length]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    dispatch(fetchProjects({ workspaceId: activeWorkspaceId, includeArchived }));
  }, [dispatch, activeWorkspaceId, includeArchived]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim() || !activeWorkspaceId) return;
    setCreating(true);
    try {
      await dispatch(createProject({
        workspaceId: activeWorkspaceId,
        data: {
          name: name.trim(),
          description: description.trim(),
          status,
          deadline: deadline || null
        }
      })).unwrap();
      setName('');
      setDescription('');
      setDeadline('');
      setStatus('active');
      setShowCreate(false);
      toast.success('Project created');
    } catch (err) {
      toast.error(err?.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Projects</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {activeWorkspace ? `Workspace: ${activeWorkspace.name}` : 'Select a workspace to view projects.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              className="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            Show archived
          </label>
          {canManageProjects && (
            <button type="button" className="btn-primary" onClick={() => setShowCreate(!showCreate)}>
              <PlusIcon className="w-5 h-5" />
              New Project
            </button>
          )}
        </div>
      </header>

      {showCreate && canManageProjects && (
        <section className="card p-6" aria-label="Create project">
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">Create Project</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label htmlFor="project-name" className="label label-required">Name</label>
                <input
                  id="project-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="project-status" className="label">Status</label>
                <select
                  id="project-status"
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="project-description" className="label">Description</label>
              <textarea
                id="project-description"
                className="textarea"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
              />
            </div>
            <div className="form-group sm:max-w-xs">
              <label htmlFor="project-deadline" className="label">Deadline (Optional)</label>
              <input
                id="project-deadline"
                type="date"
                className="input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div className="error-state card" role="alert">
          <h2 className="error-state-title">Unable to load projects</h2>
          <p className="error-state-description">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
      ) : projects.length === 0 ? (
        <div className="card empty-state">
          <FolderIcon className="empty-state-icon" />
          <h2 className="empty-state-title">No projects yet</h2>
          <p className="empty-state-description">
            {canManageProjects
              ? 'Create a project to organize tasks and track team progress.'
              : 'No projects have been added to this workspace yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}`} className="card-interactive p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-neutral-900 truncate">{project.name}</h2>
                <span className={statusBadgeMap[project.status] || 'badge-secondary'}>
                  {project.status.replace('_', ' ')}
                </span>
              </div>
              {project.description && (
                <p className="text-sm text-neutral-600 line-clamp-2">{project.description}</p>
              )}
              <div>
                <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
                  <span>Progress ({project.stats?.completedTasks || 0}/{project.stats?.totalTasks || 0} tasks)</span>
                  <span className="font-medium text-neutral-800">{project.stats?.progress || 0}%</span>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 rounded-full transition-all"
                    style={{ width: `${project.stats?.progress || 0}%` }}
                  />
                </div>
              </div>
              <div className="mt-auto pt-2 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <UsersIcon className="w-4 h-4" />
                  {project.members?.length || 0} member{(project.members?.length || 0) === 1 ? '' : 's'}
                </span>
                {project.deadline && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarIcon className="w-4 h-4" />
                    {format(new Date(project.deadline), 'MMM d, yyyy')}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
