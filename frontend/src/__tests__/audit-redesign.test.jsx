import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../services/api';
import Profile from '../pages/Profile';
import Analytics from '../pages/Analytics';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

const authStore = () => createTestStore({
  auth: {
    user: { id: 'u1', name: 'Alice Tester', email: 'alice@example.test', createdAt: '2026-01-01T00:00:00.000Z' },
    isAuthenticated: true,
    sessionStatus: 'authenticated',
    sessionCheckStarted: true,
    loading: false,
    error: null
  }
});

describe('UI/UX Redesign & Regression Flows', () => {
  it('updates display name and changes password from Profile page', async () => {
    const user = userEvent.setup();
    api.put.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            data: { id: 'u1', name: 'Alice Renamed', email: 'alice@example.test', createdAt: '2026-01-01T00:00:00.000Z' }
          }
        });
      }
      if (url === '/auth/password') {
        return Promise.resolve({
          data: {
            user: { id: 'u1', name: 'Alice Renamed', email: 'alice@example.test', createdAt: '2026-01-01T00:00:00.000Z' }
          }
        });
      }
      return Promise.reject(new Error(`Unexpected PUT: ${url}`));
    });

    const store = authStore();
    renderWithProviders(<Profile />, { route: '/profile', store });

    const nameInput = screen.getByLabelText('Full Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Alice Renamed');
    await user.click(screen.getByRole('button', { name: 'Save Profile' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/auth/me', { name: 'Alice Renamed' });
    });
    expect(store.getState().auth.user.name).toBe('Alice Renamed');

    await user.click(screen.getByRole('button', { name: 'Security' }));
    await user.type(screen.getByLabelText('Current Password'), 'oldpass123');
    await user.type(screen.getByLabelText('New Password'), 'newpass123');
    await user.type(screen.getByLabelText('Confirm New Password'), 'newpass123');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/auth/password', {
        currentPassword: 'oldpass123',
        newPassword: 'newpass123'
      });
    });
  });

  it('requests updated date range when switching Analytics trend buttons', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      data: {
        data: {
          summary: {
            totalTasks: 4, todoTasks: 1, inProgressTasks: 1, completedTasks: 2,
            overdueTasks: 0, urgentOpenTasks: 0, completionRate: 50
          },
          statusDistribution: [{ name: 'To Do', value: 1 }, { name: 'In Progress', value: 1 }, { name: 'Completed', value: 2 }],
          priorityDistribution: [{ name: 'Low', value: 1 }, { name: 'Medium', value: 2 }, { name: 'High', value: 1 }, { name: 'Urgent', value: 0 }],
          projectProgress: [],
          workloadDistribution: [],
          overdueTasksList: [],
          completionTrend: [{ date: '12-19', completed: 1 }]
        }
      }
    });

    renderWithProviders(<Analytics />, { route: '/analytics', store: authStore() });
    expect(await screen.findByText('7-Day Completion Trend')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '30D' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/analytics/overview', { params: { days: 30 } });
    });
    expect(await screen.findByText('30-Day Completion Trend')).toBeInTheDocument();
  });
});
