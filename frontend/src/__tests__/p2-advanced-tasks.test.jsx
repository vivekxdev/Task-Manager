import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import api from '../services/api';
import Tasks from '../pages/Tasks';
import TaskDetails from '../pages/TaskDetails';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

const sampleTask = {
  _id: 't1',
  title: 'Ship Kanban',
  description: 'Build drag and drop board',
  status: 'in_progress',
  priority: 'urgent',
  labels: ['frontend', 'p2'],
  dueDate: new Date().toISOString(),
  attachments: [],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z'
};

describe('P2 advanced task UI', () => {
  it('switches Tasks page between List, Kanban, and Calendar views', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        success: true,
        total: 1,
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        data: [sampleTask]
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
      </Routes>,
      { route: '/tasks' }
    );

    expect(await screen.findByText('Ship Kanban')).toBeInTheDocument();
    expect(screen.getByText('#frontend')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kanban' }));
    expect(screen.getByRole('region', { name: 'To Do' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'In Progress' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Completed' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByRole('region', { name: 'Task calendar' })).toBeInTheDocument();
    expect(screen.getByText('Ship Kanban')).toBeInTheDocument();
  });

  it('renders TaskDetails with subtasks, comments, activity, and attachment notice', async () => {
    const user = userEvent.setup();
    const store = createTestStore({
      auth: {
        user: { id: 'u1', name: 'Alice', email: 'alice@example.test' },
        isAuthenticated: true,
        sessionStatus: 'authenticated',
        sessionCheckStarted: true,
        loading: false,
        error: null
      }
    });

    api.get.mockImplementation((url) => {
      if (url === '/tasks/t1') return Promise.resolve({ data: { data: sampleTask } });
      if (url === '/tasks/t1/subtasks') return Promise.resolve({ data: { data: [] } });
      if (url === '/tasks/t1/comments') return Promise.resolve({ data: { data: [] } });
      if (url === '/tasks/t1/activities') {
        return Promise.resolve({
          data: { data: [{ id: 'a1', action: 'created', details: 'Created task', actor: { name: 'Alice' }, createdAt: '2026-12-01T00:00:00.000Z' }] }
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    api.post.mockImplementation((url) => {
      if (url === '/tasks/t1/comments') {
        return Promise.resolve({
          data: {
            data: {
              id: 'c1',
              content: 'Ready for review',
              author: { id: 'u1', name: 'Alice' },
              createdAt: '2026-12-02T00:00:00.000Z'
            }
          }
        });
      }
      if (url === '/tasks/t1/attachments/signature') {
        return Promise.reject({ response: { status: 503, data: { message: 'Cloudinary is not configured.' } } });
      }
      return Promise.reject(new Error(`Unexpected POST: ${url}`));
    });

    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id" element={<TaskDetails />} />
      </Routes>,
      { route: '/tasks/t1', store }
    );

    expect(await screen.findByRole('heading', { name: 'Ship Kanban' })).toBeInTheDocument();
    expect(await screen.findByText('Created task')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Comment content'), 'Ready for review');
    await user.click(screen.getByRole('button', { name: 'Post Comment' }));
    expect(await screen.findByText('Ready for review')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Upload' }));
    await waitFor(() => {
      expect(screen.getByText('Cloudinary is not configured.')).toBeInTheDocument();
    });
  });
});
