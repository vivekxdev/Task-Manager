import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { fetchTasks, setFilters, clearFilters, updateTask } from '../store/taskSlice';
import toast from 'react-hot-toast';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  XCircleIcon,
  ListBulletIcon,
  ViewColumnsIcon,
  CalendarDaysIcon
} from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { EmptyState, ErrorState, TaskGridSkeleton } from '../components/ui/Feedback';
import TaskCard from '../components/TaskCard';
import KanbanBoard from '../components/KanbanBoard';
import TaskCalendar from '../components/TaskCalendar';

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' }
];

const priorityOptions = [
  { value: '', label: 'All Priorities' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' }
];

const overdueOptions = [
  { value: '', label: 'All Due Dates' },
  { value: 'true', label: 'Overdue' },
  { value: 'false', label: 'Not Overdue' }
];

const sortOptions = [
  { value: 'createdAt', label: 'Created Date' },
  { value: 'updatedAt', label: 'Updated Date' },
  { value: 'dueDate', label: 'Due Date' },
  { value: 'title', label: 'Title' },
  { value: 'priority', label: 'Priority' },
  { value: 'status', label: 'Status' }
];

const VIEW_MODES = [
  { id: 'list', label: 'List', icon: ListBulletIcon },
  { id: 'kanban', label: 'Kanban', icon: ViewColumnsIcon },
  { id: 'calendar', label: 'Calendar', icon: CalendarDaysIcon }
];

const getSafePage = (value) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? String(page) : '1';
};

