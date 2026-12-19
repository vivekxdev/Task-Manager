import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import api from '../services/api';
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

describe('P5 Analytics UI', () => {
  it('renders summary metrics and overdue report table from API', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          summary: {
            totalTasks: 10,
            todoTasks: 2,
            inProgressTasks: 3,
            completedTasks: 5,
            overdueTasks: 1,
            urgentOpenTasks: 1,
            completionRate: 50
          },
          statusDistribution: [
            { name: 'To Do', value: 2 },
            { name: 'In Progress', value: 3 },
            { name: 'Completed', value: 5 }
          ],
          priorityDistribution: [
            { name: 'Low', value: 2 },
            { name: 'Medium', value: 3 },
            { name: 'High', value: 4 },
            { name: 'Urgent', value: 1 }
          ],
          projectProgress: [
            { id: 'p1', name: 'Core Platform', progress: 50 }
          ],
          workloadDistribution: [
            { userId: 'u1', name: 'Alice', assignedTasks: 10, completedTasks: 5, openTasks: 5 }
          ],
          overdueTasksList: [
            { id: 't1', title: 'Overdue migration', priority: 'urgent', status: 'in_progress', dueDate: '2024-01-10T00:00:00.000Z' }
          ],
          completionTrend: [
            { date: '12-19', completed: 2 }
          ]
        }
      }
    });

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

    renderWithProviders(<Analytics />, { route: '/analytics', store });

    expect(await screen.findByRole('heading', { name: 'Analytics & Reports' })).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Overdue migration' })).toHaveAttribute('href', '/tasks/t1');
  });
});
