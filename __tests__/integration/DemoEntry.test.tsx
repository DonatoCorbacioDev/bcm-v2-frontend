import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DemoPage from '@/app/(auth)/demo/page';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { useAuthStore } from '@/store/authStore';

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: jest.fn() }) }));

const login = jest.fn();
const logout = jest.fn();
let mockSignedIn = false;
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ login, logout, isAuthenticated: mockSignedIn }) }));

const mockRefresh = jest.fn();
jest.mock('@/lib/api', () => ({ refreshAccessToken: () => mockRefresh() }));

const mockSetAccessToken = jest.fn();
let mockStored = { isAuthenticated: false, accessToken: null as string | null };
jest.mock('@/store/authStore', () => ({
  useAuthStore: Object.assign(jest.fn(), {
    getState: () => ({ ...mockStored, setAccessToken: mockSetAccessToken }),
  }),
}));

/** "Prova la demo" goes straight in, and inside, the demo says what it is. */
describe('demo entry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignedIn = false;
    mockStored = { isAuthenticated: false, accessToken: null };
    mockRefresh.mockResolvedValue('restored-session');
    logout.mockResolvedValue(undefined);
    window.history.replaceState(null, '', '/demo');
  });

  it('loaded from scratch over the other demo account, ends that session before signing in', async () => {
    const order: string[] = [];
    mockStored = { isAuthenticated: true, accessToken: null };
    mockRefresh.mockImplementation(async () => { order.push('refresh'); return 'previous-session'; });
    logout.mockImplementation(async () => { order.push('logout'); });
    login.mockImplementation(async () => { order.push('login'); return { success: true }; });
    render(<DemoPage />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(order).toEqual(['refresh', 'logout', 'login']);
    expect(mockSetAccessToken).toHaveBeenCalledWith('previous-session');
  });

  it('a previous session that can no longer be restored is still signed out', async () => {
    mockStored = { isAuthenticated: true, accessToken: null };
    mockRefresh.mockRejectedValue(new Error('expired'));
    login.mockResolvedValue({ success: true });
    render(<DemoPage />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(logout).toHaveBeenCalledTimes(1);
    expect(mockSetAccessToken).not.toHaveBeenCalled();
  });

  it('signs in with the public demo account once and goes to the Home', async () => {
    login.mockResolvedValue({ success: true });
    render(<DemoPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Apro la demo');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith({ username: 'demo', password: expect.any(String) });
    expect(logout).not.toHaveBeenCalled();
  });

  it('opens as the administrator who only looks when the link asks, signing out whoever was in', async () => {
    login.mockResolvedValue({ success: true });
    mockSignedIn = true;
    window.history.replaceState(null, '', '/demo?as=admin');
    render(<DemoPage />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(logout).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith({ username: 'demo-admin', password: expect.any(String) });
  });

  it('when signing in fails, says so and offers to retry or to use the login page', async () => {
    login.mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true });
    render(<DemoPage />);

    expect(await screen.findByRole('heading', { name: 'La demo non si è aperta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Vai all'accesso" })).toHaveAttribute('href', '/login?demo=1');

    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
  });

  it('the banner shows only to the demo account, says it is shared, and links how BCM is built', () => {
    const store = useAuthStore as unknown as jest.Mock;
    store.mockImplementation((selector) => selector({ user: { username: 'demo' } }));
    const { unmount } = render(<DemoBanner />);
    expect(screen.getByText(/Stai usando la demo/)).toBeInTheDocument();
    expect(screen.getByText(/usa solo dati di fantasia/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Come è fatto BCM' })).toHaveAttribute('href', '/come-e-fatto');
    expect(screen.queryByRole('link', { name: /account/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Guarda come amministratore, con costi e budget dell'anno" })).toHaveAttribute('href', '/demo?as=admin');
    unmount();

    store.mockImplementation((selector) => selector({ user: { username: 'demo-admin' } }));
    const admin = render(<DemoBanner />);
    expect(screen.getByText(/vedi tutto, ma non puoi modificare nulla/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna al responsabile' })).toHaveAttribute('href', '/demo');
    admin.unmount();

    store.mockImplementation((selector) => selector({ user: { username: 'mario.rossi' } }));
    const { container } = render(<DemoBanner />);
    expect(container).toBeEmptyDOMElement();
  });
});
