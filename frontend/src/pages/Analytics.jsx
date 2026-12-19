import { useEffect, useState } from 'react';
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
import LoadingSpinner from '../components/LoadingSpinner';

const STATUS_COLORS = ['#737373', '#2563eb', '#16a34a'];
const PRIORITY_COLORS = ['#737373', '#d97706', '#dc2626', '#7f1d1d'];

export default function Analytics() {
  const { activeWorkspaceId, workspaces } = useAppSelector((state) => state.workspaces);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || null;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = activeWorkspaceId ? { workspace: activeWorkspaceId } : undefined;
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
  }, [activeWorkspaceId]);

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>;
  }

  if (error || !data) {
    return (
      <div className="error-state card" role="alert">
        <h1 className="error-state-title">Unable to load analytics</h1>
        <p className="error-state-description">{error || 'No analytics data available.'}</p>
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
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Analytics &amp; Reports</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {activeWorkspace ? `Workspace: ${activeWorkspace.name}` : 'Personal overview'} · Live metrics from MongoDB.
        </p>
      </header>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Analytics summary">
        <div className="card p-5">
          <p className="text-sm text-neutral-500">Total Tasks</p>
          <p className="text-3xl font-bold text-neutral-900 mt-1 tabular-nums">{summary.totalTasks}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-neutral-500">Completion Rate</p>
          <p className="text-3xl font-bold text-primary-600 mt-1 tabular-nums">{summary.completionRate}%</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-neutral-500">Open Urgent</p>
          <p className="text-3xl font-bold text-danger-900 mt-1 tabular-nums">{summary.urgentOpenTasks}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-neutral-500">Overdue</p>
          <p className="text-3xl font-bold text-warning-600 mt-1 tabular-nums">{summary.overdueTasks}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card p-5" aria-label="Task status chart">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Status Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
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
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" name="Tasks">
                  {priorityDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5" aria-label="Completion trend">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">7-Day Completion Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={completionTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="completed" stroke="#2563eb" fill="#dbeafe" name="Completed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5" aria-label="Team workload">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Team Workload</h2>
          {workloadDistribution.length === 0 ? (
            <p className="text-sm text-neutral-500 py-12 text-center">No assigned tasks yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="openTasks" fill="#d97706" name="Open" />
                  <Bar dataKey="completedTasks" fill="#16a34a" name="Completed" />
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
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="progress" fill="#2563eb" name="Progress %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="card" aria-label="Overdue task report">
        <div className="card-header">
          <h2 className="text-base font-semibold text-neutral-900">Overdue Task Report ({overdueTasksList.length})</h2>
        </div>
        {overdueTasksList.length === 0 ? (
          <p className="p-6 text-sm text-neutral-500 text-center">No overdue tasks.</p>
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
                      <Link to={`/tasks/${task.id}`} className="font-medium text-primary-600 hover:underline">
                        {task.title}
                      </Link>
                    </td>
                    <td className="capitalize">{task.priority}</td>
                    <td>{task.status.replace('_', ' ')}</td>
                    <td>{format(new Date(task.dueDate), 'MMM d, yyyy')}</td>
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
