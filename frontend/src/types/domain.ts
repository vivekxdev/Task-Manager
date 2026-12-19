export type WorkspaceRole = 'admin' | 'manager' | 'member';

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string;
  owner: string;
  isPersonal: boolean;
  isArchived: boolean;
  role: WorkspaceRole;
  isDefault: boolean;
  memberCount: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  isOwner: boolean;
  joinedAt: string;
}

export interface WorkspaceInvitationItem {
  id: string;
  workspaceId: string;
  workspaceName?: string;
  email: string;
  role: WorkspaceRole;
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  expiresAt: string;
  createdAt: string;
}

export interface ProjectStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  todoTasks: number;
  progress: number;
}

export interface ProjectItem {
  id: string;
  _id: string;
  workspace: string;
  name: string;
  description: string;
  status: ProjectStatus;
  deadline: string | null;
  members: Array<{ id: string; name: string; email: string } | string>;
  createdBy: string;
  isArchived: boolean;
  archivedAt: string | null;
  stats: ProjectStats;
  createdAt: string;
  updatedAt: string;
}
