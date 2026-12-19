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
import { EnvelopeIcon, ShieldCheckIcon, TrashIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { UserAvatar } from '../components/ui/Badges';
import { CardSkeleton, EmptyState } from '../components/ui/Feedback';
import ConfirmDialog from '../components/ui/ConfirmDialog';

export default function Team() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { onlineUserIds } = useAppSelector((state) => state.notifications);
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
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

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

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    const isSelf = removeTarget.userId === user?.id;
    setRemoving(true);
    try {
      await dispatch(removeMember({ workspaceId: activeWorkspaceId, userId: removeTarget.userId })).unwrap();
      toast.success(isSelf ? 'You left the workspace' : 'Member removed');
      setRemoveTarget(null);
      if (isSelf) dispatch(fetchWorkspaces());
    } catch (err) {
      toast.error(err?.message || 'Failed to remove member');
    } finally {
      setRemoving(false);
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
      <div className="card">
        <EmptyState
          icon={UserGroupIcon}
          title="No active workspace"
          description="Select or create a workspace to manage team members."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management"
        subtitle={(
          <span>
            Workspace: <span className="font-semibold text-neutral-800">{activeWorkspace.name}</span> · Your role:{' '}
            <span className="capitalize font-semibold text-primary-700">{activeWorkspace.role}</span>
          </span>
        )}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 card" aria-label="Workspace members">
          <div className="card-header flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">Members ({members.length})</h2>
            {onlineUserIds.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success-700">
                <span className="w-2 h-2 rounded-full bg-success-500" />
                {onlineUserIds.length} online
              </span>
            )}
          </div>
          {membersLoading ? (
            <div className="p-5 space-y-3"><CardSkeleton lines={2} /><CardSkeleton lines={2} /></div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {members.map((member) => {
                const isOnline = onlineUserIds.includes(member.userId);
                const isSelf = member.userId === user?.id;
                const canChangeRole = isAdmin && !member.isOwner;
                const canRemoveMember = !member.isOwner && (isAdmin || isSelf);
                return (
                  <div key={member.userId} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-neutral-50/70 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar name={member.name} size="md" online={isOnline} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm text-neutral-900 truncate">{member.name}</span>
                          {member.isOwner && <span className="badge-secondary badge-sm">Owner</span>}
                          {isSelf && <span className="badge-primary badge-sm">You</span>}
                        </div>
                        <p className="text-xs text-neutral-500 truncate">{member.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 pl-13 sm:pl-0">
                      {canChangeRole ? (
                        <select
                          aria-label={`Role for ${member.name}`}
                          className="select input-sm w-32 bg-white"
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
                      {canRemoveMember && (
                        <button
                          type="button"
                          className="btn-danger-outline btn-sm"
                          onClick={() => setRemoveTarget(member)}
                          aria-label={isSelf ? 'Leave workspace' : `Remove ${member.name}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                          {isSelf ? 'Leave' : 'Remove'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-6">
          {canManageInvites ? (
            <>
              <section className="card p-5" aria-label="Invite member">
                <h2 className="text-base font-semibold text-neutral-900 mb-4 flex items-center gap-2">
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
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Pending Invitations ({workspaceInvitations.length})
                  </h2>
                </div>
                {invitationsLoading ? (
                  <div className="p-5"><CardSkeleton lines={2} /></div>
                ) : workspaceInvitations.length === 0 ? (
                  <p className="p-5 text-sm text-neutral-400">No pending invitations.</p>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {workspaceInvitations.map((inv) => (
                      <div key={inv.id} className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-neutral-900 truncate">{inv.email}</p>
                          <p className="text-xs text-neutral-500 capitalize">Role: {inv.role}</p>
                        </div>
                        <button
                          type="button"
                          className="btn-danger-outline btn-sm flex-shrink-0"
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
            <section className="card p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-neutral-800">
                <ShieldCheckIcon className="w-5 h-5 text-primary-600" />
                Role permissions
              </div>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Only workspace admins and managers can invite new members or view pending invitations.
              </p>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={removeTarget?.userId === user?.id ? 'Leave workspace' : 'Remove member'}
        description={
          removeTarget?.userId === user?.id
            ? `Leave "${activeWorkspace.name}"? You will lose access to its projects and tasks.`
            : removeTarget
              ? `Remove ${removeTarget.name} from "${activeWorkspace.name}"? Their assigned tasks will be unassigned.`
              : ''
        }
        confirmLabel={removeTarget?.userId === user?.id ? 'Leave' : 'Remove'}
        loading={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
