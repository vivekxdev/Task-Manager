import { describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useNavigate } from 'react-router-dom';
import api from '../services/api';
import App from '../App';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Tasks from '../pages/Tasks';
import TaskForm from '../pages/TaskForm';
import Dashboard from '../pages/Dashboard';
import TaskCard from '../components/TaskCard';
import Layout from '../components/Layout';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

const testUser = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@example.test'
};

const createAuthenticatedTestStore = () => createTestStore({
  auth: {
    user: testUser,
    isAuthenticated: true,
    sessionStatus: 'authenticated',
    sessionCheckStarted: true,
    loading: false,
    error: null
  }
});

const testTask = {
  _id: 'task-1',
  title: 'First task',
  description: 'A task for frontend regression tests',
  status: 'todo',
  priority: 'medium',
  dueDate: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('authentication UI', () => {
  it('updates Redux authentication state and navigates after login', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { user: testUser } });

    const { store } = renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>,
      { route: '/login' }
    );

    await user.type(screen.getByLabelText('Email address'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      email: testUser.email,
      password: 'secure-password'
    });
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.user).toEqual(testUser);
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('shows login API failures to the user', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'Invalid credentials' } }
    });

    renderWithProviders(<Login />, { route: '/login' });
    await user.type(screen.getByLabelText('Email address'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
  });

  it('registers with normalized form values and navigates after success', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { user: testUser } });

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>,
      { route: '/register' }
    );

    await user.type(screen.getByLabelText('Name'), ' Test User ');
    await user.type(screen.getByLabelText('Email address'), ' TEST@example.test ');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.type(screen.getByLabelText('Confirm Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/register', {
      name: 'Test User',
      email: 'test@example.test',
      password: 'secure-password'
    });
  });

  it('shows registration validation errors without making an API request', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/register' });

    await user.type(screen.getByLabelText('Name'), 'Test User');
    await user.type(screen.getByLabelText('Email address'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.type(screen.getByLabelText('Confirm Password'), 'different-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated users away from protected routes', async () => {
    api.get.mockRejectedValueOnce({
      response: { status: 401, data: { message: 'Not authorized' } }
    });

    renderWithProviders(<App />, { route: '/dashboard' });

    expect(await screen.findByText('Sign in to your account')).toBeInTheDocument();
  });

  it('restores a session once during application initialization', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({ data: { data: testUser } });
      }
      return Promise.resolve({
        data: {
          data: {
            totalTasks: 0,
            completedTasks: 0,
            todoTasks: 0,
            inProgressTasks: 0,
            highPriorityTasks: 0,
            overdueTasks: 0,
            recentTasks: []
          }
        }
      });
    });

    const { store } = renderWithProviders(
      <StrictMode><App /></StrictMode>,
      { route: '/dashboard' }
    );

    expect(await screen.findByText(/Good (morning|afternoon|evening), Test/)).toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(api.get.mock.calls.filter(([url]) => url === '/auth/me')).toHaveLength(1);
  });

  it('keeps protected routes blocked without redirecting when session verification is unavailable', async () => {
    api.get.mockRejectedValueOnce({
      response: { status: 503, data: { message: 'Service unavailable' } }
    });

    renderWithProviders(<App />, { route: '/dashboard' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to verify your session');
    expect(screen.queryByText('Sign in to your account')).not.toBeInTheDocument();
  });

  it('clears authentication and redirects after POST logout', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        data: {
          totalTasks: 0,
          completedTasks: 0,
          todoTasks: 0,
          inProgressTasks: 0,
          highPriorityTasks: 0,
          overdueTasks: 0,
          recentTasks: []
        }
      }
    });
    const { store } = renderWithProviders(
      <App />,
      {
        route: '/dashboard',
        store: createAuthenticatedTestStore()
      }
    );
    api.post.mockResolvedValueOnce({ data: { success: true } });

    await user.click(await screen.findByRole('button', { name: `User menu for ${testUser.name}` }));
    await user.click(screen.getByRole('menuitem', { name: 'Logout' }));

    expect(await screen.findByText('Sign in to your account')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.user).toBeNull();
  });
});

