import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  acceptInvitation,
  fetchMyInvitations,
  fetchWorkspaces,
  rejectInvitation,
  setActiveWorkspace
} from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { EnvelopeOpenIcon } from '@heroicons/react/24/outline';

export default function Invitations() {
  const dispatch = useAppDispatch();
  const { myInvitations } = useAppSelector((state) => state.workspaces);

  useEffect(() => {
    dispatch(fetchMyInvitations());
  }, [dispatch]);

  const handleAccept = async (inv) => {
    try {
      const result = await dispatch(acceptInvitation(inv.id)).unwrap();
      await dispatch(fetchWorkspaces());
      if (result?.workspaceId) {
        dispatch(setActiveWorkspace(result.workspaceId));
      }
      toast.success(`Joined ${inv.workspaceName || 'workspace'}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to accept invitation');
    }
  };

  const handleReject = async (inv) => {
    try {
      await dispatch(rejectInvitation(inv.id)).unwrap();
      toast.success('Invitation declined');
    } catch (err) {
      toast.error(err?.message || 'Failed to reject invitation');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Invitations</h1>
        <p className="mt-1 text-sm text-neutral-500">Review and respond to your pending workspace invitations.</p>
      </header>

      {myInvitations.length === 0 ? (
        <div className="card empty-state">
          <EnvelopeOpenIcon className="empty-state-icon" />
          <h2 className="empty-state-title">No pending invitations</h2>
          <p className="empty-state-description">When someone invites you to a workspace, it will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {myInvitations.map((inv) => (
            <div key={inv.id} className="card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-neutral-900">{inv.workspaceName || 'Workspace'}</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  Role: <span className="capitalize font-medium">{inv.role}</span>
                  {inv.invitedBy?.name && ` · Invited by ${inv.invitedBy.name}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="btn-primary btn-sm" onClick={() => handleAccept(inv)}>
                  Accept
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={() => handleReject(inv)}>
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
