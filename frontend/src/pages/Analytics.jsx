import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { format } from 'date-fns';
import { useAppSelector } from '../hooks/redux';
import api from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { CardSkeleton, ErrorState } from '../components/ui/Feedback';

const STATUS_COLORS = ['#94a3b8', '#2563eb', '#16a34a'];
const PRIORITY_COLORS = ['#94a3b8', '#d97706', '#dc2626', '#7f1d1d'];
const RANGE_OPTIONS = [
  { value: 7, label: '7D' },
  { value: 14, label: '14D' },
  { value: 30, label: '30D' },
  { value: 90, label: '90D' }
];

export default function Analytics() {
  const { activeWorkspaceId, workspaces } = useAppSelector((state) => state.workspaces);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = { days };
    if (activeWorkspaceId) params.workspace = activeWorkspaceId;
    api.get('/analytics/overview', { params })
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load analytics');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [activeWorkspaceId, days]);

  useEffect(() => loadAnalytics(), [loadAnalytics]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} lines={1} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CardSkeleton lines={5} /><CardSkeleton lines={5} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card">
        <ErrorState
          title="Unable to load analytics"
          description={error || 'No analytics data available.'}
          onRetry={loadAnalytics}
        />
      </div>
    );
  }

  const {
    summary,
    statusDistribution,
    priorityDistribution,
    projectProgress,
    workloadDistribution,
    overdueTasksList,
    completionTrend
  } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reports"
        subtitle={`${activeWorkspace ? `Workspace: ${activeWorkspace.name}` : 'Personal overview'} · Live metrics from MongoDB.`}
        actions={(
          <div className="btn-group bg-white" role="group" aria-label="Trend date range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={days === opt.value}
                onClick={() => setDays(opt.value)}
                className={`btn btn-sm ${
                  days === opt.value
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Analytics summary">
        <Link to="/tasks" className="card-interactive p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">Total Tasks</p>
          <p className="text-3xl font-semibold text-neutral-900 mt-1.5 tabular-nums">{summary.totalTasks}</p>
        </Link>
        <Link to="/tasks?status=completed" className="card-interactive p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">Completion Rate</p>
          <p className="text-3xl font-semibold text-primary-600 mt-1.5 tabular-nums">{summary.completionRate}%</p>
        </Link>
        <Link to="/tasks?priority=urgent" className="card-interactive p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">Open Urgent</p>
          <p className="text-3xl font-semibold text-danger-900 mt-1.5 tabular-nums">{summary.urgentOpenTasks}</p>
        </Link>
        <Link to="/tasks?overdue=true" className="card-interactive p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">Overdue</p>
          <p className="text-3xl font-semibold text-warning-600 mt-1.5 tabular-nums">{summary.overdueTasks}</p>
        </Link>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card p-5" aria-label="Task status chart">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Status Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={82} paddingAngle={2} label>
                  {statusDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5" aria-label="Priority chart">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Priority Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" name="Tasks" radius={[6, 6, 0, 0]}>
                  {priorityDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5" aria-label="Completion trend">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">{days}-Day Completion Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={completionTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="completed" stroke="#2563eb" strokeWidth={2} fill="#dbeafe" name="Completed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5" aria-label="Team workload">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Team Workload</h2>
          {workloadDistribution.length === 0 ? (
            <p className="text-sm text-neutral-400 py-16 text-center">No assigned tasks yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="openTasks" fill="#d97706" name="Open" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completedTasks" fill="#16a34a" name="Completed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {projectProgress.length > 0 && (
        <section className="card p-5" aria-label="Project progress chart">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Project Progress (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="progress" fill="#2563eb" name="Progress %" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="card" aria-label="Overdue task report">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900">Overdue Task Report ({overdueTasksList.length})</h2>
          {overdueTasksList.length > 0 && (
            <Link to="/tasks?overdue=true" className="text-xs font-medium text-primary-600 hover:underline">
              View all overdue
            </Link>
          )}
        </div>
        {overdueTasksList.length === 0 ? (
          <p className="p-8 text-sm text-neutral-400 text-center">No overdue tasks. Great job keeping schedules clear!</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {overdueTasksList.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <Link to={`/tasks/${task.id}`} className="font-semibold text-primary-600 hover:underline">
                        {task.title}
                      </Link>
                    </td>
                    <td><PriorityBadge priority={task.priority} size="sm" /></td>
                    <td><StatusBadge status={task.status} size="sm" /></td>
                    <td className="text-danger-600 font-medium whitespace-nowrap">{format(new Date(task.dueDate), 'MMM d, yyyy')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
