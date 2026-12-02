import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createWrapper } from '../mocks/wrapper';

jest.mock('@/hooks/useCounterparties', () => ({ useCounterparties: jest.fn() }));
jest.mock('@/hooks/useUsers', () => ({ useUsers: jest.fn() }));
jest.mock('@/services/organization.service', () => ({
  organizationService: { getUsage: jest.fn() },
}));

import { useCounterparties } from '@/hooks/useCounterparties';
import { useUsers } from '@/hooks/useUsers';
import { organizationService } from '@/services/organization.service';
import { FirstSteps } from '@/components/dashboard/FirstSteps';

function organization({ suppliers = 0, users = 1, contracts = 0 }) {
  (useCounterparties as jest.Mock).mockReturnValue({ data: Array.from({ length: suppliers }, (_, i) => ({ id: `cp${i}` })), isLoading: false });
  (useUsers as jest.Mock).mockReturnValue({ data: Array.from({ length: users }, (_, i) => ({ id: `u${i}` })), isLoading: false });
  (organizationService.getUsage as jest.Mock).mockResolvedValue({ contractsUsed: contracts });
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

describe('FirstSteps', () => {
  it('lists the four steps with the next one first in line, and ticks the done ones', async () => {
    organization({ suppliers: 1 });
    render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });

    expect(await screen.findByRole('heading', { name: 'Benvenuto in BCM, Anna: quattro passi per partire' })).toBeInTheDocument();
    expect(screen.getByText('1 di 4 fatti')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Passi completati' })).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText(', fatto')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Importa da Excel' })).toHaveAttribute('href', '/contracts?import=1');
  });

  it('goes away once the supplier, the contract and the colleague are there', async () => {
    organization({ suppliers: 2, users: 2, contracts: 3 });
    const { container } = render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });

    // Nothing while the usage loads, nothing once it has answered either.
    expect(container).toBeEmptyDOMElement();
    await waitFor(() => expect(organizationService.getUsage).toHaveBeenCalled());
    await act(async () => undefined);
    expect(container).toBeEmptyDOMElement();
  });

  it('"Fatto" ticks the calendar step by hand, remembered in this browser', async () => {
    organization({});
    render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Fatto' }));

    expect(screen.getByText('1 di 4 fatti')).toBeInTheDocument();
    expect(localStorage.getItem('bcm-first-steps-calendar-u1')).toBe('1');
  });

  it('"Nascondi" hides the card for this user', async () => {
    organization({});
    const { container } = render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Nascondi' }));

    expect(container).toBeEmptyDOMElement();
    expect(localStorage.getItem('bcm-first-steps-hidden-u1')).toBe('1');
  });

  it('follows a change made in another tab', async () => {
    organization({});
    render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });
    await screen.findByText('0 di 4 fatti');

    localStorage.setItem('bcm-first-steps-calendar-u1', '1');
    fireEvent(globalThis.window, new StorageEvent('storage'));

    expect(screen.getByText('1 di 4 fatti')).toBeInTheDocument();
  });

  it('still works with the browser storage blocked: the steps simply stay open', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    organization({});
    render(<FirstSteps userId="u1" name="Anna" />, { wrapper: createWrapper() });

    fireEvent.click(await screen.findByRole('button', { name: 'Fatto' }));

    expect(screen.getByText('0 di 4 fatti')).toBeInTheDocument();
  });
});

describe('FirstSteps with nothing loaded yet', () => {
  it('counts no supplier, contract or colleague when the lists come back empty-handed', async () => {
    (useCounterparties as jest.Mock).mockReturnValue({ data: undefined, isLoading: false });
    (useUsers as jest.Mock).mockReturnValue({ data: undefined, isLoading: false });
    (organizationService.getUsage as jest.Mock).mockResolvedValue(null);
    render(<FirstSteps userId="u2" name="Luca" />, { wrapper: createWrapper() });

    expect(await screen.findByText('0 di 4 fatti')).toBeInTheDocument();
  });
});

describe('FirstSteps on the server', () => {
  it('renders nothing before the browser says what is hidden', () => {
    // The server snapshot: the card counts as hidden until the browser answers, so it never flashes.
    (useCounterparties as jest.Mock).mockReturnValue({ data: [], isLoading: false });
    (useUsers as jest.Mock).mockReturnValue({ data: [], isLoading: false });
    const { renderToString } = jest.requireActual('react-dom/server') as typeof import('react-dom/server');
    const { QueryClient, QueryClientProvider } = jest.requireActual('@tanstack/react-query') as typeof import('@tanstack/react-query');

    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <FirstSteps userId="u1" name="Anna" />
      </QueryClientProvider>,
    );

    expect(html).toBe('');
  });
});