describe('task UI', () => {
  function SearchHistoryControls() {
    const navigate = useNavigate();
    return (
      <div>
        <button onClick={() => navigate('/tasks?search=alpha')}>Open alpha search</button>
        <button onClick={() => navigate('/tasks?search=beta')}>Open beta search</button>
        <button onClick={() => navigate(-1)}>Browser back</button>
        <button onClick={() => navigate(1)}>Browser forward</button>
      </div>
    );
  }

  it('renders tasks and requests the selected URL filters and page', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        count: 1,
        total: 21,
        pagination: { page: 2, limit: 10, total: 21, totalPages: 3 },
        data: [testTask]
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks?page=2' }
    );

    expect(await screen.findByText('First task')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/tasks', {
        params: expect.objectContaining({ page: '2', limit: 10 })
      });
    });

    await user.selectOptions(screen.getByLabelText('Status'), 'todo');
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/tasks', {
        params: expect.objectContaining({ status: 'todo', page: '1' })
      });
    });
  });

  it('displays the backend total in the pagination summary', async () => {
    api.get.mockResolvedValue({
      data: {
        success: true,
        count: 1,
        total: 21,
        pagination: { page: 2, limit: 10, total: 21, totalPages: 3 },
        data: [testTask]
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks?page=2' }
    );

    await screen.findByText('First task');
    expect(await screen.findByText(/Showing 11 to 20 of 21 tasks/)).toBeInTheDocument();
  });

  it('shows task API failures instead of presenting a successful empty state', async () => {
    api.get.mockRejectedValueOnce({
      response: { data: { message: 'Task service unavailable' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Task service unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows network failures separately from an empty task list', async () => {
    api.get.mockRejectedValueOnce(new Error('Network Error'));

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to reach the server');
    expect(screen.queryByText('No tasks found')).not.toBeInTheDocument();
  });

  it('submits search from the URL rather than requesting on each keystroke', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 0,
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        data: []
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));

    const searchInput = screen.getByLabelText('Search tasks');
    await user.type(searchInput, 'release');
    expect(api.get).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/tasks', {
        params: expect.objectContaining({ search: 'release', page: '1' })
      });
    });
  });

  it('synchronizes the search field with browser back and forward navigation', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 0,
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        data: []
      }
    });

    renderWithProviders(
      <Routes>
        <Route
          path="/tasks"
          element={<><SearchHistoryControls /><Tasks /></>}
        />
      </Routes>,
      { route: '/tasks?search=initial' }
    );

    const searchInput = screen.getByLabelText('Search tasks');
    expect(await screen.findByDisplayValue('initial')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open alpha search' }));
    expect(await screen.findByDisplayValue('alpha')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open beta search' }));
    expect(await screen.findByDisplayValue('beta')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Browser back' }));
    await waitFor(() => expect(searchInput).toHaveValue('alpha'));
    await user.click(screen.getByRole('button', { name: 'Browser forward' }));
    await waitFor(() => expect(searchInput).toHaveValue('beta'));
  });

  it('renders an accurate empty task state and total', async () => {
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 0,
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        data: []
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    expect(await screen.findByText('No tasks found')).toBeInTheDocument();
    expect(screen.getByText('0 tasks')).toBeInTheDocument();
  });

  it('shows task actions with descriptive accessible names', () => {
    renderWithProviders(<TaskCard task={testTask} />);

    expect(screen.getByRole('link', { name: 'Edit First task' })).toHaveAttribute(
      'href',
      '/tasks/task-1/edit'
    );
    expect(screen.getByRole('button', { name: 'Delete First task' })).toBeInTheDocument();
  });

  it('creates a task and navigates back to the task list', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { data: testTask } });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/new" element={<TaskForm />} />
        <Route path="/tasks" element={<p>Task list page</p>} />
      </Routes>,
      { route: '/tasks/new' }
    );

    await user.type(screen.getByLabelText('Title'), 'New task');
    await user.type(screen.getByLabelText('Description'), 'Task details');
    await user.click(screen.getByRole('button', { name: 'Create Task' }));

    expect(await screen.findByText('Task list page')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/tasks', expect.objectContaining({
      title: 'New task',
      description: 'Task details'
    }));
  });

  it('loads and updates an existing task', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({ data: { data: testTask } });
    api.put.mockResolvedValueOnce({
      data: { data: { ...testTask, title: 'Edited task' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id/edit" element={<TaskForm />} />
        <Route path="/tasks" element={<p>Task list page</p>} />
      </Routes>,
      { route: '/tasks/task-1/edit' }
    );

    const titleInput = await screen.findByLabelText('Title');
    await waitFor(() => expect(titleInput).toHaveValue('First task'));
    await user.clear(titleInput);
    await user.type(titleInput, 'Edited task');
    await user.click(screen.getByRole('button', { name: 'Update Task' }));

    expect(await screen.findByText('Task list page')).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith('/tasks/task-1', expect.objectContaining({
      title: 'Edited task'
    }));
  });

  it('shows task loading errors and does not render stale task details', async () => {
    api.get.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Task not found' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id/edit" element={<TaskForm />} />
      </Routes>,
      {
        route: '/tasks/missing-task/edit',
        store: createTestStore({
          auth: {
            user: testUser,
            isAuthenticated: true,
            sessionStatus: 'authenticated',
            sessionCheckStarted: true,
            loading: false,
            error: null
          },
          tasks: {
            currentTask: { ...testTask, _id: 'another-task', title: 'Stale task' },
            currentTaskId: 'another-task'
          }
        })
      }
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Task not found');
    expect(screen.queryByDisplayValue('Stale task')).not.toBeInTheDocument();
  });

  it('renders dashboard priority counts returned by the API', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          totalTasks: 10,
          todoTasks: 2,
          inProgressTasks: 3,
          completedTasks: 5,
          pendingTasks: 5,
          lowPriorityTasks: 2,
          mediumPriorityTasks: 3,
          highPriorityTasks: 4,
          urgentPriorityTasks: 1,
          overdueTasks: 2,
          recentTasks: []
        }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>,
      { route: '/dashboard', store: createAuthenticatedTestStore() }
    );

    expect(await screen.findByText('Priority Distribution')).toBeInTheDocument();
    const prioritySection = screen.getByRole('region', { name: 'Priority distribution' });
    expect(within(prioritySection).getByText('Urgent')).toBeInTheDocument();
    expect(within(prioritySection).getByText('1 (10%)')).toBeInTheDocument();
    expect(within(prioritySection).getByText('2 (20%)')).toBeInTheDocument();
    expect(prioritySection.querySelector('[style*="background-color: rgb(127, 29, 29)"]')).toBeInTheDocument();
    expect(prioritySection.querySelector('[style*="background-color: rgb(220, 38, 38)"]')).toBeInTheDocument();
    expect(prioritySection.querySelector('[style*="background-color: rgb(217, 119, 6)"]')).toBeInTheDocument();
    expect(prioritySection.querySelector('[style*="background-color: rgb(22, 163, 74)"]')).toBeInTheDocument();
  });

  it('renders urgent priority with a distinct badge class from high priority', async () => {
    const urgentTask = { ...testTask, _id: 'task-urgent', title: 'Urgent item', priority: 'urgent' };
    const highTask = { ...testTask, _id: 'task-high', title: 'High item', priority: 'high' };

    const { unmount } = renderWithProviders(
      <>
        <TaskCard task={urgentTask} />
        <TaskCard task={highTask} />
      </>
    );

    expect(screen.getByText('urgent').closest('.badge-urgent')).toBeInTheDocument();
    expect(screen.getByText('high').closest('.badge-danger')).toBeInTheDocument();
    expect(screen.getByText('high').closest('.badge-urgent')).not.toBeInTheDocument();
    unmount();

    api.get.mockResolvedValueOnce({
      data: {
        data: {
          totalTasks: 2,
          todoTasks: 2,
          inProgressTasks: 0,
          completedTasks: 0,
          pendingTasks: 2,
          lowPriorityTasks: 0,
          mediumPriorityTasks: 0,
          highPriorityTasks: 1,
          urgentPriorityTasks: 1,
          overdueTasks: 0,
          recentTasks: [urgentTask, highTask]
        }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>,
      { route: '/dashboard', store: createAuthenticatedTestStore() }
    );

    expect(await screen.findByText('Urgent item')).toBeInTheDocument();
    expect(screen.getByText('urgent')).toHaveClass('badge-urgent');
    expect(screen.getByText('high')).toHaveClass('badge-high');
  });

  it('allows editing and saving an existing overdue task', async () => {
    const user = userEvent.setup();
    const overdueTask = { ...testTask, dueDate: '2024-01-15T00:00:00.000Z' };
    api.get.mockResolvedValueOnce({ data: { data: overdueTask } });
    api.put.mockResolvedValueOnce({
      data: { data: { ...overdueTask, title: 'Updated overdue task' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id/edit" element={<TaskForm />} />
        <Route path="/tasks" element={<p>Task list page</p>} />
      </Routes>,
      { route: '/tasks/task-1/edit' }
    );

    const titleInput = await screen.findByLabelText('Title');
    const dueDateInput = screen.getByLabelText('Due Date (Optional)');
    await waitFor(() => expect(dueDateInput).toHaveValue('2024-01-15'));
    expect(dueDateInput).not.toHaveAttribute('min');

    await user.clear(titleInput);
    await user.type(titleInput, 'Updated overdue task');
    await user.click(screen.getByRole('button', { name: 'Update Task' }));

    expect(await screen.findByText('Task list page')).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith('/tasks/task-1', expect.objectContaining({
      title: 'Updated overdue task',
      dueDate: '2024-01-15'
    }));
  });

  it('sends null when clearing an existing due date while editing', async () => {
    const user = userEvent.setup();
    const datedTask = { ...testTask, dueDate: '2026-12-30T00:00:00.000Z' };
    api.get.mockResolvedValueOnce({ data: { data: datedTask } });
    api.put.mockResolvedValueOnce({
      data: { data: { ...datedTask, dueDate: null } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id/edit" element={<TaskForm />} />
        <Route path="/tasks" element={<p>Task list page</p>} />
      </Routes>,
      { route: '/tasks/task-1/edit' }
    );

    const dueDateInput = await screen.findByLabelText('Due Date (Optional)');
    await waitFor(() => expect(dueDateInput).toHaveValue('2026-12-30'));
    await user.clear(dueDateInput);
    await user.click(screen.getByRole('button', { name: 'Update Task' }));

    expect(await screen.findByText('Task list page')).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith('/tasks/task-1', expect.objectContaining({
      dueDate: null
    }));
  });

  it('clears mutationError when opening, switching, or closing TaskForm', async () => {
    const user = userEvent.setup();

    function NavigationControls() {
      const navigate = useNavigate();
      return (
        <div>
          <button type="button" onClick={() => navigate('/tasks/task-2/edit')}>Switch to task 2</button>
          <button type="button" onClick={() => navigate('/tasks/new')}>Open new task</button>
          <button type="button" onClick={() => navigate('/tasks')}>Close form</button>
        </div>
      );
    }

    const store = createTestStore({
      auth: {
        user: testUser,
        isAuthenticated: true,
        sessionStatus: 'authenticated',
        sessionCheckStarted: true,
        loading: false,
        error: null
      },
      tasks: {
        tasks: [],
        currentTask: null,
        currentTaskId: null,
        currentTaskRequestId: null,
        currentTaskLoading: false,
        currentTaskError: null,
        mutationLoading: false,
        mutationError: 'Previous save failed',
        dashboardStats: null,
        dashboardLoading: false,
        dashboardError: null,
        pagination: { page: 1, limit: 10, totalPages: 0, total: 0 },
        filters: { search: '', status: '', priority: '', sortBy: 'createdAt', sortOrder: 'desc' },
        loading: false,
        error: null,
        listStatus: 'idle',
        listRequestKey: null,
        listRequestId: null
      }
    });

    api.get.mockImplementation((url) => {
      if (url === '/tasks/task-1') return Promise.resolve({ data: { data: testTask } });
      if (url === '/tasks/task-2') {
        return Promise.resolve({ data: { data: { ...testTask, _id: 'task-2', title: 'Second task' } } });
      }
      return Promise.reject(new Error('Unexpected request'));
    });
    api.put.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Update failed on server' } }
    });

    renderWithProviders(
      <>
        <NavigationControls />
        <Routes>
          <Route path="/tasks/new" element={<TaskForm />} />
          <Route path="/tasks/:id/edit" element={<TaskForm />} />
          <Route path="/tasks" element={<p>Task list page</p>} />
        </Routes>
      </>,
      { route: '/tasks/task-1/edit', store }
    );

    const titleInput = await screen.findByLabelText('Title');
    await waitFor(() => expect(titleInput).toHaveValue('First task'));
    expect(screen.queryByText('Previous save failed')).not.toBeInTheDocument();
    expect(store.getState().tasks.mutationError).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Update Task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Update failed on server');

    await user.click(screen.getByRole('button', { name: 'Switch to task 2' }));
    expect(await screen.findByDisplayValue('Second task')).toBeInTheDocument();
    expect(screen.queryByText('Update failed on server')).not.toBeInTheDocument();
    expect(store.getState().tasks.mutationError).toBeNull();

    api.put.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Second update failed' } }
    });
    await user.click(screen.getByRole('button', { name: 'Update Task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Second update failed');

    await user.click(screen.getByRole('button', { name: 'Open new task' }));
    expect(await screen.findByRole('heading', { name: 'Create Task' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(store.getState().tasks.mutationError).toBeNull();

    api.post.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Create failed on server' } }
    });
    await user.type(screen.getByLabelText('Title'), 'Draft task');
    await user.type(screen.getByLabelText('Description'), 'Draft description');
    await user.click(screen.getByRole('button', { name: 'Create Task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Create failed on server');

    await user.click(screen.getByRole('button', { name: 'Close form' }));
    expect(await screen.findByText('Task list page')).toBeInTheDocument();
    expect(store.getState().tasks.mutationError).toBeNull();
  });

  it('ignores stale out-of-order fetchTask responses when switching edit routes', async () => {
    const user = userEvent.setup();
    let resolveFirstTask;
    let resolveSecondTask;

    api.get.mockImplementation((url) => {
      if (url === '/tasks/task-1') {
        return new Promise((resolve) => { resolveFirstTask = resolve; });
      }
      if (url === '/tasks/task-2') {
        return new Promise((resolve) => { resolveSecondTask = resolve; });
      }
      return Promise.reject(new Error('Unexpected request'));
    });

    function SwitchEditRoute() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate('/tasks/task-2/edit')}>
          Edit task 2
        </button>
      );
    }

    renderWithProviders(
      <>
        <SwitchEditRoute />
        <Routes>
          <Route path="/tasks/:id/edit" element={<TaskForm />} />
        </Routes>
      </>,
      { route: '/tasks/task-1/edit' }
    );

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/tasks/task-1'));
    await user.click(screen.getByRole('button', { name: 'Edit task 2' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/tasks/task-2'));

    resolveSecondTask({ data: { data: { ...testTask, _id: 'task-2', title: 'Fresh task 2' } } });
    expect(await screen.findByDisplayValue('Fresh task 2')).toBeInTheDocument();

    resolveFirstTask({ data: { data: { ...testTask, _id: 'task-1', title: 'Stale task 1' } } });
    await waitFor(() => {
      expect(screen.getByDisplayValue('Fresh task 2')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('Stale task 1')).not.toBeInTheDocument();
    });
  });

  it('keeps task filter controls accessible on desktop and toggles them on mobile', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 0,
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        data: []
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    const searchInput = await screen.findByLabelText('Search tasks');
    expect(searchInput).toHaveClass('pl-10', 'pr-10');

    const filtersPanel = document.getElementById('task-filters-panel');
    expect(filtersPanel).toHaveClass('hidden', 'sm:block');
    expect(filtersPanel).not.toHaveClass('sm:hidden');

    const toggleButton = screen.getByRole('button', { name: 'Filters' });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(filtersPanel).toHaveClass('block', 'sm:block');
  });

  it('sends overdue query parameter from the URL and clears it', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 1,
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        data: [testTask]
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks?overdue=true' }
    );

    expect(await screen.findByLabelText('Due')).toHaveValue('true');
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/tasks', {
        params: expect.objectContaining({ overdue: 'true', page: '1' })
      });
    });

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Due')).toHaveValue('');
      expect(api.get).toHaveBeenLastCalledWith('/tasks', {
        params: expect.objectContaining({ overdue: undefined, page: '1' })
      });
    });
  });

  it('links dashboard Pending, Overdue, and Urgent cards accurately using backend stats', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          totalTasks: 10,
          todoTasks: 2,
          inProgressTasks: 3,
          completedTasks: 5,
          pendingTasks: 5,
          lowPriorityTasks: 2,
          mediumPriorityTasks: 3,
          highPriorityTasks: 4,
          urgentPriorityTasks: 1,
          overdueTasks: 2,
          recentTasks: []
        }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>,
      { route: '/dashboard', store: createAuthenticatedTestStore() }
    );

    expect(await screen.findByRole('link', { name: /Pending\s*5/ })).toHaveAttribute(
      'href',
      '/tasks?status=pending'
    );
    expect(screen.getByRole('link', { name: /Overdue\s*2/ })).toHaveAttribute(
      'href',
      '/tasks?overdue=true'
    );
    expect(screen.getByRole('link', { name: /Urgent\s*1/ })).toHaveAttribute(
      'href',
      '/tasks?priority=urgent'
    );
  });

  it('renders desktop and mobile navigation with valid aria-current and active icon classes', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <Routes>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<p>Dashboard view</p>} />
          <Route path="/tasks" element={<p>Tasks view</p>} />
          <Route path="/profile" element={<p>Profile view</p>} />
        </Route>
      </Routes>,
      { route: '/dashboard', store: createAuthenticatedTestStore() }
    );

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' });
    const tasksLink = screen.getByRole('link', { name: 'Tasks' });
    expect(dashboardLink).toHaveAttribute('aria-current', 'page');
    expect(tasksLink).not.toHaveAttribute('aria-current');

    const dashboardIcon = dashboardLink.querySelector('svg');
    const tasksIcon = tasksLink.querySelector('svg');
    expect(dashboardIcon?.getAttribute('class')).toContain('text-primary-600');
    expect(dashboardIcon?.getAttribute('class')).not.toContain('=>');
    expect(tasksIcon?.getAttribute('class')).toContain('text-neutral-400');
    expect(tasksIcon?.getAttribute('class')).not.toContain('=>');

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    const mobileDashboardLink = mobileNav.querySelector('a[href="/dashboard"]');
    expect(mobileDashboardLink).toHaveAttribute('aria-current', 'page');
    expect(mobileDashboardLink?.querySelector('svg')?.getAttribute('class')).toContain('text-primary-600');
    expect(mobileDashboardLink?.querySelector('svg')?.getAttribute('class')).not.toContain('=>');
  });

  it('displays user-friendly 429 rate-limit messages on login and task list failures', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
      response: {
        status: 429,
        data: { message: 'Too many login attempts. Please wait a few minutes and try again.' }
      }
    });

    const { unmount } = renderWithProviders(<Login />, { route: '/login' });
    await user.type(screen.getByLabelText('Email address'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many login attempts');
    unmount();

    api.get.mockRejectedValueOnce({
      response: {
        status: 429,
        data: { message: 'Too many requests. Please slow down and try again shortly.' }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');
    expect(screen.queryByText('No tasks found')).not.toBeInTheDocument();
  });

  it('displays diagnostic message on SessionUnavailable for non-401 session errors', async () => {
    api.get.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Route not found' } }
    });

    renderWithProviders(<App />, { route: '/dashboard' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to verify your session');
    expect(screen.getByText('Route not found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
