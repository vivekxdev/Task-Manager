export function CardSkeleton({ lines = 3 }) {
  return (
    <div className="card p-5 space-y-3" aria-hidden="true">
      <div className="flex items-center justify-between gap-4">
        <div className="skeleton h-4 w-2/5 rounded" />
        <div className="skeleton h-5 w-16 rounded-full" />
      </div>
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="skeleton h-3.5 rounded"
          style={{ width: `${idx === lines - 1 ? 65 : 100}%` }}
        />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="skeleton h-7 w-64 rounded" />
          <div className="skeleton h-4 w-80 max-w-full rounded" />
        </div>
        <div className="skeleton h-10 w-32 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card p-5 flex items-start justify-between">
            <div className="space-y-2 flex-1">
              <div className="skeleton h-3.5 w-20 rounded" />
              <div className="skeleton h-8 w-12 rounded" />
            </div>
            <div className="skeleton h-11 w-11 rounded-xl" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={4} />
      </div>
      <CardSkeleton lines={5} />
    </div>
  );
}

export function TaskGridSkeleton({ count = 6 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} lines={2} />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-12 px-6 ${className}`}>
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-neutral-900">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-neutral-500 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', description, onRetry, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6" role="alert">
      <div className="w-12 h-12 rounded-2xl bg-danger-50 text-danger-600 flex items-center justify-center mb-4">
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
      </div>
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      {description && (
        <p className="mt-1.5 text-sm text-neutral-500 max-w-sm leading-relaxed">{description}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {onRetry && (
          <button type="button" className="btn-primary btn-sm" onClick={onRetry}>
            Try again
          </button>
        )}
        {action}
      </div>
    </div>
  );
}
