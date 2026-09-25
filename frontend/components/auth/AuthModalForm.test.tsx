import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type React from 'react';
import { AuthModalForm } from './AuthModalForm';

const auth = { login: vi.fn(), register: vi.fn() };
const toast = { error: vi.fn(), success: vi.fn() };
const router = { push: vi.fn() };

vi.mock('@/components/providers/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => toast }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => router,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign((key: string) => key, { rich: (key: string) => key }),
}));
vi.mock('@/lib/auth', () => ({ authService: { getCurrentUser: vi.fn() } }));
vi.mock('@/lib/api/authApi', () => ({
  authApi: { forgotPassword: vi.fn(), resendVerificationEmailByAddress: vi.fn() },
}));

import { authService } from '@/lib/auth';
import { authApi } from '@/lib/api/authApi';

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
const submitButton = (label: string) => screen.getByRole('button', { name: label }) as HTMLButtonElement;
const submit = async (label: string) => {
  await act(async () => { fireEvent.click(submitButton(label)); });
};

function renderForm(props: Partial<React.ComponentProps<typeof AuthModalForm>> = {}) {
  const onClose = vi.fn();
  const utils = render(<AuthModalForm mode="login" isOpen onClose={onClose} {...props} />);
  return { ...utils, onClose };
}

describe('AuthModalForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('login', () => {
    it('enables submit only with a valid email and a password', () => {
      renderForm();
      expect(submitButton('login_btn').disabled).toBe(true);

      type('email_placeholder', 'not-an-email');
      type('password_placeholder', 'x');
      expect(submitButton('login_btn').disabled).toBe(true);
      expect(screen.getByText('email_error')).toBeTruthy();

      type('email_placeholder', 'climber@example.com');
      expect(submitButton('login_btn').disabled).toBe(false);
    });

    it('logs in, closes, and sends users with an unfinished profile to profile setup', async () => {
      auth.login.mockResolvedValue(undefined);
      vi.mocked(authService.getCurrentUser).mockResolvedValue({ is_profile_completed: false } as never);
      const { onClose } = renderForm();

      type('email_placeholder', 'climber@example.com');
      type('password_placeholder', 'secret');
      await submit('login_btn');

      expect(auth.login).toHaveBeenCalledWith({ username: 'climber@example.com', password: 'secret' });
      expect(onClose).toHaveBeenCalled();
      expect(router.push).toHaveBeenCalledWith('/profile-setup');
    });

    it('stays open when login fails', async () => {
      auth.login.mockRejectedValue(new Error('LOGIN_BAD_CREDENTIALS'));
      const { onClose } = renderForm();

      type('email_placeholder', 'climber@example.com');
      type('password_placeholder', 'wrong');
      await submit('login_btn');

      expect(onClose).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
      expect(submitButton('login_btn').disabled).toBe(false);
    });
  });

  describe('register', () => {
    it('requires a 2+ char name and a strong password, showing the checklist', () => {
      renderForm({ mode: 'register' });

      type('full_name_placeholder', 'A');
      type('email_placeholder', 'climber@example.com');
      type('password_placeholder', 'weakpass');
      expect(screen.getByText('min_2_chars')).toBeTruthy();
      expect(screen.getByText(/uppercase_letter/)).toBeTruthy();
      expect(submitButton('register_btn').disabled).toBe(true);

      type('full_name_placeholder', 'Adam');
      type('password_placeholder', 'Strong1pass');
      expect(submitButton('register_btn').disabled).toBe(false);
    });

    it('registers and shows the success screen, from which the user can resend or go to login', async () => {
      auth.register.mockResolvedValue(undefined);
      vi.mocked(authApi.resendVerificationEmailByAddress).mockResolvedValue(undefined as never);
      const onSwitchMode = vi.fn();
      const onRegisteredSuccessChange = vi.fn();
      renderForm({ mode: 'register', onSwitchMode, onRegisteredSuccessChange });

      type('full_name_placeholder', 'Adam');
      type('email_placeholder', 'climber@example.com');
      type('password_placeholder', 'Strong1pass');
      await submit('register_btn');

      expect(auth.register).toHaveBeenCalledWith({ email: 'climber@example.com', password: 'Strong1pass', full_name: 'Adam' });
      expect(screen.getByText('register_success_title')).toBeTruthy();
      expect(onRegisteredSuccessChange).toHaveBeenCalledWith(true);

      await act(async () => { fireEvent.click(screen.getByText('resend_email_btn')); });
      expect(authApi.resendVerificationEmailByAddress).toHaveBeenCalledWith('climber@example.com');
      expect(toast.success).toHaveBeenCalledWith('email_resent');

      fireEvent.click(screen.getByText('go_to_login'));
      expect(onSwitchMode).toHaveBeenCalledWith('login');
    });
  });

  describe('forgot password', () => {
    it('prefills the email, submits, and shows the confirmation', async () => {
      vi.mocked(authApi.forgotPassword).mockResolvedValue(undefined as never);
      const onForgotPasswordChange = vi.fn();
      renderForm({ onForgotPasswordChange });

      type('email_placeholder', 'climber@example.com');
      fireEvent.click(screen.getByText('forgot_password_link'));

      expect(onForgotPasswordChange).toHaveBeenCalledWith(true);
      expect((screen.getByPlaceholderText('email_placeholder') as HTMLInputElement).value).toBe('climber@example.com');

      await submit('forgot_password_submit');
      expect(authApi.forgotPassword).toHaveBeenCalledWith('climber@example.com');
      expect(screen.getByText('forgot_password_success_title')).toBeTruthy();
    });

    it('shows an error toast and stays on the form when the request fails', async () => {
      vi.mocked(authApi.forgotPassword).mockRejectedValue(new Error('network'));
      renderForm();

      type('email_placeholder', 'climber@example.com');
      fireEvent.click(screen.getByText('forgot_password_link'));
      await submit('forgot_password_submit');

      expect(toast.error).toHaveBeenCalledWith('forgot_password_error');
      expect(screen.queryByText('forgot_password_success_title')).toBeNull();
    });
  });

  it('clears everything when the modal closes', () => {
    const { rerender } = renderForm();
    type('email_placeholder', 'climber@example.com');

    rerender(<AuthModalForm mode="login" isOpen={false} onClose={vi.fn()} />);
    rerender(<AuthModalForm mode="login" isOpen onClose={vi.fn()} />);

    expect((screen.getByPlaceholderText('email_placeholder') as HTMLInputElement).value).toBe('');
  });
});
