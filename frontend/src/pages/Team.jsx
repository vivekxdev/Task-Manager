import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  fetchMembers,
  fetchWorkspaceInvitations,
  fetchWorkspaces,
  removeMember,
  revokeInvitation,
  sendInvitation,
  updateMemberRole
} from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { EnvelopeIcon, TrashIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';

export default function Team() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const {
    workspaces,
    activeWorkspaceId,
    members,
    workspaceInvitations,
    membersLoading,
    invitationsLoading
  } = useAppSelector((state) => state.workspaces);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const canManageInvites = activeWorkspace && ['admin', 'manager'].includes(activeWorkspace.role);
  const isAdmin = activeWorkspace?.role === 'admin';

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (workspaces.length === 0) {
      dispatch(fetchWorkspaces());
    }
  }, [dispatch, workspaces.length]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    dispatch(fetchMembers(activeWorkspaceId));
    if (canManageInvites) {
      dispatch(fetchWorkspaceInvitations(activeWorkspaceId));
    }
  }, [dispatch, activeWorkspaceId, canManageInvites]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !activeWorkspaceId) return;
    setInviting(true);
    try {
      await dispatch(sendInvitation({
        workspaceId: activeWorkspaceId,
        email: inviteEmail.trim(),
        role: isAdmin ? inviteRole : 'member'
      })).unwrap();
      setInviteEmail('');
      setInviteRole('member');
      toast.success('Invitation sent');
    } catch (err) {
      toast.error(err?.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await dispatch(updateMemberRole({ workspaceId: activeWorkspaceId, userId, role })).unwrap();
      toast.success('Member role updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update role');
    }
  };

  const handleRemove = async (member) => {
    const isSelf = member.userId === user?.id;
    const msg = isSelf
      ? `Leave "${activeWorkspace?.name}"?`
      : `Remove ${member.name} from "${activeWorkspace?.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      await dispatch(removeMember({ workspaceId: activeWorkspaceId, userId: member.userId })).unwrap();
      toast.success(isSelf ? 'You left the workspace' : 'Member removed');
      if (isSelf) dispatch(fetchWorkspaces());
    } catch (err) {
      toast.error(err?.message || 'Failed to remove member');
    }
  };

  const handleRevoke = async (invitationId) => {
    try {
      await dispatch(revokeInvitation({ workspaceId: activeWorkspaceId, invitationId })).unwrap();
      toast.success('Invitation revoked');
    } catch (err) {
      toast.error(err?.message || 'Failed to revoke invitation');
    }
  };

  if (!activeWorkspace) {
    return (
      <div className="card empty-state">
        <UserGroupIcon className="empty-state-icon" />
        <h1 className="empty-state-title">No active workspace</h1>
        <p className="empty-state-description">Select or create a workspace to manage team members.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Team Management</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Workspace: <span className="font-medium text-neutral-800">{activeWorkspace.name}</span> · Your role:{' '}
          <span className="capitalize font-medium">{activeWorkspace.role}</span>
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 card" aria-label="Workspace members">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-neutral-900">Members ({members.length})</h2>
          </div>
          {membersLoading ? (
            <div className="p-8 flex justify-center"><LoadingSpinner /></div>
          ) : (
            <div className="divide-y divide-neutral-200">
              {members.map((member) => (
                <div key={member.userId} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-neutral-900">{member.name}</span>
                      {member.isOwner && <span className="badge-secondary">Owner</span>}
                      {member.userId === user?.id && <span className="badge-primary">You</span>}
                    </div>
                    <p className="text-sm text-neutral-500">{member.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <select
                        aria-label={`Role for ${member.name}`}
                        className="select input-sm w-32"
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="member">Member</option>
                      </select>
                    ) : (
                      <span className="badge-secondary capitalize">{member.role}</span>
                    )}
                    {(isAdmin || member.userId === user?.id) && (
                      <button
                        type="button"
                        className="btn-danger-outline btn-sm"
                        onClick={() => handleRemove(member)}
                        aria-label={member.userId === user?.id ? 'Leave workspace' : `Remove ${member.name}`}
                      >
                        <TrashIcon className="w-4 h-4" />
                        {member.userId === user?.id ? 'Leave' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          {canManageInvites ? (
            <>
              <section className="card p-5" aria-label="Invite member">
                <h2 className="text-lg font-semibold text-neutral-900 mb-4 flex items-center gap-2">
                  <EnvelopeIcon className="w-5 h-5 text-primary-600" />
                  Invite Member
                </h2>
                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="form-group">
                    <label htmlFor="invite-email" className="label label-required">Email</label>
                    <input
                      id="invite-email"
                      type="email"
                      className="input"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                      placeholder="colleague@example.com"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="invite-role" className="label">Role</label>
                    <select
                      id="invite-role"
                      className="select"
                      value={isAdmin ? inviteRole : 'member'}
                      onChange={(e) => setInviteRole(e.target.value)}
                      disabled={!isAdmin}
                    >
                      <option value="member">Member</option>
                      {isAdmin && <option value="manager">Manager</option>}
                      {isAdmin && <option value="admin">Admin</option>}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary w-full" disabled={inviting}>
                    {inviting ? 'Sending...' : 'Send Invitation'}
                  </button>
                </form>
              </section>

              <section className="card" aria-label="Pending workspace invitations">
                <div className="card-header">
                  <h2 className="text-base font-semibold text-neutral-900">
                    Pending Invitations ({workspaceInvitations.length})
                  </h2>
                </div>
                {invitationsLoading ? (
                  <div className="p-6 flex justify-center"><LoadingSpinner size="sm" /></div>
                ) : workspaceInvitations.length === 0 ? (
                  <p className="p-4 text-sm text-neutral-500">No pending invitations.</p>
                ) : (
                  <div className="divide-y divide-neutral-200">
                    {workspaceInvitations.map((inv) => (
                      <div key={inv.id} className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-neutral-900 truncate">{inv.email}</p>
                          <p className="text-xs text-neutral-500 capitalize">Role: {inv.role}</p>
                        </div>
                        <button
                          type="button"
                          className="btn-danger-outline btn-sm"
                          onClick={() => handleRevoke(inv.id)}
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <section className="card p-5 text-sm text-neutral-600">
              Only workspace admins and managers can invite new members or view pending invitations.
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
