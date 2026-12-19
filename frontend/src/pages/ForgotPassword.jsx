import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import api from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setEmailError('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setEmailError('Enter a valid email address');
      return;
    }

    setEmailError('');
    setServerError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/forgot-password', { email: normalized });
      setSubmittedMessage(
        response.data?.message ||
        'If an account exists for that email, a password reset link has been sent.'
      );
    } catch (err) {
      setServerError(
        err?.response?.data?.message || 'Unable to process your request right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter the email associated with your account and we'll send you a reset link."
      footer={(
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-neutral-600 hover:text-neutral-900 transition-colors">
          <ArrowLeftIcon className="w-4 h-4" aria-hidden="true" />
          Back to Login
        </Link>
      )}
    >
      {submittedMessage ? (
        <div className="text-center space-y-4 py-2" role="status">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-success-50 text-success-600 flex items-center justify-center">
            <CheckCircleIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-neutral-900">Check your email</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">{submittedMessage}</p>
          </div>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => {
              setSubmittedMessage('');
              setEmail('');
            }}
          >
            Send another link
          </button>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="bg-danger-50 border border-danger-200 text-danger-700 px-3.5 py-2.5 rounded-lg text-sm" role="alert">
              {serverError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="reset-email" className="label">Email address</label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
              }}
              className={`input ${emailError ? 'input-error' : ''}`}
              aria-invalid={emailError ? 'true' : 'false'}
              aria-describedby={emailError ? 'reset-email-error' : undefined}
              disabled={loading}
            />
            {emailError && (
              <p id="reset-email-error" className="form-error text-xs" role="alert">{emailError}</p>
            )}
          </div>

          <button type="submit" disabled={loading} className="w-full btn-primary py-2.5">
            {loading ? <LoadingSpinner size="sm" /> : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
