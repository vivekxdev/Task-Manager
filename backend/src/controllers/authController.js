import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import { getAuthCookieOptions } from '../config/security.js';
import { ensurePersonalWorkspace } from '../services/workspaceService.js';
import { getAppBaseUrl, sendPasswordResetEmail } from '../services/emailService.js';
import { disconnectUserSockets } from '../realtime/socketServer.js';

const GENERIC_RESET_MESSAGE = 'If an account exists for that email, a password reset link has been sent.';

const hashResetToken = (rawToken) => (
  crypto.createHash('sha256').update(String(rawToken)).digest('hex')
);

const getResetTokenTtlMinutes = () => {
  const configured = Number(process.env.PASSWORD_RESET_TOKEN_MINUTES);
  if (Number.isFinite(configured) && configured >= 5 && configured <= 60) {
    return Math.round(configured);
  }
  return 20;
};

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

export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: req.body.name },
      { returnDocument: 'after', runValidators: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.status(200).json({ success: true, data: toSafeUser(user) });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.passwordChangedAt = new Date();
    await user.save();
    disconnectUserSockets(user._id);

    return sendTokenResponse(user, 200, res);
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '_id name email passwordResetTokenHash passwordResetExpiresAt passwordResetUsedAt'
    );

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);
      const ttlMinutes = getResetTokenTtlMinutes();
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = expiresAt;
      user.passwordResetUsedAt = null;
      await user.save();

      const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
          expiresInMinutes: ttlMinutes
        });
      } catch {
        // Never leak delivery/provider failures or account existence to callers.
      }
    }

    return res.status(200).json({
      success: true,
      message: GENERIC_RESET_MESSAGE
    });
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const tokenHash = hashResetToken(token.trim());
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const now = new Date();

    const updatedUser = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: now },
        passwordResetUsedAt: null
      },
      {
        $set: {
          password: hashedPassword,
          passwordChangedAt: now,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          passwordResetUsedAt: now
        },
        $inc: { tokenVersion: 1 }
      },
      { returnDocument: 'after' }
    );

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link is invalid, expired, or has already been used.'
      });
    }

    disconnectUserSockets(updatedUser._id);
    res.clearCookie('token', getAuthCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully. You can now sign in.'
    });
  } catch (error) {
    return next(error);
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