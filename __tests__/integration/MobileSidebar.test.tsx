import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { headers: { common: {} } },
  },
}));

jest.mock('@/store/authStore', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@/hooks/useAuth', () => ({
  useAuth: jest.fn(),
}));

import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import MobileSidebar from '@/components/layout/MobileSidebar';
import { uid } from "../mocks/ids";

const mockLogout = jest.fn();

function renderMobileSidebar(props: { isOpen: boolean; onClose: () => void }) {
  return render(<MobileSidebar {...props} />, { wrapper: createWrapper() });
}

beforeEach(() => {
  jest.clearAllMocks();
  (usePathname as jest.Mock).mockReturnValue('/dashboard');
  (useAuth as jest.Mock).mockReturnValue({ logout: mockLogout });
  (useAuthStore as unknown as jest.Mock).mockImplementation((selector) =>
    selector({ user: { id: uid(1), username: 'admin', role: 'ADMIN' }, isAuthenticated: true })
  );
});

describe('MobileSidebar', () => {
  it('renders the same short menu as the desktop sidebar', () => {
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contratti' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Controparti' })).toBeInTheDocument();
  });

  it('shows Impostazioni for ADMIN', () => {
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(screen.getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/settings');
  });

  it('hides admin-only links when user is not yet loaded', () => {
    (useAuthStore as unknown as jest.Mock).mockImplementation((selector) =>
      selector({ user: null, isAuthenticated: false })
    );
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(screen.queryByRole('link', { name: 'Impostazioni' })).not.toBeInTheDocument();
  });

  it('hides admin-only links for MANAGER', () => {
    (useAuthStore as unknown as jest.Mock).mockImplementation((selector) =>
      selector({ user: { id: uid(2), username: 'mgr', role: 'MANAGER' }, isAuthenticated: true })
    );
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(screen.queryByRole('link', { name: 'Impostazioni' })).not.toBeInTheDocument();
  });

  it('closed, is not in the page: Tab can never land on its links off screen', () => {
    renderMobileSidebar({ isOpen: false, onClose: jest.fn() });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Home' })).not.toBeInTheDocument();
  });

  it('open, is a modal dialog named for the navigation', () => {
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    const dialog = screen.getByRole('dialog', { name: 'Navigazione mobile' });
    expect(dialog).toHaveAttribute('id', 'mobile-sidebar');
  });

  it('closes on Escape, wherever the focus is inside it', async () => {
    const onClose = jest.fn();
    renderMobileSidebar({ isOpen: true, onClose });
    screen.getByRole('link', { name: 'Contratti' }).focus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the screen becomes wide (phone turned, window widened): no invisible modal left open', () => {
    let fire: ((e: { matches: boolean }) => void) | undefined;
    const original = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: jest.fn(), removeListener: jest.fn(), dispatchEvent: jest.fn(),
      addEventListener: (_: string, listener: (e: { matches: boolean }) => void) => { fire = listener; },
      removeEventListener: jest.fn(),
    })) as unknown as typeof globalThis.matchMedia;
    try {
      const onClose = jest.fn();
      renderMobileSidebar({ isOpen: true, onClose });
      fire?.({ matches: false });
      expect(onClose).not.toHaveBeenCalled();
      fire?.({ matches: true });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.matchMedia = original;
    }
  });

  it('once closed, gives the focus back to the menu button, and copes when there is none', async () => {
    const button = document.createElement('button');
    button.id = 'mobile-menu-button';
    document.body.appendChild(button);
    try {
      const { rerender } = renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
      rerender(<MobileSidebar isOpen={false} onClose={jest.fn()} />);
      // Radix moves the focus once its focus trap unmounts, a tick later.
      await waitFor(() => expect(button).toHaveFocus());
    } finally {
      button.remove();
    }

    const { rerender } = renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(() => rerender(<MobileSidebar isOpen={false} onClose={jest.fn()} />)).not.toThrow();
  });

  it('opened on an already wide screen, closes at once', () => {
    const original = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({
      matches: true, media: query, onchange: null,
      addListener: jest.fn(), removeListener: jest.fn(), dispatchEvent: jest.fn(),
      addEventListener: jest.fn(), removeEventListener: jest.fn(),
    })) as unknown as typeof globalThis.matchMedia;
    try {
      const onClose = jest.fn();
      renderMobileSidebar({ isOpen: true, onClose });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.matchMedia = original;
    }
  });

  it('keeps Tab inside the menu: past the last control it comes back in', async () => {
    render(
      <>
        <button type="button">Behind the menu</button>
        <MobileSidebar isOpen onClose={jest.fn()} />
      </>,
      { wrapper: createWrapper() },
    );
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 20; i++) {
      await userEvent.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it('calls onClose when close button is clicked', async () => {
    const onClose = jest.fn();
    renderMobileSidebar({ isOpen: true, onClose });
    await userEvent.click(screen.getByRole('button', { name: /chiudi menu/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when a nav link is clicked', async () => {
    const onClose = jest.fn();
    renderMobileSidebar({ isOpen: true, onClose });
    await userEvent.click(screen.getByRole('link', { name: /contratti$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });


  it('marks the active route with aria-current="page", sub-pages included', () => {
    (usePathname as jest.Mock).mockReturnValue(`/contracts/${uid(12)}`);
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(screen.getByRole('link', { name: /contratti$/i })).toHaveAttribute('aria-current', 'page');
  });


  it('shows the organization name for ADMIN', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: { id: uid(1), name: 'Acme S.r.l.', slug: 'acme', subscriptionTier: 'PRO', iban: null, bic: null, createdAt: '2025-01-01' },
    });
    renderMobileSidebar({ isOpen: true, onClose: jest.fn() });
    expect(await screen.findByText('Acme S.r.l.')).toBeInTheDocument();
  });

  it('keeps Privacy and Trasparenza AI under Aiuto, and closes the menu when one is followed', async () => {
    const onClose = jest.fn();
    renderMobileSidebar({ isOpen: true, onClose });
    await userEvent.click(screen.getByRole('button', { name: 'Aiuto' }));
    expect(await screen.findByRole('menuitem', { name: /trasparenza/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('menuitem', { name: /privacy/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
