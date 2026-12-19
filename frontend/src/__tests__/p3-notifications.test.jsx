import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../services/api';
import Notifications from '../pages/Notifications';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

describe('P3 Notifications UI', () => {
  it('renders notifications, marks all read, and toggles preferences', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation((url) => {
      if (url === '/notifications') {
        return Promise.resolve({
          data: {
            unreadCount: 1,
            data: [{
              id: 'n1',
              type: 'task_assigned',
              title: 'Task assigned to you',
              message: 'Alice assigned "API Docs" to you.',
              link: '/tasks/t1',
              read: false,
              createdAt: '2026-12-19T08:00:00.000Z'
            }]
          }
        });
      }
      if (url === '/notifications/preferences') {
        return Promise.resolve({
          data: {
            data: { inApp: true, taskAssigned: true, taskComments: true, taskStatusChanges: true, invitations: true }
          }
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    api.post.mockResolvedValueOnce({ data: { success: true } });
    api.put.mockResolvedValueOnce({
      data: {
        data: { inApp: true, taskAssigned: false, taskComments: true, taskStatusChanges: true, invitations: true }
      }
    });

    const store = createTestStore({
      auth: {
        user: { id: 'u1', name: 'Bob', email: 'bob@example.test' },
        isAuthenticated: true,
        sessionStatus: 'authenticated',
        sessionCheckStarted: true,
        loading: false,
        error: null
      }
    });

    renderWithProviders(<Notifications />, { route: '/notifications', store });

    expect(await screen.findByText('Task assigned to you')).toBeInTheDocument();
    expect(screen.getByText('1 unread')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/notifications/read-all'));
    expect(screen.getByText('0 unread')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Task assignments'));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/notifications/preferences', { taskAssigned: false }));
  });
});
