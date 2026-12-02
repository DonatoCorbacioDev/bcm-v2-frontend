import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Contract } from '@/types';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@/services/calendarFeed.service', () => ({
  calendarFeedService: { getUrl: jest.fn(), regenerate: jest.fn() },
}));

import { toast } from 'sonner';
import { calendarFeedService } from '@/services/calendarFeed.service';
import { useAuthStore } from '@/store/authStore';
import { CancellationLetterDialog, MarkCancellationSentDialog } from '@/components/contracts/CancellationDialogs';
import { SubscribeCalendar } from '@/components/calendar/SubscribeCalendar';

const writeText = jest.fn();

beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  writeText.mockResolvedValue(undefined);
});

const contract = {
  id: 'c1',
  contractNumber: 'NRT-119',
  projectName: 'Pulizie uffici',
  endDate: '2026-12-31',
  noticeDays: 60,
  counterparty: { name: 'Nortiva S.r.l.' },
} as unknown as Contract;

describe('CancellationLetterDialog', () => {
  it('shows the letter filled with the contract and copies subject and text together', async () => {
    render(<CancellationLetterDialog open onOpenChange={jest.fn()} contract={contract} senderName="Studio Rossi" />);

    expect(screen.getByText('Disdetta del contratto NRT-119 - Pulizie uffici')).toBeInTheDocument();
    const text = screen.getByRole('textbox', { name: 'Testo della disdetta' });
    expect((text as HTMLTextAreaElement).value).toContain('Nortiva S.r.l.');

    fireEvent.click(screen.getByRole('button', { name: 'Copia oggetto e testo' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Copiato' })).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(`Oggetto: Disdetta del contratto NRT-119 - Pulizie uffici\n\n${(text as HTMLTextAreaElement).value}`);
    expect(toast.success).toHaveBeenCalledWith('Testo della disdetta copiato');
  });

  it('says how to copy by hand when the browser refuses', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    render(<CancellationLetterDialog open onOpenChange={jest.fn()} contract={contract} senderName={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copia oggetto e testo' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Copia non riuscita: seleziona il testo e copialo a mano'));
    expect(screen.getByRole('button', { name: 'Copia oggetto e testo' })).toBeInTheDocument();
  });

  it('forgets "copied" once closed', async () => {
    const onOpenChange = jest.fn();
    const { rerender } = render(<CancellationLetterDialog open onOpenChange={onOpenChange} contract={contract} senderName={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copia oggetto e testo' }));
    await screen.findByRole('button', { name: 'Copiato' });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(<CancellationLetterDialog open={false} onOpenChange={onOpenChange} contract={contract} senderName={null} />);
    rerender(<CancellationLetterDialog open onOpenChange={onOpenChange} contract={contract} senderName={null} />);

    expect(screen.getByRole('button', { name: 'Copia oggetto e testo' })).toBeInTheDocument();

    // The footer's "Chiudi", not the dialog's own X (also named "Chiudi").
    const footerClose = screen.getAllByRole('button', { name: 'Chiudi' }).find((b) => b.textContent === 'Chiudi');
    fireEvent.click(footerClose!);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe('MarkCancellationSentDialog', () => {
  it('names the contract and the end date that stays, and confirms', () => {
    const onConfirm = jest.fn();
    const onOpenChange = jest.fn();
    render(<MarkCancellationSentDialog open onOpenChange={onOpenChange} contract={contract} onConfirm={onConfirm} isPending={false} />);

    expect(screen.getByText(/BCM toglie il rinnovo tacito da NRT-119/)).toHaveTextContent('31 dicembre 2026');
    fireEvent.click(screen.getByRole('button', { name: "Sì, l'ho inviata" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('blocks both buttons while saving', () => {
    render(<MarkCancellationSentDialog open onOpenChange={jest.fn()} contract={contract} onConfirm={jest.fn()} isPending />);

    expect(screen.getByRole('button', { name: 'Salvataggio…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled();
  });
});

describe('SubscribeCalendar', () => {
  const FEED = 'https://bcm.example/api/v1/calendar/feed/test-feed-link.ics';

  beforeEach(() => {
    act(() => {
      useAuthStore.setState({ user: { id: 'u1' } as never });
    });
  });

  afterEach(() => {
    act(() => {
      useAuthStore.setState({ user: null });
    });
  });

  it('offers the four calendars with the personal feed, and marks the step done on a click', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    expect(screen.getByText('Preparazione del link…')).toBeInTheDocument();
    const google = await screen.findByRole('link', { name: /Google Calendar/ });
    expect(google).toHaveAttribute('href', expect.stringContaining('calendar.google.com'));
    expect(screen.getByRole('link', { name: /Calendario Apple/ })).toHaveAttribute('href', 'webcal://bcm.example/api/v1/calendar/feed/test-feed-link.ics');
    expect(screen.getAllByRole('link')).toHaveLength(4);
    expect(screen.queryByText(/Collegato/)).not.toBeInTheDocument();

    fireEvent.click(google);

    expect(await screen.findByText(/Collegato: le scadenze arrivano nel tuo calendario/)).toBeInTheDocument();
  });

  it('copies the link for any other calendar, and says so when it cannot', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Copia il link' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Link del calendario copiato'));
    expect(writeText).toHaveBeenCalledWith(FEED);

    writeText.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: 'Copia il link' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Copia negli appunti non riuscita'));
  });

  it('says it is regenerating while the new link is on its way', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    (calendarFeedService.regenerate as jest.Mock).mockReturnValue(new Promise(() => undefined));
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Rigenera link' }));

    expect(await screen.findByRole('button', { name: 'Rigenerazione...' })).toBeDisabled();
  });

  it('regenerates the link and shows the new one at once', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    (calendarFeedService.regenerate as jest.Mock).mockResolvedValue('https://bcm.example/api/v1/calendar/feed/test-new-link.ics');
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Rigenera link' }));

    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Calendario Apple/ })).toHaveAttribute('href', 'webcal://bcm.example/api/v1/calendar/feed/test-new-link.ics'),
    );
    expect(toast.success).toHaveBeenCalledWith('Link del calendario rigenerato: quello precedente non funziona più');
  });

  it('says so when regenerating fails, and keeps the old link', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    (calendarFeedService.regenerate as jest.Mock).mockRejectedValue(new Error('500'));
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Rigenera link' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Rigenerazione del link non riuscita'));
    expect(screen.getByRole('link', { name: /Calendario Apple/ })).toHaveAttribute('href', 'webcal://bcm.example/api/v1/calendar/feed/test-feed-link.ics');
  });

  it('says the link is unavailable when it cannot be fetched, and offers nothing to click', async () => {
    (calendarFeedService.getUrl as jest.Mock).mockRejectedValue(new Error('500'));
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    expect(await screen.findByText('Link del calendario non disponibile: riprova più tardi.')).toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Copia il link' })).not.toBeInTheDocument();
  });

  it('shows the step as done when it was already ticked in this browser', async () => {
    localStorage.setItem('bcm-first-steps-calendar-u1', '1');
    (calendarFeedService.getUrl as jest.Mock).mockResolvedValue(FEED);
    render(<SubscribeCalendar />, { wrapper: createWrapper() });

    expect(await screen.findByText(/Collegato/)).toBeInTheDocument();
  });
});
