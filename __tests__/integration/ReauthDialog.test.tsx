import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

import api from '@/lib/api';
import { clearReauth, requestReauth, useReauthStore } from '@/lib/reauth';
import { ReauthDialog } from '@/components/auth/ReauthDialog';

const post = api.post as jest.Mock;

function refusal(message?: string) {
  const headers = new AxiosHeaders();
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', { headers }, null, {
    status: 401, statusText: 'Unauthorized', headers: {}, config: { headers }, data: message ? { message } : {},
  });
}

/** Opens the dialog the way the app does: an operation asks for a fresh confirmation. */
function ask(): Promise<string> {
  let answer!: Promise<string>;
  act(() => {
    answer = requestReauth();
  });
  return answer;
}

beforeEach(() => {
  jest.clearAllMocks();
  clearReauth();
  useReauthStore.setState({ open: false, resolve: null, reject: null });
});

describe('ReauthDialog', () => {
  it('stays closed until an operation asks for the password', () => {
    render(<ReauthDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends the password and the 2FA code, then hands the token to the waiting operation', async () => {
    post.mockResolvedValue({ data: { reauthToken: 'test-reauth-token' } });
    render(<ReauthDialog />);
    const answer = ask();

    const confirm = screen.getByRole('button', { name: 'Conferma' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await userEvent.type(screen.getByLabelText(/Codice di verifica/), ' 123456 ');
    await userEvent.click(confirm);

    await expect(answer).resolves.toBe('test-reauth-token');
    expect(post).toHaveBeenCalledWith('/auth/reauth', { password: 'not-a-real-password', code: '123456' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('leaves the code out when the account has no 2FA', async () => {
    post.mockResolvedValue({ data: { reauthToken: 'test-reauth-token' } });
    render(<ReauthDialog />);
    const answer = ask();

    await userEvent.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));

    await expect(answer).resolves.toBe('test-reauth-token');
    expect(post).toHaveBeenCalledWith('/auth/reauth', { password: 'not-a-real-password', code: undefined });
  });

  it("shows the backend's reason when the password is wrong, and lets the user try again", async () => {
    post.mockRejectedValueOnce(refusal('Password non corretta'));
    render(<ReauthDialog />);
    ask();

    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Password non corretta');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Conferma' })).toBeEnabled();
  });

  it('falls back to a generic message when the error says nothing', async () => {
    post.mockRejectedValueOnce(refusal()).mockRejectedValueOnce(new Error('Network Error'));
    render(<ReauthDialog />);
    ask();

    await userEvent.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Conferma non riuscita, riprova');

    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('alert')).toHaveTextContent('Conferma non riuscita, riprova');
  });

  it('a refusal that never got an answer (no network) gets the generic message', async () => {
    const headers = new AxiosHeaders();
    post.mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK', { headers }));
    render(<ReauthDialog />);
    ask();

    await userEvent.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Conferma non riuscita, riprova');
  });

  it('cancels the waiting operation with "Annulla" and forgets what was typed', async () => {
    render(<ReauthDialog />);
    // Caught at once: the rejection comes during the click, before the assertion below.
    const outcome = ask().catch((error: Error) => error);

    await userEvent.type(screen.getByLabelText('Password'), 'half-typed');
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }));

    expect(await outcome).toEqual(new Error("Operazione annullata"));
    expect(post).not.toHaveBeenCalled();

    ask().catch(() => undefined);
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('cancels it too when closed with Escape', async () => {
    render(<ReauthDialog />);
    const outcome = ask().catch((error: Error) => error);

    await userEvent.keyboard('{Escape}');

    expect(await outcome).toEqual(new Error("Operazione annullata"));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
