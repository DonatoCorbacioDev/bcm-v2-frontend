import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));
jest.mock('@/hooks/useHomeAttention', () => ({ useHomeAttention: jest.fn() }));
jest.mock('@/store/authStore', () => ({ useAuthStore: jest.fn() }));
jest.mock('@/components/layout/HelpMenu', () => ({ HelpMenu: () => null }));

import { useHomeAttention } from '@/hooks/useHomeAttention';
import { useAuthStore } from '@/store/authStore';
import { SidebarNav } from '@/components/layout/SidebarNav';

function signedInAs(role: 'ADMIN' | 'MANAGER') {
  (useAuthStore as unknown as jest.Mock).mockImplementation((select: (s: unknown) => unknown) => select({ user: { role } }));
}

describe('SidebarNav', () => {
  beforeEach(() => jest.clearAllMocks());

  it('counts on the Home what to do now and the invoices to match, nothing else', () => {
    signedInAs('ADMIN');
    (useHomeAttention as jest.Mock).mockReturnValue({
      data: {
        items: [
          { type: 'IBAN_CHANGED' },
          { type: 'INVOICE_TO_MATCH' },
          { type: 'EXPIRY', daysLeft: 200 },
        ],
      },
    });
    render(<SidebarNav />);

    const home = screen.getByRole('link', { name: /home/i });
    expect(home).toHaveTextContent('2 da fare');
    expect(screen.getByRole('link', { name: 'Impostazioni' })).toBeInTheDocument();
  });

  it('closes the mobile menu on every link, and hides the admin-only pages from a responsabile', () => {
    signedInAs('MANAGER');
    (useHomeAttention as jest.Mock).mockReturnValue({ data: undefined });
    const onNavigate = jest.fn();
    render(<SidebarNav onNavigate={onNavigate} />);

    fireEvent.click(screen.getByRole('link', { name: /home/i }));

    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: 'Impostazioni' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Costi e budget' })).not.toBeInTheDocument();
  });
});
