import express from 'express';
import {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import {
  validateForgotPassword,
  validateLogin,
  validatePasswordChange,
  validateProfileUpdate,
  validateRegistration,
  validateResetPassword
} from '../middleware/authValidation.js';

export const createAuthRoutes = ({
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  apiLimiter
} = {}) => {
  const router = express.Router();
  const apply = (limiter) => (limiter ? [limiter] : []);

  router.post('/register', ...apply(registerLimiter), validateRegistration, register);
  router.post('/login', ...apply(loginLimiter), validateLogin, login);
  router.post('/logout', ...apply(apiLimiter), logout);
  router.post('/forgot-password', ...apply(forgotPasswordLimiter), validateForgotPassword, forgotPassword);
  router.post('/reset-password', ...apply(resetPasswordLimiter), validateResetPassword, resetPassword);
  router.get('/me', ...apply(apiLimiter), protect, getMe);
  router.put('/me', ...apply(apiLimiter), protect, validateProfileUpdate, updateProfile);
  router.put('/password', ...apply(loginLimiter), protect, validatePasswordChange, changePassword);

  return router;
};

export default createAuthRoutes();