export default function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const { tasks, pagination, loading, error, listStatus, listRequestKey } = useAppSelector((state) => state.tasks);
  const [localSearch, setLocalSearch] = useState(searchParams.get('search') || '');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState(() => {
    const paramView = searchParams.get('view');
    if (['list', 'kanban', 'calendar'].includes(paramView)) return paramView;
    try {
      const saved = window.localStorage.getItem('taskflow_tasks_view');
      if (['list', 'kanban', 'calendar'].includes(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'list';
  });

  const queryString = searchParams.toString();
  const requestParams = useMemo(() => {
    const currentParams = new URLSearchParams(queryString);
    return {
      search: currentParams.get('search') || undefined,
      status: currentParams.get('status') || undefined,
      priority: currentParams.get('priority') || undefined,
      overdue: currentParams.get('overdue') || undefined,
      project: currentParams.get('project') || undefined,
      sortBy: currentParams.get('sortBy') || 'createdAt',
      sortOrder: currentParams.get('sortOrder') || 'desc',
      page: getSafePage(currentParams.get('page') || '1'),
      limit: 10
    };
  }, [queryString]);

  useEffect(() => {
    setLocalSearch(requestParams.search || '');
    dispatch(setFilters(requestParams));
    dispatch(fetchTasks(requestParams));
  }, [dispatch, requestParams]);

  useEffect(() => {
    const onLiveTaskEvent = () => {
      dispatch(fetchTasks(requestParams));
    };
    window.addEventListener('taskflow:task-event', onLiveTaskEvent);
    return () => window.removeEventListener('taskflow:task-event', onLiveTaskEvent);
  }, [dispatch, requestParams]);

  useEffect(() => {
    if (
      listStatus !== 'succeeded' ||
      listRequestKey !== JSON.stringify(requestParams)
    ) return;
    const currentPage = Number(searchParams.get('page') || 1);
    const lastPage = Math.max(1, pagination.totalPages);
    if (!Number.isSafeInteger(currentPage) || currentPage < 1 || currentPage > lastPage) {
      const params = new URLSearchParams(searchParams);
      params.set('page', String(lastPage));
      setSearchParams(params, { replace: true });
    }
  }, [listRequestKey, listStatus, pagination.totalPages, requestParams, searchParams, setSearchParams]);

  const handleViewChange = (mode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem('taskflow_tasks_view', mode);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSearchChange = (e) => {
    setLocalSearch(e.target.value);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (localSearch.trim()) params.set('search', localSearch.trim());
    else params.delete('search');
    params.set('page', '1');
    setSearchParams(params);
  };

  const handleFilterChange = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.set('page', '1');
    setSearchParams(params);
  };

  const handleSortChange = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (key === 'sortBy') {
      params.set('sortBy', value);
      if (value === 'createdAt' || value === 'dueDate') {
        params.set('sortOrder', 'desc');
      } else {
        params.set('sortOrder', 'asc');
      }
    } else {
      params.set('sortOrder', value);
    }
    params.set('page', '1');
    setSearchParams(params);
  };

  const handlePageChange = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    setSearchParams(params);
  };

  const handleClearFilters = () => {
    setLocalSearch('');
    setSearchParams(new URLSearchParams());
    dispatch(clearFilters());
  };

  const hasActiveFilters = Boolean(
    searchParams.get('search') ||
    searchParams.get('status') ||
    searchParams.get('priority') ||
    searchParams.get('overdue') ||
    searchParams.get('project')
  );
  const currentStatus = searchParams.get('status') || '';
  const currentPriority = searchParams.get('priority') || '';
  const currentOverdue = searchParams.get('overdue') || '';
  const currentSortBy = searchParams.get('sortBy') || 'createdAt';
  const currentSortOrder = searchParams.get('sortOrder') || 'desc';

  const handleKanbanStatusChange = async (taskId, status) => {
    try {
      await dispatch(updateTask({ id: taskId, data: { status } })).unwrap();
      toast.success('Task status updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to move task');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        subtitle="Manage, filter, drag, and schedule work across views."
        actions={(
          <>
            <div className="btn-group bg-white" role="group" aria-label="Task view mode">
              {VIEW_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={viewMode === mode.id}
                  onClick={() => handleViewChange(mode.id)}
                  className={`btn btn-sm ${
                    viewMode === mode.id
                      ? 'bg-primary-600 text-white hover:bg-primary-700'
                      : 'bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                  }`}
                >
                  <mode.icon className="w-4 h-4 hidden sm:block" aria-hidden="true" />
                  {mode.label}
                </button>
              ))}
            </div>
            <Link to="/tasks/new" className="btn-primary btn-sm sm:btn">
              <PlusIcon className="w-4 h-4" aria-hidden="true" />
              New Task
            </Link>
          </>
        )}
      />

      <section className="card" aria-label="Task filters and search">
        <div className="card-header bg-white">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" aria-hidden="true" />
              <input
                type="text"
                value={localSearch}
                onChange={handleSearchChange}
                placeholder="Search by title or description..."
                className="input pl-10 pr-10"
                aria-label="Search tasks"
                onFocus={(e) => e.target.select()}
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    const params = new URLSearchParams(searchParams);
                    params.delete('search');
                    params.set('page', '1');
                    setSearchParams(params);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                  aria-label="Clear search"
                >
                  <XCircleIcon className="w-5 h-5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="btn-primary flex-1 sm:flex-none">
                Search
              </button>
              <div className="flex items-center space-x-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => setShowFilters(!showFilters)}
                  aria-expanded={showFilters}
                  aria-controls="task-filters-panel"
                  className="btn-outline flex items-center gap-2"
                >
                  <FunnelIcon className="w-4 h-4" />
                  Filters
                </button>
              </div>
            </div>
          </form>
        </div>

        <div
          id="task-filters-panel"
          className={`border-t border-neutral-100 bg-neutral-50/60 ${showFilters ? 'block' : 'hidden'} sm:block animate-slide-down`}
        >
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-end">
            <div>
              <label htmlFor="status" className="label text-xs">Status</label>
              <select
                id="status"
                value={currentStatus}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="select input-sm bg-white"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="priority" className="label text-xs">Priority</label>
              <select
                id="priority"
                value={currentPriority}
                onChange={(e) => handleFilterChange('priority', e.target.value)}
                className="select input-sm bg-white"
              >
                {priorityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="overdue" className="label text-xs">Due</label>
              <select
                id="overdue"
                value={currentOverdue}
                onChange={(e) => handleFilterChange('overdue', e.target.value)}
                className="select input-sm bg-white"
              >
                {overdueOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sortBy" className="label text-xs">Sort By</label>
              <select
                id="sortBy"
                value={currentSortBy}
                onChange={(e) => handleSortChange('sortBy', e.target.value)}
                className="select input-sm bg-white"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sortOrder" className="label text-xs">Order</label>
              <select
                id="sortOrder"
                value={currentSortOrder}
                onChange={(e) => handleSortChange('sortOrder', e.target.value)}
                className="select input-sm bg-white"
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="btn-outline btn-sm w-full xl:w-auto justify-center flex items-center gap-1.5 bg-white"
              >
                <XCircleIcon className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {loading && tasks.length > 0 && (
            <p className="mb-4 text-xs font-medium text-primary-600" role="status">Updating tasks...</p>
          )}
          {loading && tasks.length === 0 ? (
            <TaskGridSkeleton count={6} />
          ) : error ? (
            <ErrorState
              title="Unable to load tasks"
              description={error}
              onRetry={() => dispatch(fetchTasks(requestParams))}
            />
          ) : tasks.length > 0 ? (
            <>
              <p className="mb-4 text-xs font-medium text-neutral-500 tabular-nums" aria-live="polite">
                Showing {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} tasks
              </p>
              {viewMode === 'kanban' ? (
                <KanbanBoard tasks={tasks} onStatusChange={handleKanbanStatusChange} />
              ) : viewMode === 'calendar' ? (
                <TaskCalendar tasks={tasks} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tasks.map((task) => (
                    <TaskCard key={task._id} task={task} />
                  ))}
                </div>
              )}

              {pagination.totalPages > 0 && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-neutral-100">
                  <div className="text-xs font-medium text-neutral-500 tabular-nums">
                    {pagination.total} total task{pagination.total === 1 ? '' : 's'}
                  </div>
                  {pagination.totalPages > 1 && (
                    <nav className="flex items-center gap-2" aria-label="Pagination">
                      <button
                        type="button"
                        onClick={() => handlePageChange(pagination.page - 1)}
                        disabled={loading || pagination.page <= 1}
                        className="btn-outline btn-sm"
                        aria-label="Previous page"
                      >
                        Previous
                      </button>
                      <span className="px-3 text-xs font-medium text-neutral-600 tabular-nums" aria-current="page">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePageChange(pagination.page + 1)}
                        disabled={loading || pagination.page >= pagination.totalPages}
                        className="btn-outline btn-sm"
                        aria-label="Next page"
                      >
                        Next
                      </button>
                    </nav>
                  )}
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={MagnifyingGlassIcon}
              title={listStatus === 'succeeded' ? 'No tasks found' : 'Loading tasks'}
              description={
                listStatus === 'succeeded'
                  ? (hasActiveFilters ? 'Try changing your search or filters.' : 'Get started by creating your first task.')
                  : 'Your tasks will appear here when they are ready.'
              }
              action={listStatus === 'succeeded' && (
                <div className="flex flex-col items-center gap-2">
                  {pagination.total === 0 && (
                    <p className="text-xs text-neutral-500">0 tasks</p>
                  )}
                  {hasActiveFilters ? (
                    <button type="button" onClick={handleClearFilters} className="btn-outline btn-sm">
                      Clear filters
                    </button>
                  ) : (
                    <Link to="/tasks/new" className="btn-primary btn-sm">
                      <PlusIcon className="w-4 h-4" />
                      Create your first task
                    </Link>
                  )}
                </div>
              )}
            />
          )}
        </div>
      </section>
    </div>
  );
}
