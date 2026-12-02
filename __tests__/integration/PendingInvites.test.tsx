import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/services/users.service', () => ({
  usersService: { pendingInvites: jest.fn(), cancelInvite: jest.fn() },
}));

import { toast } from 'sonner';
import { usersService } from '@/services/users.service';
import { PendingInvites, expiresLabel } from '@/components/users/PendingInvites';

const giorgio = { id: 'inv-1', email: 'giorgio@acme.example', managerName: 'Giorgio Bianchi', expiresAt: '2026-12-01T11:02:00' };

beforeEach(() => jest.clearAllMocks());

describe('PendingInvites', () => {
  it('shows nothing when no invitation is waiting', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([]);
    const { container } = render(<PendingInvites />, { wrapper: createWrapper() });

    await waitFor(() => expect(usersService.pendingInvites).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('lists who was invited, for which responsabile, and cancels after asking', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([giorgio]);
    (usersService.cancelInvite as jest.Mock).mockResolvedValue(undefined);
    render(<PendingInvites />, { wrapper: createWrapper() });

    expect(await screen.findByText('giorgio@acme.example')).toBeInTheDocument();
    expect(screen.getByText(/responsabile: giorgio bianchi/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Annulla invito' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/smetterà subito di funzionare/);
    expect(usersService.cancelInvite).not.toHaveBeenCalled();

    const confirm = screen.getAllByRole('button', { name: 'Annulla invito' }).at(-1)!;
    await userEvent.click(confirm);

    await waitFor(() => expect(usersService.cancelInvite).toHaveBeenCalledWith('inv-1'));
    expect(toast.success).toHaveBeenCalledWith('Invito annullato: il link non funziona più');
  });

  it('keeps the invitation when the admin changes their mind', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([giorgio]);
    render(<PendingInvites />, { wrapper: createWrapper() });

    await userEvent.click(await screen.findByRole('button', { name: 'Annulla invito' }));
    await userEvent.click(screen.getByRole('button', { name: "Lascia l'invito" }));

    expect(usersService.cancelInvite).not.toHaveBeenCalled();
  });

  it('leaves out the responsabile when the invitation has none', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([{ ...giorgio, managerName: null }]);
    render(<PendingInvites />, { wrapper: createWrapper() });

    expect(await screen.findByText('giorgio@acme.example')).toBeInTheDocument();
    expect(screen.queryByText(/responsabile:/i)).not.toBeInTheDocument();
  });

  it('stays open with Escape while the cancel is on its way', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([giorgio]);
    (usersService.cancelInvite as jest.Mock).mockReturnValue(new Promise(() => undefined));
    render(<PendingInvites />, { wrapper: createWrapper() });

    await userEvent.click(await screen.findByRole('button', { name: 'Annulla invito' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Annulla invito' }).at(-1)!);
    await waitFor(() => expect(usersService.cancelInvite).toHaveBeenCalled());
    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('says so when cancelling fails, and closes with Escape', async () => {
    (usersService.pendingInvites as jest.Mock).mockResolvedValue([giorgio]);
    (usersService.cancelInvite as jest.Mock).mockRejectedValue(new Error('500'));
    render(<PendingInvites />, { wrapper: createWrapper() });

    await userEvent.click(await screen.findByRole('button', { name: 'Annulla invito' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Annulla invito' }).at(-1)!);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Annullamento dell'invito non riuscito"));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('expiresLabel', () => {
  const now = new Date(2026, 10, 30, 13, 0);

  it('says today, tomorrow, or the day', () => {
    expect(expiresLabel('2026-11-30T18:30:00', now)).toBe('scade oggi alle 18:30');
    expect(expiresLabel('2026-12-01T11:02:00', now)).toBe('scade domani alle 11:02');
    expect(expiresLabel('2026-12-03T09:15:00', now)).toBe('scade il 3 dicembre alle 09:15');
  });
});
