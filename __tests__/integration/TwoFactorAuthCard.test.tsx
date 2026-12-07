import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

const mockLogout = jest.fn().mockResolvedValue(undefined);
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ logout: mockLogout }) }));

let mockRole: string | null = 'MANAGER';
jest.mock('@/store/authStore', () => ({
  useAuthStore: (select: (state: { user: { role: string } | null }) => unknown) =>
    select({ user: mockRole === null ? null : { role: mockRole } }),
}));

jest.mock('qrcode', () => ({
  __esModule: true,
  default: { toDataURL: jest.fn().mockResolvedValue('data:image/png;base64,fake') },
}));

jest.mock('@/services/twoFactorAuth.service', () => ({
  twoFactorAuthService: {
    getStatus: jest.fn(),
    setup: jest.fn(),
    confirm: jest.fn(),
    disable: jest.fn(),
  },
}));

import { toast } from 'sonner';
import QRCode from 'qrcode';
import { twoFactorAuthService } from '@/services/twoFactorAuth.service';
import TwoFactorAuthCard from '@/components/profile/TwoFactorAuthCard';

const mockGetStatus = twoFactorAuthService.getStatus as jest.Mock;
const mockSetup = twoFactorAuthService.setup as jest.Mock;
const mockConfirm = twoFactorAuthService.confirm as jest.Mock;
const mockDisable = twoFactorAuthService.disable as jest.Mock;

Object.defineProperty(navigator, 'clipboard', {
  value: { writeText: jest.fn().mockResolvedValue(undefined) },
  configurable: true,
});

function renderCard() {
  return render(<TwoFactorAuthCard />, { wrapper: createWrapper() });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'MANAGER';
});

