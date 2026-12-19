import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  EyeSlashIcon
} from '@heroicons/react/24/outline';
import api from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';
import PasswordStrength from '../components/auth/PasswordStrength';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!password) newErrors.password = 'New password is required';
    else if (password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    else if (password.length > 128) newErrors.password = 'Password cannot exceed 128 characters';
    if (password !== confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !token || !validate()) return;

    setServerError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/reset-password', { token, password });
      setSuccessMessage(
        response.data?.message || 'Your password has been reset successfully. You can now sign in.'
      );
    } catch (err) {
      setServerError(
        err?.response?.data?.message ||
        'This password reset link is invalid, expired, or has already been used.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={token ? 'Choose a strong new password for your account.' : 'A valid password reset link is required.'}
      footer={(
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-neutral-600 hover:text-neutral-900 transition-colors">
          <ArrowLeftIcon className="w-4 h-4" aria-hidden="true" />
          Back to Login
        </Link>
      )}
    >
      {!token ? (
        <div className="text-center space-y-4 py-2" role="alert">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-warning-50 text-warning-600 flex items-center justify-center">
            <ExclamationTriangleIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-neutral-900">Invalid reset link</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              This link is missing a reset token. Please request a new password reset email.
            </p>
          </div>
          <Link to="/forgot-password" className="btn-primary btn-sm inline-flex">
            Request new link
          </Link>
        </div>
      ) : successMessage ? (
        <div className="text-center space-y-4 py-2" role="status">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-success-50 text-success-600 flex items-center justify-center">
            <CheckCircleIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-neutral-900">Password updated</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">{successMessage}</p>
          </div>
          <Link to="/login" className="btn-primary w-full justify-center">
            Go to Login
          </Link>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="bg-danger-50 border border-danger-200 text-danger-700 px-3.5 py-2.5 rounded-lg text-sm space-y-2" role="alert">
              <p>{serverError}</p>
              <Link to="/forgot-password" className="inline-block font-semibold underline hover:text-danger-800">
                Request a new reset link
              </Link>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="new-password" className="label">New password</label>
            <div className="relative">
              <input
                id="new-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Enter a new password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
                }}
                className={`input pr-10 ${errors.password ? 'input-error' : ''}`}
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'new-password-error' : undefined}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600 rounded"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p id="new-password-error" className="form-error text-xs" role="alert">{errors.password}</p>
            )}
            <PasswordStrength password={password} />
          </div>

          <div className="form-group">
            <label htmlFor="confirm-new-password" className="label">Confirm new password</label>
            <div className="relative">
              <input
                id="confirm-new-password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: null }));
                }}
                className={`input pr-10 ${errors.confirmPassword ? 'input-error' : ''}`}
                aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                aria-describedby={errors.confirmPassword ? 'confirm-new-password-error' : undefined}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600 rounded"
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirmPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p id="confirm-new-password-error" className="form-error text-xs" role="alert">{errors.confirmPassword}</p>
            )}
          </div>

          <button type="submit" disabled={loading} className="w-full btn-primary py-2.5 mt-1">
            {loading ? <LoadingSpinner size="sm" /> : 'Reset Password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
