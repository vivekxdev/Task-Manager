import express from 'express';
import { register, login, logout, getMe } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validateLogin, validateRegistration } from '../middleware/authValidation.js';

export const createAuthRoutes = ({ loginLimiter, registerLimiter, apiLimiter } = {}) => {
  const router = express.Router();
  const apply = (limiter) => (limiter ? [limiter] : []);

  router.post('/register', ...apply(registerLimiter), validateRegistration, register);
  router.post('/login', ...apply(loginLimiter), validateLogin, login);
  router.post('/logout', ...apply(apiLimiter), logout);
  router.get('/me', ...apply(apiLimiter), protect, getMe);

  return router;
};

export default createAuthRoutes();
