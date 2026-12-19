export function StatusBadge({ status, size = 'default' }) {
  const map = {
    todo: { label: 'To Do', cls: 'badge-secondary' },
    in_progress: { label: 'In Progress', cls: 'badge-primary' },
    completed: { label: 'Completed', cls: 'badge-success' },
    planning: { label: 'Planning', cls: 'badge-secondary' },
    active: { label: 'Active', cls: 'badge-primary' },
    on_hold: { label: 'On Hold', cls: 'badge-warning' },
    archived: { label: 'Archived', cls: 'badge-secondary' }
  };
  const cfg = map[status] || { label: String(status || '').replace('_', ' '), cls: 'badge-secondary' };
  return (
    <span className={`${cfg.cls} ${size === 'sm' ? 'badge-sm' : ''} capitalize whitespace-nowrap`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority, size = 'default' }) {
  const map = {
    low: { label: 'low', cls: 'badge-secondary badge-low' },
    medium: { label: 'medium', cls: 'badge-warning badge-medium' },
    high: { label: 'high', cls: 'badge-danger badge-high' },
    urgent: { label: 'urgent', cls: 'badge-urgent' }
  };
  const cfg = map[priority] || { label: String(priority || ''), cls: 'badge-secondary' };
  return (
    <span className={`${cfg.cls} ${size === 'sm' ? 'badge-sm' : ''} whitespace-nowrap`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-90" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function BrandMark({ className = 'w-8 h-8' }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-indigo-700 text-white shadow-sm flex-shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg className="w-[58%] h-[58%]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.2 4.2L19 7" />
        <path d="M5 7h5" opacity="0.7" />
        <path d="M14 17h5" opacity="0.7" />
      </svg>
    </span>
  );
}

export function UserAvatar({ name, size = 'sm', online = null, className = '' }) {
  const initials = name
    ? name.split(' ').filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  const palettes = [
    'bg-blue-100 text-blue-700',
    'bg-indigo-100 text-indigo-700',
    'bg-emerald-100 text-emerald-700',
    'bg-amber-100 text-amber-800',
    'bg-rose-100 text-rose-700',
    'bg-violet-100 text-violet-700'
  ];
  const colorIdx = name ? name.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % palettes.length : 0;

  const sizeClass = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-xl'
  }[size] || 'w-8 h-8 text-xs';

  return (
    <span className={`relative inline-flex items-center justify-center rounded-full font-semibold select-none flex-shrink-0 ${sizeClass} ${palettes[colorIdx]} ${className}`}>
      {initials}
      {online !== null && (
        <span
          title={online ? 'Online' : 'Offline'}
          className={`absolute -bottom-0.5 -right-0.5 block rounded-full ring-2 ring-white ${
            size === 'xs' ? 'w-1.5 h-1.5' : 'w-2.5 h-2.5'
          } ${online ? 'bg-success-500' : 'bg-neutral-300'}`}
        />
      )}
    </span>
  );
}
