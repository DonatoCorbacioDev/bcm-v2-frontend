import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
// The AI reading of the terms has its own switch; the old experimental one stays off.
jest.mock('@/lib/featureFlags', () => ({ SHOW_EXPERIMENTAL_AI: false, SHOW_CONTRACT_TERMS_AI: true, SHOW_TERMS_READING: true }));
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

import api from '@/lib/api';
import { toast } from 'sonner';
import DocumentsTab from '@/components/contracts/DocumentsTab';
import { useAuthStore } from '@/store/authStore';
import { uid } from '../mocks/ids';

const doc = {
  id: uid(1), contractId: uid(1), fileName: 'contratto.pdf',
  fileSize: 1500, contentType: 'application/pdf',
  uploadedAt: '2026-03-15T10:00:00Z', downloadUrl: '',
};
const clause = 'Il contratto si rinnova tacitamente per dodici mesi, salvo disdetta almeno 60 giorni prima della scadenza.';
const notice = { field: 'NOTICE_DAYS', value: '60', asWritten: '60 giorni', sentence: clause };
const termsUrl = `/contracts/${uid(1)}/documents/${uid(1)}/terms`;

const answer = (aiStatus: string, terms: object[] = []) => ({ documentId: uid(1), terms, clauses: [clause], aiStatus });

const mockGet = (...responses: object[]) => {
  const queue = [...responses];
  (api.get as jest.Mock).mockImplementation((url: string) => {
    if (url === termsUrl) return Promise.resolve({ data: queue.length > 1 ? queue.shift() : queue[0] });
    return Promise.resolve({ data: [doc] });
  });
};

const openTerms = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Leggi rinnovo e scadenze dal documento' }));
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ user: { username: 'anna', role: 'ADMIN' } as never });
});

afterEach(() => jest.useRealTimers());

describe('DocumentsTab — terms read with the local AI', () => {
  it('shows the reading button with its words, not only an icon', async () => {
    mockGet(answer('NOT_REQUESTED'));
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });

    const button = await screen.findByRole('button', { name: 'Leggi rinnovo e scadenze dal documento' });
    expect(button).toHaveTextContent('Leggi rinnovo e scadenze');
  });

  it('reads the first document at once when opened from the period card', async () => {
    mockGet(answer('NOT_REQUESTED'));
    (api.post as jest.Mock).mockResolvedValue({ data: answer('PENDING') });
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} readTermsOnOpen />, { wrapper: createWrapper() });

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(`${termsUrl}/analysis`));
    expect(await screen.findByText('Clausole da controllare')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('starts the AI reading by itself and shows the clauses to check at once', async () => {
    mockGet(answer('NOT_REQUESTED'));
    (api.post as jest.Mock).mockResolvedValue({ data: answer('PENDING') });
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });
    await openTerms();

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(`${termsUrl}/analysis`));
    expect(await screen.findByRole('status')).toHaveTextContent(/analisi in corso, circa un minuto/i);
    expect(screen.getByText('Clausole da controllare')).toBeInTheDocument();
    expect(screen.getByText(clause)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usa questi valori' })).not.toBeInTheDocument();
  });

  it('asks again while the AI reads, then shows the agreed values to confirm', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    mockGet(answer('PENDING'), answer('DONE', [notice]));
    const onApply = jest.fn();
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={onApply} />, { wrapper: createWrapper() });
    await openTerms();
    expect(await screen.findByRole('status')).toHaveTextContent(/analisi in corso/i);

    await act(async () => { jest.advanceTimersByTime(10_000); });

    expect(await screen.findByText('Proposto dall\'AI, da confermare')).toBeInTheDocument();
    expect(screen.getByText('60 giorni')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Usa questi valori' }));
    expect(onApply).toHaveBeenCalledWith({ noticeDays: 60 });
  });

  it('says when nothing is sure, and keeps the clauses', async () => {
    mockGet(answer('DONE'));
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });
    await openTerms();

    expect(await screen.findByText(/nessun valore sicuro/i)).toBeInTheDocument();
    expect(screen.getByText(clause)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('says so when the AI reading cannot be started', async () => {
    mockGet(answer('NOT_REQUESTED'));
    (api.post as jest.Mock).mockRejectedValue(new Error('500'));
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });
    await openTerms();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Analisi con l'AI non avviata"));
    expect(screen.getByText(clause)).toBeInTheDocument();
  });

  it('offers to try again when the AI could not read the document', async () => {
    mockGet(answer('UNAVAILABLE'));
    (api.post as jest.Mock).mockResolvedValue({ data: answer('PENDING') });
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });
    await openTerms();

    expect(await screen.findByText(/non è disponibile ora/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(`${termsUrl}/analysis`));
    expect(await screen.findByRole('status')).toHaveTextContent(/analisi in corso/i);
  });

  it('in the public demo, shows the clauses and points to the examples, never starting a reading', async () => {
    useAuthStore.setState({ user: { username: 'demo', role: 'MANAGER' } as never });
    mockGet(answer('EXAMPLES_ONLY'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={false} onApply={jest.fn()} />, { wrapper: createWrapper() });
    await openTerms();

    expect(await screen.findByText(/l'AI ha già letto i contratti di esempio/i)).toBeInTheDocument();
    expect(screen.getByText(clause)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('retrying one document never shows the other one as retrying', async () => {
    const other = { ...doc, id: uid(2), fileName: 'allegato.pdf' };
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url.endsWith('/terms')) {
        const id = url.includes(`/documents/${uid(2)}/`) ? uid(2) : uid(1);
        return Promise.resolve({ data: { documentId: id, terms: [], clauses: [clause], aiStatus: 'UNAVAILABLE' } });
      }
      return Promise.resolve({ data: [doc, other] });
    });
    (api.post as jest.Mock).mockReturnValue(new Promise(() => undefined));
    render(<DocumentsTab contractId={uid(1)} isAdmin onApply={jest.fn()} />, { wrapper: createWrapper() });

    const [first, second] = await screen.findAllByRole('button', { name: 'Leggi rinnovo e scadenze dal documento' });
    await userEvent.click(first);
    await userEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));

    // The first one is still being retried; the second one's panel offers its own retry.
    await userEvent.click(second);
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeEnabled();
  });
});
