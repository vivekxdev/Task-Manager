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
import { BuildingOffice2Icon, PlusIcon, StarIcon, TrashIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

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

  const handleArchive = async (workspace) => {
    if (!window.confirm(`Archive "${workspace.name}"? Pending invitations will be revoked.`)) return;
    try {
      await dispatch(archiveWorkspace(workspace.id)).unwrap();
      toast.success('Workspace archived');
    } catch (err) {
      toast.error(err?.message || 'Failed to archive workspace');
    }
  };

  if (loading && workspaces.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Workspaces</h1>
        <p className="mt-1 text-sm text-neutral-500">Create, switch, and configure your workspaces.</p>
      </header>

      {error && (
        <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4" aria-label="Your workspaces">
          {workspaces.length === 0 ? (
            <div className="card empty-state">
              <BuildingOffice2Icon className="empty-state-icon" />
              <h2 className="empty-state-title">No workspaces yet</h2>
              <p className="empty-state-description">Create your first workspace to collaborate on projects.</p>
            </div>
          ) : (
            workspaces.map((ws) => (
              <div
                key={ws.id}
                className={`card p-5 transition-shadow ${ws.id === activeWorkspaceId ? 'ring-2 ring-primary-500' : ''}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-neutral-900 truncate">{ws.name}</h2>
                      <span className="badge-primary capitalize">{ws.role}</span>
                      {ws.isPersonal && <span className="badge-secondary">Personal</span>}
                      {ws.isDefault && <span className="badge-success">Default</span>}
                    </div>
                    {ws.description && (
                      <p className="mt-1 text-sm text-neutral-600">{ws.description}</p>
                    )}
                    <p className="mt-2 text-xs text-neutral-500">
                      {ws.memberCount} member{ws.memberCount === 1 ? '' : 's'} · {ws.projectCount} project{ws.projectCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ws.id !== activeWorkspaceId && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => dispatch(setActiveWorkspace(ws.id))}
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
                        onClick={() => handleArchive(ws)}
                        aria-label={`Archive ${ws.name}`}
                      >
                        <TrashIcon className="w-4 h-4" />
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        <div className="space-y-6">
          <section className="card p-5" aria-label="Create workspace">
            <h2 className="text-lg font-semibold text-neutral-900 mb-4 flex items-center gap-2">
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
                />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={creating}>
                {creating ? 'Creating...' : 'Create Workspace'}
              </button>
            </form>
          </section>

          {activeWorkspace && activeWorkspace.role === 'admin' && (
            <section className="card p-5" aria-label="Workspace settings">
              <h2 className="text-lg font-semibold text-neutral-900 mb-4">Active Workspace Settings</h2>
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
    </div>
  );
}
