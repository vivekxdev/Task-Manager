import { Link } from 'react-router-dom';
import {
  BellIcon,
  BuildingOffice2Icon,
  SparklesIcon,
  UserCircleIcon
} from '@heroicons/react/24/outline';

const SETTINGS_SECTIONS = [
  {
    title: 'Workspaces',
    description: 'Create, switch, archive, and configure workspace defaults.',
    href: '/workspaces',
    icon: BuildingOffice2Icon
  },
  {
    title: 'Notifications',
    description: 'Configure in-app notification alerts for assignments, comments, and invitations.',
    href: '/notifications',
    icon: BellIcon
  },
  {
    title: 'AI Assistant',
    description: 'Inspect AI provider configuration and use confirmation-gated task helpers.',
    href: '/ai',
    icon: SparklesIcon
  },
  {
    title: 'Profile & Security',
    description: 'Review account details and manage your authenticated session.',
    href: '/profile',
    icon: UserCircleIcon
  }
];

export default function Settings() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Application Settings</h1>
        <p className="mt-1 text-sm text-neutral-500">Manage your workspaces, notifications, AI, and account preferences.</p>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {SETTINGS_SECTIONS.map((item) => (
          <Link key={item.title} to={item.href} className="card-interactive p-5 flex items-start gap-4">
            <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 flex-shrink-0">
              <item.icon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold text-neutral-900">{item.title}</h2>
              <p className="mt-1 text-sm text-neutral-600">{item.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
