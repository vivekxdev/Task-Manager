import { io } from 'socket.io-client';

let socket = null;

const getSocketUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL || '';
  if (apiUrl.startsWith('http://') || apiUrl.startsWith('https://')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return window.location.origin;
};

export const connectSocket = ({ onConnect, onDisconnect, onNotification, onPresence } = {}) => {
  if (socket) return socket;

  socket = io(getSocketUrl(), {
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000
  });

  socket.on('connect', () => {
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

  return socket;
};

export const joinWorkspaceRoom = (workspaceId) => {
  if (!socket || !workspaceId) return;
  socket.emit('workspace:join', workspaceId);
};

export const leaveWorkspaceRoom = (workspaceId) => {
  if (!socket || !workspaceId) return;
  socket.emit('workspace:leave', workspaceId);
};

export const disconnectSocket = () => {
  if (!socket) return;
  socket.disconnect();
  socket = null;
};
