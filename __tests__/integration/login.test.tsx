import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

let mockSearch = '';
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
  usePathname: () => '/login',
}));

// Mocking the api module avoids the NEXT_PUBLIC_API_URL env requirement
// and lets us control responses without network calls.
// (MSW v2 has ESM compatibility issues with ts-jest/CJS.)
// __esModule: true is required so TypeScript's esModuleInterop doesn't wrap
// the mock in an extra { default: ... } layer, which would make api.post undefined.
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    defaults: { headers: { common: {} } },
  },
}));

jest.mock('qrcode', () => ({
  __esModule: true,
  default: { toDataURL: jest.fn().mockResolvedValue('data:image/png;base64,fake') },
}));

import LoginPage from '@/app/(auth)/login/page';
import api from '@/lib/api';
import { uid } from "../mocks/ids";

const mockPost = api.post as jest.Mock;
const mockGet = api.get as jest.Mock;

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = '';
  });

  it('opens the public demo in one click from "Prova la demo"', async () => {
    mockSearch = 'demo=1';
    mockPost.mockResolvedValueOnce({ data: { token: 'fake-jwt-token' } });
    mockGet.mockResolvedValueOnce({
      data: { id: uid(1), username: 'demo', managerId: uid(1), role: 'MANAGER', roleId: uid(2), verified: true, createdAt: '2024-01-01T00:00:00Z' },
    });

    render(<LoginPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: 'Entra nella demo' }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/login', { username: 'demo', password: 'BcmDemo#2026' });
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('opens the demo as the administrator who only looks, and prints both public logins', async () => {
    mockSearch = 'demo=1';
    mockPost.mockResolvedValueOnce({ data: { token: 'fake-jwt-token' } });
    mockGet.mockResolvedValueOnce({
      data: { id: uid(3), username: 'demo-admin', managerId: null, role: 'ADMIN', roleId: uid(1), verified: true, createdAt: '2024-01-01T00:00:00Z' },
    });

    render(<LoginPage />, { wrapper: createWrapper() });
    expect(screen.getByText('demo-admin')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guarda come amministratore' }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/login', { username: 'demo-admin', password: 'Guarda#SenzaToccare26' });
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('shows the demo button only when the visitor came for the demo', () => {
    render(<LoginPage />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: 'Entra nella demo' })).not.toBeInTheDocument();
  });

  it('renders username and password fields and the sign in button', () => {
    render(<LoginPage />, { wrapper: createWrapper() });

    expect(screen.getByLabelText(/nome utente/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accedi/i })).toBeInTheDocument();
  });

  it('lets password managers fill the saved credentials', () => {
    render(<LoginPage />, { wrapper: createWrapper() });

    expect(screen.getByLabelText(/nome utente/i)).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText(/password/i)).toHaveAttribute('autocomplete', 'current-password');
  });

  it('shows error message returned by the server on invalid credentials', async () => {
    mockPost.mockRejectedValueOnce({
      response: { status: 401, data: { message: 'Invalid credentials' } },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'wrong@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });
  });

  it('says the password was reset only until the next step: gone at the code step', async () => {
    mockSearch = 'reset=success';
    mockPost.mockResolvedValueOnce({ data: { token: null, mfaRequired: true, mfaToken: 'pending-token-123' } });
    render(<LoginPage />, { wrapper: createWrapper() });
    expect(screen.getByText('Password reimpostata. Ora puoi accedere.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'totp@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => expect(screen.getByLabelText(/codice di verifica/i)).toBeInTheDocument());
    expect(screen.queryByText('Password reimpostata. Ora puoi accedere.')).not.toBeInTheDocument();
  });

  it('does not say "Ora puoi accedere" next to a failed attempt', async () => {
    mockSearch = 'invite=success';
    mockPost.mockRejectedValueOnce({ response: { status: 401, data: { message: 'Invalid credentials' } } });
    render(<LoginPage />, { wrapper: createWrapper() });
    const notice = screen.getAllByRole('status').map((s) => s.textContent).join(' ');

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'wrong@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => expect(screen.getByText('Invalid credentials')).toBeInTheDocument());
    expect(notice.length).toBeGreaterThan(0);
    expect(screen.queryByText(notice.trim())).not.toBeInTheDocument();
  });

  it('shows fallback error message when server returns no message body', async () => {
    mockPost.mockRejectedValueOnce({
      response: { status: 401, data: {} },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'wrong@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByText(/accesso non riuscito/i)).toBeInTheDocument();
    });
  });

  it('shows fallback error message on network error with no response body', async () => {
    mockPost.mockRejectedValueOnce({ code: 'ECONNABORTED' });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'user@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByText(/accesso non riuscito/i)).toBeInTheDocument();
    });
  });

  it('sends POST /auth/login with the typed credentials', async () => {
    mockPost.mockResolvedValueOnce({ data: { token: 'fake-jwt-token' } });
    mockGet.mockResolvedValueOnce({
      data: {
        id: uid(1),
        username: 'admin@example.com',
        managerId: uid(1),
        role: 'ADMIN',
        roleId: uid(1),
        verified: true,
        createdAt: '2024-01-01T00:00:00Z',
      },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'admin@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/login', {
        username: 'admin@example.com',
        password: 'password123',
      });
    });
  });

  it('shows the MFA code step when the account has 2FA enabled, and completes login with a valid code', async () => {
    mockPost.mockResolvedValueOnce({
      data: { token: null, mfaRequired: true, mfaToken: 'pending-token-123' },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'totp@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/codice di verifica/i)).toBeInTheDocument();
    });

    mockPost.mockResolvedValueOnce({ data: { token: 'real-token', mfaRequired: false, mfaToken: null } });
    mockGet.mockResolvedValueOnce({
      data: { id: uid(1), username: 'totp@example.com', managerId: uid(1), role: 'ADMIN', roleId: uid(1), verified: true, createdAt: '2024-01-01T00:00:00Z' },
    });

    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /^verifica$/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/2fa/verify', { mfaToken: 'pending-token-123', code: '123456' });
    });
  });

  it('makes an administrator without 2FA set it up before the session starts', async () => {
    mockPost.mockResolvedValueOnce({
      data: { token: null, mfaRequired: false, mfaToken: null, mfaSetupRequired: true, setupToken: 'setup-1' },
    });
    mockPost.mockResolvedValueOnce({ data: { secret: 'JBSWY3DPEHPK3PXP', otpAuthUri: 'otpauth://totp/BCM:boss' } });

    render(<LoginPage />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByLabelText(/nome utente/i), 'boss');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith('/auth/2fa/enroll/setup', { setupToken: 'setup-1' });
    // No session yet: the profile is not asked for until 2FA is on.
    expect(mockGet).not.toHaveBeenCalled();

    mockPost.mockResolvedValueOnce({ data: { token: 'real-token', recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD'] } });
    mockGet.mockResolvedValueOnce({
      data: { id: uid(1), username: 'boss', managerId: uid(1), role: 'ADMIN', roleId: uid(1), verified: true, createdAt: '2024-01-01T00:00:00Z' },
    });
    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /attiva e accedi/i }));

    expect(await screen.findByText('AAAA-BBBB')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith('/auth/2fa/enroll/confirm', { setupToken: 'setup-1', code: '123456' });
    expect(mockGet).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /ho salvato i codici/i }));
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/auth/me', { headers: { Authorization: 'Bearer real-token' } }));
  });

  it('keeps the setup step and says why when the code is wrong', async () => {
    mockPost.mockResolvedValueOnce({
      data: { token: null, mfaRequired: false, mfaToken: null, mfaSetupRequired: true, setupToken: 'setup-1' },
    });
    mockPost.mockResolvedValueOnce({ data: { secret: 'JBSWY3DPEHPK3PXP', otpAuthUri: 'otpauth://totp/BCM:boss' } });
    render(<LoginPage />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByLabelText(/nome utente/i), 'boss');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));
    await screen.findByText('JBSWY3DPEHPK3PXP');

    mockPost.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Codice di verifica non valido' } } });
    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '000000');
    await userEvent.click(screen.getByRole('button', { name: /attiva e accedi/i }));

    expect(await screen.findByText('Codice di verifica non valido')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /torna al login/i }));
    expect(screen.getByLabelText(/nome utente/i)).toBeInTheDocument();
  });

  it('shows an error and stays on the MFA step when the code is wrong', async () => {
    mockPost.mockResolvedValueOnce({
      data: { token: null, mfaRequired: true, mfaToken: 'pending-token-123' },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'totp@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/codice di verifica/i)).toBeInTheDocument();
    });

    mockPost.mockRejectedValueOnce({ response: { data: { message: 'Invalid verification code' } } });

    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '000000');
    await userEvent.click(screen.getByRole('button', { name: /^verifica$/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid verification code')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/codice di verifica/i)).toBeInTheDocument();
  });

  it('"Torna al login" goes back to the username/password form', async () => {
    mockPost.mockResolvedValueOnce({
      data: { token: null, mfaRequired: true, mfaToken: 'pending-token-123' },
    });

    render(<LoginPage />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/nome utente/i), 'totp@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /accedi/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/codice di verifica/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /torna al login/i }));

    expect(screen.getByLabelText(/nome utente/i)).toBeInTheDocument();
  });
});
