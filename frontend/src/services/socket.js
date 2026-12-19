import { io } from 'socket.io-client';

let socket = null;
let currentWorkspaceId = null;

const getSocketUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL || '';
  if (apiUrl.startsWith('http://') || apiUrl.startsWith('https://')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return window.location.origin;
};

export const connectSocket = ({
  onConnect,
  onDisconnect,
  onNotification,
  onPresence,
  onTaskEvent,
  onProjectEvent
} = {}) => {
  if (socket) return socket;

  socket = io(getSocketUrl(), {
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 2000
  });

  socket.on('connect', () => {
    if (currentWorkspaceId) {
      socket.emit('workspace:join', currentWorkspaceId);
    }
    onConnect?.();
  });

  socket.on('disconnect', () => {
    onDisconnect?.();
  });

  socket.on('connect_error', () => {
    onDisconnect?.();
  });

  socket.on('notification:new', (payload) => {
    onNotification?.(payload);
  });

  socket.on('presence:update', (payload) => {
    onPresence?.(payload);
  });

  ['task:created', 'task:updated', 'task:deleted'].forEach((evt) => {
    socket.on(evt, (payload) => onTaskEvent?.(evt, payload));
  });

  ['project:created', 'project:updated', 'project:archived'].forEach((evt) => {
    socket.on(evt, (payload) => onProjectEvent?.(evt, payload));
  });

  return socket;
};

export const joinWorkspaceRoom = (workspaceId) => {
  currentWorkspaceId = workspaceId || null;
  if (!socket || !workspaceId) return;
  socket.emit('workspace:join', workspaceId);
};

export const leaveWorkspaceRoom = (workspaceId) => {
  if (currentWorkspaceId === workspaceId) currentWorkspaceId = null;
  if (!socket || !workspaceId) return;
  socket.emit('workspace:leave', workspaceId);
};

export const disconnectSocket = () => {
  currentWorkspaceId = null;
  if (!socket) return;
  socket.disconnect();
  socket = null;
};
