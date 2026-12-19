import { body, validationResult } from 'express-validator';

const sendValidationErrors = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: result.array().map(({ path, msg }) => ({
      field: `body.${path}`,
      message: msg
    }))
  });
};

export const validateRegistration = [
  body('name')
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  body('email')
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email is required'),
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters'),
  sendValidationErrors
];

export const validateLogin = [
  body('email')
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email is required'),
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .notEmpty()
    .withMessage('Password is required')
    .bail()
    .isLength({ max: 128 })
    .withMessage('Password cannot exceed 128 characters'),
  sendValidationErrors
];

export const validateProfileUpdate = [
  body('name')
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  sendValidationErrors
];

export const validatePasswordChange = [
  body('currentPassword')
    .isString()
    .withMessage('Current password must be a string')
    .bail()
    .notEmpty()
    .withMessage('Current password is required')
    .bail()
    .isLength({ max: 128 })
    .withMessage('Current password cannot exceed 128 characters'),
  body('newPassword')
    .isString()
    .withMessage('New password must be a string')
    .bail()
    .isLength({ min: 6, max: 128 })
    .withMessage('New password must be between 6 and 128 characters'),
  sendValidationErrors
];

export const validateForgotPassword = [
  body('email')
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email is required'),
  sendValidationErrors
];

export const validateResetPassword = [
  body('token')
    .isString()
    .withMessage('Reset token must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Reset token is required')
    .bail()
    .isLength({ min: 32, max: 256 })
    .withMessage('Reset token is invalid'),
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters'),
  sendValidationErrors
];
