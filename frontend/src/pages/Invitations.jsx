import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  acceptInvitation,
  fetchMyInvitations,
  fetchWorkspaces,
  rejectInvitation,
  setActiveWorkspace
} from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import { BuildingOffice2Icon, CheckIcon, EnvelopeOpenIcon, XMarkIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/Feedback';

export default function Invitations() {
  const dispatch = useAppDispatch();
  const { myInvitations } = useAppSelector((state) => state.workspaces);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    dispatch(fetchMyInvitations());
  }, [dispatch]);

  const handleAccept = async (inv) => {
    setBusyId(inv.id);
    try {
      const result = await dispatch(acceptInvitation(inv.id)).unwrap();
      await dispatch(fetchWorkspaces());
      if (result?.workspaceId) {
        dispatch(setActiveWorkspace(result.workspaceId));
      }
      toast.success(`Joined ${inv.workspaceName || 'workspace'}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to accept invitation');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (inv) => {
    setBusyId(inv.id);
    try {
      await dispatch(rejectInvitation(inv.id)).unwrap();
      toast.success('Invitation declined');
    } catch (err) {
      toast.error(err?.message || 'Failed to reject invitation');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Invitations"
        subtitle="Review and respond to your pending workspace invitations."
      />

      {myInvitations.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={EnvelopeOpenIcon}
            title="No pending invitations"
            description="When someone invites you to collaborate in a workspace, it will appear here."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {myInvitations.map((inv) => (
            <article key={inv.id} className="card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:border-neutral-300 transition-colors">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 flex-shrink-0">
                  <BuildingOffice2Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-neutral-900 truncate">{inv.workspaceName || 'Workspace'}</h2>
                  <p className="mt-1 text-sm text-neutral-600">
                    Role: <span className="capitalize font-semibold text-neutral-800">{inv.role}</span>
                    {inv.invitedBy?.name && ` · Invited by ${inv.invitedBy.name}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={busyId === inv.id}
                  onClick={() => handleAccept(inv)}
                >
                  <CheckIcon className="w-4 h-4" />
                  Accept
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  disabled={busyId === inv.id}
                  onClick={() => handleReject(inv)}
                >
                  <XMarkIcon className="w-4 h-4" />
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
