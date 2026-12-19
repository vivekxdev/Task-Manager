import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  BellIcon,
  BuildingOffice2Icon,
  SparklesIcon,
  UserCircleIcon,
  UserGroupIcon,
  ChartBarIcon
} from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { useAppSelector } from '../hooks/redux';

const SETTINGS_SECTIONS = [
  {
    title: 'Workspaces',
    description: 'Create, switch, archive, and configure default workspace settings.',
    href: '/workspaces',
    icon: BuildingOffice2Icon,
    color: 'bg-blue-50 text-blue-600'
  },
  {
    title: 'Team & Permissions',
    description: 'Invite teammates, assign roles (Admin, Manager, Member), and manage membership.',
    href: '/team',
    icon: UserGroupIcon,
    color: 'bg-indigo-50 text-indigo-600'
  },
  {
    title: 'Notifications',
    description: 'Configure in-app alerts for assignments, comments, status updates, and invitations.',
    href: '/notifications',
    icon: BellIcon,
    color: 'bg-amber-50 text-amber-600'
  },
  {
    title: 'AI Assistant',
    description: 'Inspect AI provider configuration and use confirmation-gated task helpers.',
    href: '/ai',
    icon: SparklesIcon,
    color: 'bg-violet-50 text-violet-600'
  },
  {
    title: 'Profile & Security',
    description: 'Update your display name, change your password, and manage your session.',
    href: '/profile',
    icon: UserCircleIcon,
    color: 'bg-emerald-50 text-emerald-600'
  },
  {
    title: 'Analytics & Reports',
    description: 'Monitor completion trends, workload distribution, and overdue tasks.',
    href: '/analytics',
    icon: ChartBarIcon,
    color: 'bg-rose-50 text-rose-600'
  }
];

export default function Settings() {
  const { workspaces, activeWorkspaceId } = useAppSelector((state) => state.workspaces);
  const { connected } = useAppSelector((state) => state.notifications);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Application Settings"
        subtitle="Manage your workspaces, notifications, AI preferences, and account security."
      />

      {activeWorkspace && (
        <section className="card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Active Workspace</p>
            <p className="text-base font-semibold text-neutral-900">{activeWorkspace.name}</p>
            <p className="text-xs text-neutral-500 capitalize">
              Role: {activeWorkspace.role} · {activeWorkspace.memberCount} member{activeWorkspace.memberCount === 1 ? '' : 's'}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full w-fit ${
            connected ? 'bg-success-50 text-success-700' : 'bg-neutral-100 text-neutral-500'
          }`}>
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-success-500' : 'bg-neutral-400'}`} />
            {connected ? 'Real-time connected' : 'Real-time offline'}
          </span>
        </section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SETTINGS_SECTIONS.map((item) => (
          <Link key={item.title} to={item.href} className="card-interactive p-5 flex flex-col gap-3 group">
            <div className="flex items-start justify-between">
              <div className={`p-2.5 rounded-xl flex-shrink-0 ${item.color}`}>
                <item.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <ArrowRightIcon className="w-4 h-4 text-neutral-300 group-hover:text-primary-600 group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold text-neutral-900 group-hover:text-primary-600 transition-colors">{item.title}</h2>
              <p className="mt-1 text-sm text-neutral-500 leading-relaxed">{item.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
