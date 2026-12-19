import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import api from '../services/api';
import Login from '../pages/Login';
import Register from '../pages/Register';
import ForgotPassword from '../pages/ForgotPassword';
import ResetPassword from '../pages/ResetPassword';
import { renderWithProviders } from '../test/testUtils';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

describe('Centered Auth Pages & Password Reset UI', () => {
  it('renders Login without any split-screen panel and toggles password visibility', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Routes>,
      { route: '/login' }
    );

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    const pwdInput = screen.getByLabelText('Password');
    expect(pwdInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pwdInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('link', { name: 'Forgot password?' }));
    expect(await screen.findByRole('heading', { name: 'Forgot your password?' })).toBeInTheDocument();
  });

  it('renders Register without a side panel and shows password strength & visibility controls', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/register' });

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Password'), 'StrongPass123!');
    expect(screen.getByText(/Strong/)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText('Confirm Password');
    expect(confirmInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(confirmInput).toHaveAttribute('type', 'text');
  });

  it('validates and submits ForgotPassword with generic confirmation', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        message: 'If an account exists for that email, a password reset link has been sent.'
      }
    });

    renderWithProviders(<ForgotPassword />, { route: '/forgot-password' });

    await user.type(screen.getByLabelText('Email address'), 'bad-email');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email address');
    expect(api.post).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Email address'));
    await user.type(screen.getByLabelText('Email address'), 'user@example.test');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'user@example.test' });
    });
    expect(await screen.findByText(/If an account exists for that email/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Login' })).toHaveAttribute('href', '/login');
  });

  it('handles missing token, validation errors, API failures, and successful ResetPassword', async () => {
    const user = userEvent.setup();

    const { unmount } = renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>,
      { route: '/reset-password' }
    );
    expect(screen.getByText('Invalid reset link')).toBeInTheDocument();
    unmount();

    api.post.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'This password reset link is invalid, expired, or has already been used.' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>,
      { route: '/reset-password?token=' + 'a'.repeat(64) }
    );

    await user.type(screen.getByLabelText('New password'), '123');
    await user.type(screen.getByLabelText('Confirm new password'), '456');
    await user.click(screen.getByRole('button', { name: 'Reset Password' }));
    expect(await screen.findByText('Password must be at least 6 characters')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('New password'));
    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('New password'), 'ValidPass123');
    await user.type(screen.getByLabelText('Confirm new password'), 'ValidPass123');
    await user.click(screen.getByRole('button', { name: 'Reset Password' }));

    expect(await screen.findByText(/invalid, expired, or has already been used/i)).toBeInTheDocument();

    api.post.mockResolvedValueOnce({
      data: { success: true, message: 'Your password has been reset successfully. You can now sign in.' }
    });
    await user.click(screen.getByRole('button', { name: 'Reset Password' }));

    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Login' })).toHaveAttribute('href', '/login');
  });
});
