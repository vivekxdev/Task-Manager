import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import api from '../services/api';
import Workspaces from '../pages/Workspaces';
import Team from '../pages/Team';
import Invitations from '../pages/Invitations';
import Projects from '../pages/Projects';
import ProjectDetails from '../pages/ProjectDetails';
import { createTestStore, renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

const testUser = { id: 'u1', name: 'Alice Admin', email: 'alice@example.test' };
const wsPersonal = {
  id: 'ws1',
  name: "Alice's Workspace",
  description: 'Personal default',
  owner: 'u1',
  isPersonal: true,
  isArchived: false,
  role: 'admin',
  isDefault: true,
  memberCount: 1,
  projectCount: 1
};
const wsMember = {
  ...wsPersonal,
  id: 'ws2',
  name: 'Shared Team',
  isPersonal: false,
  role: 'member',
  isDefault: false,
  memberCount: 3
};

const baseStore = (overrides = {}) => createTestStore({
  auth: {
    user: testUser,
    isAuthenticated: true,
    sessionStatus: 'authenticated',
    sessionCheckStarted: true,
    loading: false,
    error: null
  },
  workspaces: {
    workspaces: [wsPersonal],
    activeWorkspaceId: 'ws1',
    members: [],
    workspaceInvitations: [],
    myInvitations: [],
    loading: false,
    membersLoading: false,
    invitationsLoading: false,
    error: null,
    ...overrides
  }
});

describe('P1 frontend pages', () => {
  it('creates a workspace and displays active workspace settings for admins', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: { data: { ...wsMember, id: 'ws-new', name: 'Design Org', role: 'admin' } }
    });

    renderWithProviders(<Workspaces />, { route: '/workspaces', store: baseStore() });

    expect(screen.getByText("Alice's Workspace")).toBeInTheDocument();
    expect(screen.getByText('Active Workspace Settings')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name', { selector: '#new-ws-name' }), 'Design Org');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/workspaces', { name: 'Design Org', description: '' });
    });
    expect(await screen.findByText('Design Org')).toBeInTheDocument();
  });

  it('enforces role-aware UI on Team page', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/members')) {
        return Promise.resolve({
          data: {
            data: [{ id: 'm1', userId: 'u1', name: 'Alice Admin', email: 'alice@example.test', role: 'member', isOwner: false }]
          }
        });
      }
      return Promise.resolve({ data: { data: [] } });
    });

    renderWithProviders(<Team />, {
      route: '/team',
      store: baseStore({ workspaces: [wsMember], activeWorkspaceId: 'ws2' })
    });

    expect(await screen.findByText('Alice Admin')).toBeInTheDocument();
    expect(screen.getByText(/Only workspace admins and managers can invite/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send Invitation' })).not.toBeInTheDocument();
  });

  it('accepts incoming workspace invitations', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation((url) => {
      if (url === '/invitations') {
        return Promise.resolve({
          data: {
            data: [{ id: 'inv1', workspaceId: 'ws2', workspaceName: 'Shared Team', email: testUser.email, role: 'member', status: 'pending' }]
          }
        });
      }
      return Promise.resolve({ data: { data: [wsPersonal, wsMember] } });
    });
    api.post.mockResolvedValueOnce({
      data: { data: { workspaceId: 'ws2', workspaceName: 'Shared Team', role: 'member' } }
    });

    renderWithProviders(<Invitations />, { route: '/invitations', store: baseStore() });

    expect(await screen.findByText('Shared Team')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/invitations/inv1/accept');
    });
    expect(await screen.findByText('No pending invitations')).toBeInTheDocument();
  });

  it('lists projects with backend progress and allows admins to create a project', async () => {
    const user = userEvent.setup();
    const project = {
      id: 'p1',
      _id: 'p1',
      workspace: 'ws1',
      name: 'Mobile App',
      description: 'iOS and Android launch',
      status: 'active',
      deadline: '2027-03-01T00:00:00.000Z',
      members: [{ id: 'u1', name: 'Alice Admin', email: 'alice@example.test' }],
      isArchived: false,
      stats: { totalTasks: 4, completedTasks: 3, inProgressTasks: 1, todoTasks: 0, progress: 75 }
    };

    api.get.mockResolvedValueOnce({ data: { data: [project] } });
    api.post.mockResolvedValueOnce({ data: { data: { ...project, id: 'p2', _id: 'p2', name: 'Web Portal' } } });

    renderWithProviders(<Projects />, { route: '/projects', store: baseStore() });

    expect(await screen.findByText('Mobile App')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New Project' }));
    await user.type(screen.getByLabelText('Name'), 'Web Portal');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/workspaces/ws1/projects', expect.objectContaining({ name: 'Web Portal' }));
    });
    expect(await screen.findByText('Web Portal')).toBeInTheDocument();
  });

  it('renders ProjectDetails with progress, tasks, and Add Task link', async () => {
    const project = {
      id: 'p1',
      _id: 'p1',
      workspace: 'ws1',
      name: 'API v2',
      description: 'Backend rewrite',
      status: 'active',
      deadline: null,
      members: [{ id: 'u1', name: 'Alice Admin', email: 'alice@example.test' }],
      isArchived: false,
      stats: { totalTasks: 1, completedTasks: 0, inProgressTasks: 1, todoTasks: 0, progress: 0 }
    };

    api.get.mockImplementation((url) => {
      if (url === '/workspaces/ws1/projects/p1') return Promise.resolve({ data: { data: project } });
      if (url === '/workspaces/ws1/members') return Promise.resolve({ data: { data: [] } });
      if (url === '/tasks') {
        return Promise.resolve({
          data: {
            success: true,
            total: 1,
            pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
            data: [{
              _id: 't1',
              title: 'Add rate limits',
              description: 'Protect endpoints',
              status: 'in_progress',
              priority: 'high',
              dueDate: null,
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z'
            }]
          }
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderWithProviders(
      <Routes>
        <Route path="/projects/:projectId" element={<ProjectDetails />} />
      </Routes>,
      { route: '/projects/p1', store: baseStore() }
    );

    expect(await screen.findByRole('heading', { name: 'API v2' })).toBeInTheDocument();
    expect(await screen.findByText('Add rate limits')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add Task' })).toHaveAttribute('href', '/tasks/new?project=p1');
  });
});