describe('TwoFactorAuthCard', () => {
  it('shows "Non attiva" and an "Attiva la verifica" button when 2FA is disabled', async () => {
    mockGetStatus.mockResolvedValue(false);
    renderCard();

    expect(await screen.findByText(/non attiva/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
  });

  it('before the account is loaded, offers what a non-administrator sees', async () => {
    mockRole = null;
    mockGetStatus.mockResolvedValue(true);
    renderCard();

    expect(await screen.findByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cambia dispositivo/i })).not.toBeInTheDocument();
  });

  it('shows "Attiva" badge and a "Disattiva" button when 2FA is enabled', async () => {
    mockGetStatus.mockResolvedValue(true);
    renderCard();

    expect(await screen.findByText(/^attiva$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /disattiva/i })).toBeInTheDocument();
  });

  it('starts setup, shows the QR code and manual key, then confirms and shows recovery codes', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    mockConfirm.mockResolvedValue(['AAAA-1111', 'BBBB-2222', 'CCCC-3333']);

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    expect(await screen.findByText('ABCD1234')).toBeInTheDocument();
    expect(await screen.findByAltText(/qr code/i)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /conferma e attiva/i }));

    await waitFor(() => expect(mockConfirm).toHaveBeenCalledWith('123456'));
    expect(await screen.findByText('AAAA-1111')).toBeInTheDocument();
    expect(screen.getByText('BBBB-2222')).toBeInTheDocument();
    expect(screen.getByText('CCCC-3333')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /ho salvato i codici/i }));
    expect(screen.getByRole('button', { name: /disattiva/i })).toBeInTheDocument();
  });

  it('shows an error toast when confirming with an invalid code', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    mockConfirm.mockRejectedValue(new Error('invalid code'));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    expect(await screen.findByLabelText(/codice di verifica/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '000000');
    await userEvent.click(screen.getByRole('button', { name: /conferma e attiva/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Codice non valido'));
  });

  it('disables 2FA after confirming: the password and code are asked by the re-authentication dialog', async () => {
    mockGetStatus.mockResolvedValue(true);
    mockDisable.mockResolvedValue(undefined);

    renderCard();
    expect(await screen.findByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /disattiva/i }));

    expect(screen.queryByPlaceholderText('123456')).not.toBeInTheDocument();
    expect(screen.getByText(/ti chiederemo la password/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /conferma disattivazione/i }));

    await waitFor(() => expect(mockDisable).toHaveBeenCalledWith());
    expect(toast.success).toHaveBeenCalledWith('Verifica in 2 passaggi disattivata');
  });

  it('lets an administrator change device: says what happens, then signs out to the login', async () => {
    mockRole = 'ADMIN';
    mockGetStatus.mockResolvedValue(true);
    mockDisable.mockResolvedValue(undefined);

    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: /cambia dispositivo/i }));
    expect(screen.getByText(/per gli amministratori la verifica in 2 passaggi è obbligatoria/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /conferma disattivazione/i }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockLogout).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/accedi di nuovo/i));
  });

  it('shows an error toast when starting setup fails', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockRejectedValue(new Error('network error'));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Avvio della verifica in 2 passaggi non riuscito')
    );
  });

  it('shows an error toast when disabling fails or the confirmation is cancelled', async () => {
    mockGetStatus.mockResolvedValue(true);
    mockDisable.mockRejectedValue(new Error('Operazione annullata'));

    renderCard();
    expect(await screen.findByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /disattiva/i }));

    await userEvent.click(screen.getByRole('button', { name: /conferma disattivazione/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it('cancels disabling and returns to the idle step', async () => {
    mockGetStatus.mockResolvedValue(true);

    renderCard();
    expect(await screen.findByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /disattiva/i }));

    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));

    expect(screen.getByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /conferma disattivazione/i })).not.toBeInTheDocument();
    expect(mockDisable).not.toHaveBeenCalled();
  });

  it('copies recovery codes to the clipboard', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    mockConfirm.mockResolvedValue(['AAAA-1111', 'BBBB-2222']);

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /conferma e attiva/i }));

    await userEvent.click(await screen.findByRole('button', { name: /copia tutti/i }));

    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('AAAA-1111\nBBBB-2222')
    );
    expect(toast.success).toHaveBeenCalledWith('Codici copiati negli appunti');
  });

  it('shows an error toast when copying recovery codes fails', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    mockConfirm.mockResolvedValue(['AAAA-1111']);
    (navigator.clipboard.writeText as jest.Mock).mockRejectedValueOnce(new Error('denied'));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    await userEvent.type(screen.getByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /conferma e attiva/i }));

    await userEvent.click(await screen.findByRole('button', { name: /copia tutti/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Copia negli appunti non riuscita'));
  });

  it('shows a "Preparazione..." label while setup is pending', async () => {
    mockGetStatus.mockResolvedValue(false);
    let resolveSetup: (value: { secret: string; otpAuthUri: string }) => void;
    mockSetup.mockReturnValue(new Promise((resolve) => { resolveSetup = resolve; }));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    expect(await screen.findByRole('button', { name: /preparazione/i })).toBeInTheDocument();
    resolveSetup!({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    expect(await screen.findByText('ABCD1234')).toBeInTheDocument();
  });

  it('shows a "Verifica..." label while confirming a code is pending', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    let resolveConfirm: (value: string[]) => void;
    mockConfirm.mockReturnValue(new Promise((resolve) => { resolveConfirm = resolve; }));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));
    await userEvent.type(await screen.findByLabelText(/codice di verifica/i), '123456');
    await userEvent.click(screen.getByRole('button', { name: /conferma e attiva/i }));

    expect(await screen.findByRole('button', { name: /verifica\.\.\./i })).toBeInTheDocument();
    resolveConfirm!(['AAAA-1111']);
    expect(await screen.findByText('AAAA-1111')).toBeInTheDocument();
  });

  it('shows a "Disattivazione..." label while disabling is pending', async () => {
    mockGetStatus.mockResolvedValue(true);
    let resolveDisable: (value: void) => void;
    mockDisable.mockReturnValue(new Promise((resolve) => { resolveDisable = resolve; }));

    renderCard();
    expect(await screen.findByRole('button', { name: /disattiva/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /disattiva/i }));
    await userEvent.click(screen.getByRole('button', { name: /conferma disattivazione/i }));

    expect(await screen.findByRole('button', { name: /disattivazione\.\.\./i })).toBeInTheDocument();
    resolveDisable!(undefined);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Verifica in 2 passaggi disattivata'));
  });

  it('does not set the QR code data URL if the component unmounts before it resolves', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    let resolveQr: (value: string) => void;
    (QRCode.toDataURL as jest.Mock).mockReturnValue(new Promise((resolve) => { resolveQr = resolve; }));

    const { unmount } = renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));
    expect(await screen.findByText('ABCD1234')).toBeInTheDocument();

    unmount();
    resolveQr!('data:image/png;base64,fake');
  });

  it('shows an error toast when QR code generation fails', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    (QRCode.toDataURL as jest.Mock).mockRejectedValue(new Error('qr generation failed'));

    renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Generazione del codice QR non riuscita')
    );
  });

  it('does not show an error toast if the component unmounts before QR generation rejects', async () => {
    mockGetStatus.mockResolvedValue(false);
    mockSetup.mockResolvedValue({ secret: 'ABCD1234', otpAuthUri: 'otpauth://totp/BCM:admin?secret=ABCD1234' });
    let rejectQr: (reason: Error) => void;
    (QRCode.toDataURL as jest.Mock).mockReturnValue(new Promise((_resolve, reject) => { rejectQr = reject; }));

    const { unmount } = renderCard();
    expect(await screen.findByRole('button', { name: 'Attiva la verifica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Attiva la verifica' }));
    expect(await screen.findByText('ABCD1234')).toBeInTheDocument();

    unmount();
    rejectQr!(new Error('qr generation failed'));
    await Promise.resolve();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
