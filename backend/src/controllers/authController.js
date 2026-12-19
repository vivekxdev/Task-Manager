import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import { getAuthCookieOptions } from '../config/security.js';
import { ensurePersonalWorkspace } from '../services/workspaceService.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : email;
    const user = await User.create({ name, email: normalizedEmail, password });
    await ensurePersonalWorkspace(user);

    sendTokenResponse(user, 201, res);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists'
      });
    }
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, message: 'Please provide an email and password' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    sendTokenResponse(user, 200, res);
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    res.clearCookie('token', getAuthCookieOptions());
    return res.status(200).json({ success: true, message: 'User logged out successfully' });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({ success: true, data: toSafeUser(req.user) });
  } catch (error) {
    next(error);
  }
};

const sendTokenResponse = (user, statusCode, res) => {
  const token = user.getSignedJwtToken();
  const tokenExpiry = jwt.decode(token)?.exp;
  if (!tokenExpiry) {
    throw new Error('Authentication token must have an expiration');
  }

  const tokenExpiresAt = tokenExpiry * 1000;
  const cookieLifetimeDays = Number(process.env.JWT_COOKIE_EXPIRE);
  const configuredCookieExpiry = Number.isFinite(cookieLifetimeDays) && cookieLifetimeDays > 0
    ? Date.now() + cookieLifetimeDays * 24 * 60 * 60 * 1000
    : tokenExpiresAt;
  const expiresAt = Math.min(tokenExpiresAt, configuredCookieExpiry);
  const cookieOptions = {
    ...getAuthCookieOptions(),
    expires: new Date(expiresAt),
    maxAge: Math.max(0, expiresAt - Date.now())
  };

  return res.status(statusCode).cookie('token', token, cookieOptions).json({
    success: true,
    user: toSafeUser(user)
  });
};

const toSafeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  defaultWorkspace: user.defaultWorkspace ? user.defaultWorkspace.toString() : null,
  createdAt: user.createdAt
});