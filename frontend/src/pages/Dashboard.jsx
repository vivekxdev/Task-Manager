import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { fetchDashboardStats } from '../store/taskSlice';
import {
  PlusIcon,
  ClipboardDocumentListIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  CalendarIcon,
  ChartBarIcon,
  FlagIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  ArrowRightIcon,
  FolderIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';
import { DashboardSkeleton, EmptyState, ErrorState } from '../components/ui/Feedback';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { format } from 'date-fns';

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const { dashboardStats, dashboardError } = useAppSelector((state) => state.tasks);
  const { user } = useAppSelector((state) => state.auth);
  const { activeWorkspaceId, workspaces } = useAppSelector((state) => state.workspaces);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;

  useEffect(() => {
    dispatch(fetchDashboardStats());
  }, [dispatch, activeWorkspaceId]);

  if (!dashboardStats && !dashboardError) {
    return <DashboardSkeleton />;
  }

  if (dashboardError && !dashboardStats) {
    return (
      <div className="card">
        <ErrorState
          title="Unable to load your dashboard"
          description={dashboardError}
          onRetry={() => dispatch(fetchDashboardStats())}
        />
      </div>
    );
  }

  const totalTasks = dashboardStats?.totalTasks || 0;
  const completedTasks = dashboardStats?.completedTasks || 0;
  const todoTasks = dashboardStats?.todoTasks || 0;
  const inProgressTasks = dashboardStats?.inProgressTasks || 0;
  const pendingTasks = dashboardStats?.pendingTasks || 0;
  const highPriorityTasks = dashboardStats?.highPriorityTasks || 0;
  const overdueTasks = dashboardStats?.overdueTasks || 0;
  const lowPriorityTasks = dashboardStats?.lowPriorityTasks || 0;
  const mediumPriorityTasks = dashboardStats?.mediumPriorityTasks || 0;
  const urgentPriorityTasks = dashboardStats?.urgentPriorityTasks || 0;

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const userName = user?.name?.split(' ')[0] || 'there';

  const stats = [
    {
      name: 'Total Tasks',
      value: totalTasks,
      icon: ClipboardDocumentListIcon,
      color: 'bg-primary-50 text-primary-600',
      href: '/tasks',
      trend: null
    },
    {
      name: 'To Do',
      value: todoTasks,
      icon: ClipboardDocumentListIcon,
      color: 'bg-neutral-100 text-neutral-600',
      href: '/tasks?status=todo',
      trend: null
    },
    {
      name: 'Pending',
      value: pendingTasks,
      icon: ClockIcon,
      color: 'bg-warning-50 text-warning-600',
      href: '/tasks?status=pending',
      trend: null
    },
    {
      name: 'In Progress',
      value: inProgressTasks,
      icon: ArrowPathIcon,
      color: 'bg-blue-50 text-blue-600',
      href: '/tasks?status=in_progress',
      trend: null
    },
    {
      name: 'Completed',
      value: completedTasks,
      icon: CheckCircleIcon,
      color: 'bg-success-50 text-success-600',
      href: '/tasks?status=completed',
      trend: completionRate > 0 ? `${completionRate}% rate` : null
    },
    {
      name: 'Urgent',
      value: urgentPriorityTasks,
      icon: ExclamationCircleIcon,
      color: 'bg-danger-900 text-white',
      href: '/tasks?priority=urgent',
      trend: urgentPriorityTasks > 0 ? 'Immediate action' : null
    },
    {
      name: 'High Priority',
      value: highPriorityTasks,
      icon: ExclamationTriangleIcon,
      color: 'bg-danger-50 text-danger-600',
      href: '/tasks?priority=high',
      trend: highPriorityTasks > 0 ? 'Needs attention' : null
    },
    {
      name: 'Overdue',
      value: overdueTasks,
      icon: ClockIcon,
      color: 'bg-amber-50 text-amber-700',
      href: '/tasks?overdue=true',
      trend: overdueTasks > 0 ? 'Take action' : null
    }
  ];

  const priorityData = [
    { name: 'Urgent', key: 'urgent', value: urgentPriorityTasks, color: '#7f1d1d' },
    { name: 'High', key: 'high', value: highPriorityTasks, color: '#dc2626' },
    { name: 'Medium', key: 'medium', value: mediumPriorityTasks, color: '#d97706' },
    { name: 'Low', key: 'low', value: lowPriorityTasks, color: '#16a34a' }
  ];

  const maxPriority = Math.max(...priorityData.map((p) => p.value), 1);

  return (
    <div className="space-y-7">
      {dashboardError && (
        <div className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700 flex items-center justify-between gap-3" role="alert">
          <span>{dashboardError}</span>
          <button type="button" className="btn-outline btn-sm border-danger-300 text-danger-700 hover:bg-danger-100" onClick={() => dispatch(fetchDashboardStats())}>
            Retry
          </button>
        </div>
      )}

      {/* Hero Greeting Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
            {getGreeting()}, {userName}
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {activeWorkspace
              ? `Here is the live overview for ${activeWorkspace.name}.`
              : 'Here is an overview of your tasks and progress.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/analytics" className="btn-outline btn-sm sm:btn">
            <ChartBarIcon className="w-4 h-4" aria-hidden="true" />
            Analytics
          </Link>
          <Link to="/tasks/new" className="btn-primary btn-sm sm:btn">
            <PlusIcon className="w-4 h-4" aria-hidden="true" />
            New Task
          </Link>
        </div>
      </header>

      {/* Interactive KPI Stat Grid */}
      <section aria-label="Statistics">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Link
              key={stat.name}
              to={stat.href}
              className="card-interactive p-5 h-full group flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wider text-neutral-500 truncate">
                    {stat.name}
                  </dt>
                  <dd className="mt-2 text-3xl font-semibold tracking-tight text-neutral-900 tabular-nums">
                    {stat.value}
                  </dd>
                </div>
                <div className={`flex-shrink-0 p-2.5 rounded-xl ${stat.color} transition-transform duration-150 group-hover:scale-105`}>
                  <stat.icon className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between text-xs">
                {stat.trend ? (
                  <span className="text-neutral-600 font-medium inline-flex items-center gap-1">
                    <ArrowTrendingUpIcon className="w-3.5 h-3.5 text-primary-600" aria-hidden="true" />
                    {stat.trend}
                  </span>
                ) : (
                  <span className="text-neutral-400">View filtered tasks</span>
                )}
                <ArrowRightIcon className="w-3.5 h-3.5 text-neutral-300 group-hover:text-primary-600 group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </dl>
      </section>

      {/* Progress & Priority Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card flex flex-col" aria-label="Task progress">
          <div className="card-header flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <ChartBarIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
              Task Progress
            </h2>
            <Link to="/analytics" className="text-xs font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
              Full report <ArrowRightIcon className="w-3 h-3" />
            </Link>
          </div>
          <div className="card-body flex-1 flex flex-col justify-center">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="relative flex-shrink-0 self-center sm:self-auto" style={{ width: '112px', height: '112px' }}>
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="10"
                    strokeDasharray={264}
                    strokeDashoffset={264 - (264 * completionRate) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-neutral-900 tabular-nums">{completionRate}%</span>
                  <span className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide">done</span>
                </div>
              </div>
              <div className="flex-1 space-y-4 min-w-0">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-neutral-400">Completion Rate</p>
                  <p className="text-lg font-semibold text-neutral-900 mt-0.5 tabular-nums">
                    {completedTasks} of {totalTasks} tasks completed
                  </p>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary-600 to-indigo-500 rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${completionRate}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <Link to="/tasks?status=completed" className="rounded-lg bg-success-50/70 px-2.5 py-2 hover:bg-success-50 transition-colors">
                    <span className="block font-semibold text-success-800 tabular-nums">{completedTasks}</span>
                    <span className="text-success-700">Completed</span>
                  </Link>
                  <Link to="/tasks?status=in_progress" className="rounded-lg bg-primary-50/70 px-2.5 py-2 hover:bg-primary-50 transition-colors">
                    <span className="block font-semibold text-primary-800 tabular-nums">{inProgressTasks}</span>
                    <span className="text-primary-700">In Progress</span>
                  </Link>
                  <Link to="/tasks?status=todo" className="rounded-lg bg-neutral-100/80 px-2.5 py-2 hover:bg-neutral-100 transition-colors">
                    <span className="block font-semibold text-neutral-800 tabular-nums">{todoTasks}</span>
                    <span className="text-neutral-600">To Do</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="card flex flex-col" aria-label="Priority distribution">
          <div className="card-header flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <FlagIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
              Priority Distribution
            </h2>
            <span className="text-xs text-neutral-400 tabular-nums">
              {totalTasks} total task{totalTasks !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="card-body flex-1 flex flex-col justify-center">
            <div className="space-y-4">
              {priorityData.map((priority) => {
                const percentage = totalTasks > 0 ? Math.round((priority.value / totalTasks) * 100) : 0;
                const barWidth = (priority.value / maxPriority) * 100;
                return (
                  <Link
                    key={priority.name}
                    to={`/tasks?priority=${priority.key}`}
                    aria-label={`Filter ${priority.name.toLowerCase()} priority tasks (${priority.value}, ${percentage}%)`}
                    className="group flex items-center gap-3 rounded-lg px-2 py-1 -mx-2 hover:bg-neutral-50 transition-colors"
                  >
                    <div className="w-16 flex-shrink-0">
                      <span className="text-sm font-medium text-neutral-700 group-hover:text-neutral-900">
                        {priority.name}
                      </span>
                    </div>
                    <div className="flex-1 h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: priority.color
                        }}
                      />
                    </div>
                    <div className="w-20 text-right text-xs font-semibold text-neutral-700 tabular-nums">
                      {priority.value} ({percentage}%)
                    </div>
                  </Link>
                );
              })}
            </div>
            <p className="mt-5 text-xs text-neutral-400 text-center">
              Based on {totalTasks} total task{totalTasks !== 1 ? 's' : ''} · Click any bar to filter
            </p>
          </div>
        </section>
      </div>

      {/* Quick Navigation Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Quick actions">
        <Link to="/projects" className="card-interactive p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 flex-shrink-0">
            <FolderIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">Projects</p>
            <p className="text-xs text-neutral-500 truncate">Track milestones and progress</p>
          </div>
        </Link>
        <Link to="/tasks" className="card-interactive p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 flex-shrink-0">
            <ClipboardDocumentListIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">Kanban &amp; Calendar</p>
            <p className="text-xs text-neutral-500 truncate">Visualize tasks across views</p>
          </div>
        </Link>
        <Link to="/ai" className="card-interactive p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-violet-50 text-violet-600 flex-shrink-0">
            <SparklesIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">AI Assistant</p>
            <p className="text-xs text-neutral-500 truncate">Draft tasks and view insights</p>
          </div>
        </Link>
      </section>

      {/* Recent Tasks */}
      <section className="card" aria-label="Recent tasks">
        <div className="card-header flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-neutral-900">Recent Tasks</h2>
          <Link to="/tasks" className="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
            View all <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-neutral-100">
          {dashboardStats?.recentTasks?.length > 0 ? (
            dashboardStats.recentTasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status);
              return (
                <Link
                  key={task._id}
                  to={`/tasks/${task._id}`}
                  className="block px-5 py-4 hover:bg-neutral-50/80 transition-colors group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-neutral-900 group-hover:text-primary-600 transition-colors truncate">
                          {task.title}
                        </p>
                        <StatusBadge status={task.status} size="sm" />
                        <PriorityBadge priority={task.priority} size="sm" />
                      </div>
                      {task.description && (
                        <p className="text-xs text-neutral-500 truncate sm:max-w-xl">{task.description}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap sm:flex-col sm:items-end gap-2 sm:gap-1 text-xs text-neutral-500 flex-shrink-0">
                      {task.dueDate && (
                        <span className={`inline-flex items-center gap-1 ${overdue ? 'text-danger-600 font-semibold' : ''}`}>
                          <CalendarIcon className={`w-3.5 h-3.5 ${overdue ? 'text-danger-500' : 'text-neutral-400'}`} />
                          Due {format(new Date(task.dueDate), 'MMM d, yyyy')}
                          {overdue && ' (Overdue)'}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-neutral-400">
                        <ClockIcon className="w-3.5 h-3.5" />
                        Updated {format(new Date(task.updatedAt), 'MMM d')}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })
          ) : (
            <EmptyState
              icon={ClipboardDocumentListIcon}
              title="No tasks yet"
              description="Get started by creating your first task. It only takes a minute."
              action={(
                <Link to="/tasks/new" className="btn-primary btn-sm">
                  <PlusIcon className="w-4 h-4" />
                  Create your first task
                </Link>
              )}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function isOverdue(dueDate, status) {
  return dueDate && new Date(dueDate) < new Date() && status !== 'completed';
}
