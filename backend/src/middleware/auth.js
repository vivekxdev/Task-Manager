import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getAuthCookieOptions } from '../config/security.js';

const sendUnauthorized = (req, res) => {
  if (req.cookies?.token) {
    res.clearCookie('token', getAuthCookieOptions());
  }
  return res.status(401).json({
    success: false,
    message: 'Not authorized to access this route'
  });
};

export const protect = async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return sendUnauthorized(req, res);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return sendUnauthorized(req, res);
    }
    return next(error);
  }

  if (
    !decoded ||
    typeof decoded !== 'object' ||
    !mongoose.isObjectIdOrHexString(decoded.id)
  ) {
    return sendUnauthorized(req, res);
  }

  let user;
  try {
    user = await User.findById(decoded.id);
  } catch (error) {
    return next(error);
  }

  if (!user) {
    return sendUnauthorized(req, res);
  }

  req.user = user;
  return next();
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: `User role ${req.user.role} is not authorized to access this route` });
    }
    next();
  };
};