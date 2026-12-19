import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import WorkspaceMembership from '../models/WorkspaceMembership.js';
import { getAllowedOrigins } from '../config/security.js';

let ioInstance = null;
const workspacePresence = new Map();

const parseCookieHeader = (cookieHeader = '') => {
  const cookies = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(value);
      } catch {
        cookies[key] = value;
      }
    }
  }
  return cookies;
};

const getOnlineUserIds = (workspaceId) => {
  const members = workspacePresence.get(workspaceId);
  return members ? [...members.keys()] : [];
};

const addPresence = (workspaceId, userId, socketId) => {
  if (!workspacePresence.has(workspaceId)) {
    workspacePresence.set(workspaceId, new Map());
  }
  const members = workspacePresence.get(workspaceId);
  if (!members.has(userId)) {
    members.set(userId, new Set());
  }
  members.get(userId).add(socketId);
};

const removePresence = (workspaceId, userId, socketId) => {
  const members = workspacePresence.get(workspaceId);
  if (!members) return;
  const sockets = members.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      members.delete(userId);
    }
  }
  if (members.size === 0) {
    workspacePresence.delete(workspaceId);
  }
};

export const initSocketServer = (httpServer) => {
  const allowedOrigins = getAllowedOrigins();
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (origin && !allowedOrigins.includes(origin)) {
        return next(new Error('Origin not allowed'));
      }

      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies.token;
      if (!token) {
        return next(new Error('Unauthorized'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded || typeof decoded !== 'object' || !mongoose.isObjectIdOrHexString(decoded.id)) {
        return next(new Error('Unauthorized'));
      }

      const user = await User.findById(decoded.id).select('_id name email');
      if (!user) {
        return next(new Error('Unauthorized'));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email
      };
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const joinedWorkspaces = new Set();
    socket.join(`user:${socket.user.id}`);

    socket.on('workspace:join', async (workspaceId, ack) => {
      try {
        if (!mongoose.isObjectIdOrHexString(workspaceId)) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Invalid workspace ID' });
          return;
        }

        const membership = await WorkspaceMembership.findOne({
          workspace: workspaceId,
          user: socket.user.id
        }).select('_id role');
        if (!membership) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Forbidden' });
          return;
        }

        const wsKey = String(workspaceId);
        socket.join(`workspace:${wsKey}`);
        joinedWorkspaces.add(wsKey);
        addPresence(wsKey, socket.user.id, socket.id);
        io.to(`workspace:${wsKey}`).emit('presence:update', {
          workspaceId: wsKey,
          onlineUserIds: getOnlineUserIds(wsKey)
        });
        if (typeof ack === 'function') {
          ack({ ok: true, onlineUserIds: getOnlineUserIds(wsKey) });
        }
      } catch {
        if (typeof ack === 'function') ack({ ok: false, message: 'Unable to join workspace' });
      }
    });

    socket.on('workspace:leave', (workspaceId) => {
      const wsKey = String(workspaceId);
      socket.leave(`workspace:${wsKey}`);
      joinedWorkspaces.delete(wsKey);
      removePresence(wsKey, socket.user.id, socket.id);
      io.to(`workspace:${wsKey}`).emit('presence:update', {
        workspaceId: wsKey,
        onlineUserIds: getOnlineUserIds(wsKey)
      });
    });

    socket.on('disconnect', () => {
      for (const wsKey of joinedWorkspaces) {
        removePresence(wsKey, socket.user.id, socket.id);
        io.to(`workspace:${wsKey}`).emit('presence:update', {
          workspaceId: wsKey,
          onlineUserIds: getOnlineUserIds(wsKey)
        });
      }
    });
  });

  ioInstance = io;
  return io;
};

export const emitUserEvent = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

export const emitWorkspaceEvent = (workspaceId, event, payload) => {
  if (!ioInstance || !workspaceId) return;
  ioInstance.to(`workspace:${String(workspaceId)}`).emit(event, payload);
};

export const closeSocketServer = async () => {
  if (!ioInstance) return;
  await new Promise((resolve) => ioInstance.close(resolve));
  ioInstance = null;
  workspacePresence.clear();
};
