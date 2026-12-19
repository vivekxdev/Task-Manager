import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createProject, fetchProjects } from '../store/projectSlice';
import { fetchWorkspaces } from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { CalendarIcon, FolderIcon, PlusIcon, UsersIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { EmptyState, ErrorState, TaskGridSkeleton } from '../components/ui/Feedback';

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
      <PageHeader
        title="Projects"
        subtitle={activeWorkspace ? `Workspace: ${activeWorkspace.name}` : 'Select a workspace to view projects.'}
        actions={(
          <>
            <label className="inline-flex items-center gap-2 text-sm text-neutral-600 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                className="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
              />
              Show archived
            </label>
            {canManageProjects && (
              <button type="button" className="btn-primary btn-sm sm:btn" onClick={() => setShowCreate(!showCreate)}>
                <PlusIcon className="w-4 h-4" />
                New Project
              </button>
            )}
          </>
        )}
      />

      {showCreate && canManageProjects && (
        <section className="card p-6 animate-slide-down" aria-label="Create project">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Create Project</h2>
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
                  placeholder="e.g. Q2 Mobile Launch"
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
                placeholder="Goals, deliverables, and scope..."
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
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button type="button" className="btn-outline btn-sm" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary btn-sm" disabled={creating}>
                {creating ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div className="card">
          <ErrorState
            title="Unable to load projects"
            description={error}
            onRetry={() => activeWorkspaceId && dispatch(fetchProjects({ workspaceId: activeWorkspaceId, includeArchived }))}
          />
        </div>
      )}

      {loading ? (
        <TaskGridSkeleton count={6} />
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderIcon}
            title="No projects yet"
            description={
              canManageProjects
                ? 'Create a project to organize tasks and track team progress.'
                : 'No projects have been added to this workspace yet.'
            }
            action={canManageProjects && (
              <button type="button" className="btn-primary btn-sm" onClick={() => setShowCreate(true)}>
                <PlusIcon className="w-4 h-4" />
                Create First Project
              </button>
            )}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => {
            const progress = project.stats?.progress || 0;
            return (
              <Link key={project.id} to={`/projects/${project.id}`} className="card-interactive p-5 flex flex-col gap-3.5 group">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-neutral-900 truncate group-hover:text-primary-600 transition-colors">
                    {project.name}
                  </h2>
                  <StatusBadge status={project.status} size="sm" />
                </div>
                {project.description && (
                  <p className="text-sm text-neutral-500 line-clamp-2 flex-1">{project.description}</p>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500 tabular-nums">
                      Progress ({project.stats?.completedTasks || 0}/{project.stats?.totalTasks || 0} tasks)
                    </span>
                    <span className="font-semibold text-neutral-900 tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${progress === 100 ? 'bg-success-500' : 'bg-primary-600'}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
                <div className="mt-auto pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1.5">
                    <UsersIcon className="w-4 h-4 text-neutral-400" />
                    {project.members?.length || 0} member{(project.members?.length || 0) === 1 ? '' : 's'}
                  </span>
                  {project.deadline && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarIcon className="w-4 h-4 text-neutral-400" />
                      {format(new Date(project.deadline), 'MMM d, yyyy')}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
