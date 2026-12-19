import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { fetchTasks, setFilters, clearFilters, updateTask } from '../store/taskSlice';
import toast from 'react-hot-toast';
import { PlusIcon, MagnifyingGlassIcon, FunnelIcon, XCircleIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '../components/LoadingSpinner';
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

const getSafePage = (value) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? String(page) : '1';
};

export default function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const { tasks, pagination, loading, error, listStatus, listRequestKey } = useAppSelector(state => state.tasks);
  const [localSearch, setLocalSearch] = useState(searchParams.get('search') || '');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState('list');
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
    const params = new URLSearchParams();
    setSearchParams(params);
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
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Tasks</h1>
          <p className="mt-1 text-sm text-neutral-500">Manage and organize your work</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="btn-group" role="group" aria-label="Task view mode">
            {[
              { id: 'list', label: 'List' },
              { id: 'kanban', label: 'Kanban' },
              { id: 'calendar', label: 'Calendar' }
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={viewMode === mode.id}
                onClick={() => setViewMode(mode.id)}
                className={`btn btn-sm ${viewMode === mode.id ? 'bg-primary-600 text-white' : 'bg-white text-neutral-700 hover:bg-neutral-50'}`}
              >
                {mode.label}
              </button>
            ))}
          </div>
          <Link to="/tasks/new" className="btn-primary">
            <PlusIcon className="w-5 h-5" />
            New Task
          </Link>
        </div>
      </header>

      <section className="card" aria-label="Task filters and search">
        <div className="card-header">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-4">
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
            <button type="submit" className="btn-primary">
              Search
            </button>
            <div className="flex items-center space-x-2 sm:hidden">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                aria-controls="task-filters-panel"
                className="btn-secondary flex items-center gap-2"
              >
                <FunnelIcon className="w-5 h-5" />
                Filters
              </button>
            </div>
          </form>
        </div>

        <div
          id="task-filters-panel"
          className={`border-t border-neutral-200 ${showFilters ? 'block' : 'hidden'} sm:block animate-slide-down`}
        >
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-end">
            <div>
              <label htmlFor="status" className="label">Status</label>
              <select
                id="status"
                value={currentStatus}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="select"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="priority" className="label">Priority</label>
              <select
                id="priority"
                value={currentPriority}
                onChange={(e) => handleFilterChange('priority', e.target.value)}
                className="select"
              >
                {priorityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="overdue" className="label">Due</label>
              <select
                id="overdue"
                value={currentOverdue}
                onChange={(e) => handleFilterChange('overdue', e.target.value)}
                className="select"
              >
                {overdueOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sortBy" className="label">Sort By</label>
              <select
                id="sortBy"
                value={currentSortBy}
                onChange={(e) => handleSortChange('sortBy', e.target.value)}
                className="select"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sortOrder" className="label">Order</label>
              <select
                id="sortOrder"
                value={currentSortOrder}
                onChange={(e) => handleSortChange('sortOrder', e.target.value)}
                className="select"
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="btn-secondary w-full xl:w-auto justify-center flex items-center gap-2"
              >
                <XCircleIcon className="w-5 h-5" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="p-4">
          {loading && tasks.length > 0 && (
            <p className="mb-4 text-sm text-neutral-500" role="status">Updating tasks...</p>
          )}
          {loading && tasks.length === 0 ? (
            <div className="flex items-center justify-center min-h-[300px]">
              <LoadingSpinner size="lg" />
            </div>
          ) : error ? (
            <div className="error-state" role="alert">
              <h3 className="error-state-title">Unable to load tasks</h3>
              <p className="error-state-description">{error}</p>
              <button
                type="button"
                onClick={() => dispatch(fetchTasks(requestParams))}
                className="btn-primary"
              >
                Try again
              </button>
            </div>
          ) : tasks.length > 0 ? (
            <>
              <p className="mb-4 text-sm text-neutral-700" aria-live="polite">
                Showing {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} tasks
              </p>
              {viewMode === 'kanban' ? (
                <KanbanBoard tasks={tasks} onStatusChange={handleKanbanStatusChange} />
              ) : viewMode === 'calendar' ? (
                <TaskCalendar tasks={tasks} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
                  {tasks.map((task) => (
                    <TaskCard key={task._id} task={task} />
                  ))}
                </div>
              )}

              {pagination.totalPages > 0 && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-neutral-200">
                  <div className="text-sm text-neutral-700">
                    {pagination.total} total task{pagination.total === 1 ? '' : 's'}
                  </div>
                  {pagination.totalPages > 1 && (
                    <nav className="flex items-center space-x-2" aria-label="Pagination">
                      <button
                        onClick={() => handlePageChange(pagination.page - 1)}
                        disabled={loading || pagination.page <= 1}
                        className="btn-secondary text-sm"
                        aria-label="Previous page"
                      >
                        Previous
                      </button>
                      <span className="px-3 text-sm text-neutral-500" aria-current="page">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <button
                        onClick={() => handlePageChange(pagination.page + 1)}
                        disabled={loading || pagination.page >= pagination.totalPages}
                        className="btn-secondary text-sm"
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
            <div className="empty-state py-12">
              <MagnifyingGlassIcon className="empty-state-icon" />
              <h3 className="empty-state-title">{listStatus === 'succeeded' ? 'No tasks found' : 'Loading tasks'}</h3>
              <p className="empty-state-description">
                {listStatus === 'succeeded'
                  ? (hasActiveFilters ? 'Try changing your search or filters.' : 'Get started by creating your first task.')
                  : 'Your tasks will appear here when they are ready.'}
              </p>
              {listStatus === 'succeeded' && pagination.total === 0 && (
                <p className="text-sm text-neutral-600">0 tasks</p>
              )}
              {listStatus === 'succeeded' && !hasActiveFilters && (
                <div className="empty-state-action">
                  <Link to="/tasks/new" className="btn-primary inline-flex items-center">
                    <PlusIcon className="w-5 h-5" />
                    Create your first task
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}