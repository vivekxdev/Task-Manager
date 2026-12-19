import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  archiveWorkspace,
  createWorkspace,
  fetchWorkspaces,
  setActiveWorkspace,
  setDefaultWorkspace,
  updateWorkspace
} from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { BuildingOffice2Icon, CheckCircleIcon, PlusIcon, StarIcon, TrashIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { CardSkeleton, EmptyState, ErrorState } from '../components/ui/Feedback';
import ConfirmDialog from '../components/ui/ConfirmDialog';

export default function Workspaces() {
  const dispatch = useAppDispatch();
  const { workspaces, activeWorkspaceId, loading, error } = useAppSelector((state) => state.workspaces);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (workspaces.length === 0) {
      dispatch(fetchWorkspaces());
    }
  }, [dispatch, workspaces.length]);

  useEffect(() => {
    if (activeWorkspace) {
      setEditName(activeWorkspace.name);
      setEditDescription(activeWorkspace.description || '');
    }
  }, [activeWorkspace]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return toast.error('Workspace name is required');
    setCreating(true);
    try {
      await dispatch(createWorkspace({ name: newName.trim(), description: newDescription.trim() })).unwrap();
      setNewName('');
      setNewDescription('');
      toast.success('Workspace created');
    } catch (err) {
      toast.error(err?.message || 'Failed to create workspace');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!activeWorkspace || !editName.trim()) return;
    setSaving(true);
    try {
      await dispatch(updateWorkspace({
        id: activeWorkspace.id,
        data: { name: editName.trim(), description: editDescription.trim() }
      })).unwrap();
      toast.success('Workspace updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update workspace');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await dispatch(setDefaultWorkspace(id)).unwrap();
      toast.success('Default workspace updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to set default workspace');
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await dispatch(archiveWorkspace(archiveTarget.id)).unwrap();
      toast.success('Workspace archived');
      setArchiveTarget(null);
    } catch (err) {
      toast.error(err?.message || 'Failed to archive workspace');
    } finally {
      setArchiving(false);
    }
  };

  if (loading && workspaces.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4"><CardSkeleton lines={3} /><CardSkeleton lines={3} /></div>
          <CardSkeleton lines={5} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspaces"
        subtitle="Create, switch, and configure your team and personal workspaces."
      />

      {error && (
        <div className="card">
          <ErrorState
            title="Workspace error"
            description={error}
            onRetry={() => dispatch(fetchWorkspaces())}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4" aria-label="Your workspaces">
          {workspaces.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={BuildingOffice2Icon}
                title="No workspaces yet"
                description="Create your first workspace to collaborate on projects and tasks."
              />
            </div>
          ) : (
            workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspaceId;
              return (
                <article
                  key={ws.id}
                  className={`card p-5 transition-all ${isActive ? 'ring-2 ring-primary-500/80 border-primary-300' : 'hover:border-neutral-300'}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-sm ${
                        isActive ? 'bg-primary-600 text-white' : 'bg-neutral-100 text-neutral-600'
                      }`}>
                        {ws.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-neutral-900 truncate">{ws.name}</h2>
                          <span className="badge-primary badge-sm capitalize">{ws.role}</span>
                          {ws.isPersonal && <span className="badge-secondary badge-sm">Personal</span>}
                          {ws.isDefault && <span className="badge-success badge-sm">Default</span>}
                          {isActive && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-700">
                              <CheckCircleIcon className="w-3.5 h-3.5" />
                              Active
                            </span>
                          )}
                        </div>
                        {ws.description && (
                          <p className="mt-1 text-sm text-neutral-500 line-clamp-2">{ws.description}</p>
                        )}
                        <p className="mt-2 text-xs text-neutral-400 tabular-nums">
                          {ws.memberCount} member{ws.memberCount === 1 ? '' : 's'} · {ws.projectCount} project{ws.projectCount === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => {
                            dispatch(setActiveWorkspace(ws.id));
                            toast.success(`Switched to ${ws.name}`);
                          }}
                        >
                          Switch
                        </button>
                      )}
                      {!ws.isDefault && (
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => handleSetDefault(ws.id)}
                        >
                          <StarIcon className="w-4 h-4" />
                          Set Default
                        </button>
                      )}
                      {ws.role === 'admin' && !ws.isPersonal && (
                        <button
                          type="button"
                          className="btn-danger-outline btn-sm"
                          onClick={() => setArchiveTarget(ws)}
                          aria-label={`Archive ${ws.name}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                          Archive
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <div className="space-y-6">
          <section className="card p-5" aria-label="Create workspace">
            <h2 className="text-base font-semibold text-neutral-900 mb-4 flex items-center gap-2">
              <PlusIcon className="w-5 h-5 text-primary-600" />
              New Workspace
            </h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="form-group">
                <label htmlFor="new-ws-name" className="label label-required">Name</label>
                <input
                  id="new-ws-name"
                  className="input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={80}
                  required
                  placeholder="e.g. Product Team"
                />
              </div>
              <div className="form-group">
                <label htmlFor="new-ws-desc" className="label">Description</label>
                <textarea
                  id="new-ws-desc"
                  className="textarea"
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  maxLength={500}
                  placeholder="What is this workspace for?"
                />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={creating}>
                {creating ? 'Creating...' : 'Create Workspace'}
              </button>
            </form>
          </section>

          {activeWorkspace && activeWorkspace.role === 'admin' && (
            <section className="card p-5" aria-label="Workspace settings">
              <h2 className="text-base font-semibold text-neutral-900 mb-4">Active Workspace Settings</h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="form-group">
                  <label htmlFor="edit-ws-name" className="label label-required">Name</label>
                  <input
                    id="edit-ws-name"
                    className="input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-ws-desc" className="label">Description</label>
                  <textarea
                    id="edit-ws-desc"
                    className="textarea"
                    rows={2}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    maxLength={500}
                  />
                </div>
                <button type="submit" className="btn-primary w-full" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive workspace"
        description={archiveTarget ? `Archive "${archiveTarget.name}"? Pending invitations will be revoked and members will lose access.` : ''}
        confirmLabel="Archive"
        loading={archiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}
