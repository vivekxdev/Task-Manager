import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import api from '../services/api';
import AiAssistant from '../pages/AiAssistant';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

describe('P4 AI Assistant UI', () => {
  it('renders provider configuration state and real productivity insights', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/ai/status') {
        return Promise.resolve({ data: { data: { configured: false, provider: null, model: null } } });
      }
      if (url === '/ai/productivity-insights') {
        return Promise.resolve({
          data: {
            data: {
              completionRate: 60,
              insights: ['Overall completion rate is 60% (3 of 5 tasks completed).']
            }
          }
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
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

    renderWithProviders(<AiAssistant />, { route: '/ai', store });

    expect(await screen.findByText(/External AI not configured/i)).toBeInTheDocument();
    expect(await screen.findByText(/60% complete/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate Suggestion' })).toBeDisabled();
  });
});
