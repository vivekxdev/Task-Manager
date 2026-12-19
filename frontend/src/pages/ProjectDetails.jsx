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
import { CalendarIcon, ClipboardDocumentListIcon, PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { StatusBadge, UserAvatar } from '../components/ui/Badges';
import { CardSkeleton, EmptyState, ErrorState, TaskGridSkeleton } from '../components/ui/Feedback';
import ConfirmDialog from '../components/ui/ConfirmDialog';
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
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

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

  const handleConfirmArchive = async () => {
    setArchiving(true);
    try {
      await dispatch(archiveProject({ workspaceId: activeWorkspaceId, projectId })).unwrap();
      toast.success('Project archived');
      navigate('/projects');
    } catch (err) {
      toast.error(err?.message || 'Failed to archive project');
    } finally {
      setArchiving(false);
    }
  };

  if (detailLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton lines={3} />
        <TaskGridSkeleton count={3} />
      </div>
    );
  }

  if (detailError || !currentProject) {
    return (
      <div className="card">
        <ErrorState
          title="Unable to load project"
          description={detailError || 'Project not found'}
          action={<Link to="/projects" className="btn-primary btn-sm">Back to Projects</Link>}
        />
      </div>
    );
  }

  const progress = currentProject.stats?.progress || 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={currentProject.name}
        backTo="/projects"
        backLabel="Back to projects"
        badge={<StatusBadge status={currentProject.status} />}
        subtitle={currentProject.description || undefined}
        actions={(
          <>
            <Link to={`/tasks/new?project=${currentProject.id}`} className="btn-primary btn-sm">
              <PlusIcon className="w-4 h-4" />
              Add Task
            </Link>
            {canManage && (
              <>
                <button type="button" className="btn-outline btn-sm bg-white" onClick={() => setEditing(!editing)}>
                  <PencilIcon className="w-4 h-4" />
                  {editing ? 'Cancel Edit' : 'Edit Project'}
                </button>
                {!currentProject.isArchived && (
                  <button type="button" className="btn-danger-outline btn-sm" onClick={() => setConfirmArchiveOpen(true)}>
                    <TrashIcon className="w-4 h-4" />
                    Archive
                  </button>
                )}
              </>
            )}
          </>
        )}
      />

      {/* Project Overview Strip */}
      <section className="card p-5 grid grid-cols-1 md:grid-cols-3 gap-5 items-center" aria-label="Project summary">
        <div className="space-y-1.5 md:col-span-2">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Progress: {progress}% ({currentProject.stats?.completedTasks || 0}/{currentProject.stats?.totalTasks || 0} completed)</span>
            {currentProject.deadline && (
              <span className="inline-flex items-center gap-1">
                <CalendarIcon className="w-3.5 h-3.5" />
                Due {format(new Date(currentProject.deadline), 'MMM d, yyyy')}
              </span>
            )}
          </div>
          <div className="h-2.5 bg-neutral-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progress === 100 ? 'bg-success-500' : 'bg-primary-600'}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
        <div className="flex items-center md:justify-end gap-2">
          <span className="text-xs font-medium text-neutral-500">Team:</span>
          <div className="flex -space-x-2">
            {(currentProject.members || []).slice(0, 5).map((m) => {
              const memberName = typeof m === 'object' ? m.name : 'Member';
              const memberKey = typeof m === 'object' ? m.id : m;
              return <UserAvatar key={memberKey} name={memberName} size="sm" className="ring-2 ring-white" />;
            })}
          </div>
          <span className="text-xs text-neutral-500 tabular-nums">
            {currentProject.members?.length || 0}
          </span>
        </div>
      </section>

      {editing && canManage && (
        <section className="card p-6 animate-slide-down" aria-label="Edit project">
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
                  <label key={member.userId} className="inline-flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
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
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              <button type="submit" className="btn-primary btn-sm" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4" aria-label="Project tasks">
        <h2 className="text-base font-semibold text-neutral-900">Tasks ({tasks.length})</h2>
        {tasksLoading ? (
          <TaskGridSkeleton count={3} />
        ) : tasks.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={ClipboardDocumentListIcon}
              title="No tasks in this project yet"
              description="Add a task to start tracking progress."
              action={(
                <Link to={`/tasks/new?project=${currentProject.id}`} className="btn-primary btn-sm">
                  Add First Task
                </Link>
              )}
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tasks.map((task) => (
              <TaskCard key={task._id} task={task} />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmArchiveOpen}
        title="Archive project"
        description={`Archive "${currentProject.name}"? It will be hidden unless you enable "Show archived".`}
        confirmLabel="Archive"
        loading={archiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setConfirmArchiveOpen(false)}
      />
    </div>
  );
}
