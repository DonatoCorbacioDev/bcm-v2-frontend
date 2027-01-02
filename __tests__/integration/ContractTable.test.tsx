import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Contract } from '@/types';
import { createWrapper } from '../mocks/wrapper';
import ContractTable from '@/components/contracts/ContractTable';

// ─── Module mocks ────────────────────────────────────────────────────────────

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// useRouter is mocked as jest.fn() so we can set its return value per-test.
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/contracts',
}));

jest.mock('@/hooks/useContractsPaged', () => ({
  useContractsPaged: jest.fn(),
}));

jest.mock('@/services/contracts.service', () => ({
  contractsService: {
    searchPaged: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
}));

// Avoids the NEXT_PUBLIC_API_URL throw from lib/api.ts.
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    delete: jest.fn().mockResolvedValue({}),
    post: jest.fn(),
    put: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    defaults: { headers: { common: {} } },
  },
}));

jest.mock('@/store/authStore', () => ({
  useAuthStore: jest.fn(),
}));

// ─── Imports that reference mocked modules ───────────────────────────────────

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useContractsPaged } from '@/hooks/useContractsPaged';
import { contractsService } from '@/services/contracts.service';
import { useAuthStore } from '@/store/authStore';
import { uid } from "../mocks/ids";

const mockAuthAs = (role: string) => {
  (useAuthStore as unknown as jest.Mock).mockImplementation((selector) => {
    const state = { user: { id: uid(1), username: 'user', role }, isAuthenticated: true };
    return selector ? selector(state) : state;
  });
};

// ─── Test fixtures ───────────────────────────────────────────────────────────

const mockPush = jest.fn();

/** Opens the "⋯" actions menu of the given body row (1 = first contract). */
async function openRowActions(rowIndex: number) {
  const row = screen.getAllByRole('row')[rowIndex];
  await userEvent.click(within(row).getByRole('button', { name: /azioni per/i }));
}

const makePageResponse = (contracts: Contract[], totalPages = 1) => ({
  content: contracts,
  totalElements: contracts.length,
  totalPages,
  number: 0,
  size: 10,
});

const activeContract: Contract = {
  id: uid(1),
  contractNumber: 'CNT-001',
  counterpartyId: uid(1),
  counterparty: { id: uid(1), name: 'Acme Corp', type: 'CUSTOMER' },
  projectName: 'Digital Transform',
  wbsCode: 'WBS-001',
  areaId: uid(1),
  managerId: uid(1),
  managerName: 'John Doe',
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  status: 'ACTIVE',
  createdAt: '2024-01-01T00:00:00Z',
};

const expiredContract: Contract = {
  ...activeContract,
  id: uid(2),
  contractNumber: 'CNT-002',
  counterpartyId: uid(2),
  counterparty: { id: uid(2), name: 'Beta Ltd', type: 'CUSTOMER' },
  status: 'EXPIRED',
};

/**
 * Freezes "today" for tests whose fixtures carry fixed dates: a contract
 * ending on 2026-12-31 is active on 2026-11-05 (the day these fixtures
 * describe: CNT-LATE's notice deadline was 4 days earlier) and would read as
 * ended on any later day. Only Date is faked; timers stay real for userEvent.
 */
function freezeToday() {
  jest.useFakeTimers({
    now: new Date('2026-11-05T10:00:00'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
      'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback',
      'cancelIdleCallback', 'performance', 'hrtime'],
  });
}

// ─── Test suite ──────────────────────────────────────────────────────────────

describe('ContractTable', () => {
  const onEditClick = jest.fn();

  afterEach(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      replace: jest.fn(),
      back: jest.fn(),
    });
    // Default: ADMIN user, two contracts, one page, loaded
    mockAuthAs('ADMIN');
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract, expiredContract]),
      isLoading: false,
      isError: false,
    });
  });

  // ── States ────────────────────────────────────────────────────────────────

  it('shows skeleton while loading', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.queryByText('CNT-001')).not.toBeInTheDocument();
  });

  it('shows error state when the API fails', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText(/impossibile caricare i contratti/i)).toBeInTheDocument();
  });

  it('shows empty state with a create prompt when no contracts exist', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([]),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText(/nessun contratto trovato/i)).toBeInTheDocument();
    expect(screen.getByText(/crea il tuo primo contratto/i)).toBeInTheDocument();
  });

  it('shows filter hint when search is active but results are empty', async () => {
    // First call returns data so the search input is visible,
    // subsequent calls return empty so the "Try adjusting" hint appears.
    (useContractsPaged as jest.Mock)
      .mockReturnValueOnce({
        data: makePageResponse([activeContract]),
        isLoading: false,
        isError: false,
      })
      .mockReturnValue({
        data: makePageResponse([]),
        isLoading: false,
        isError: false,
      });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const searchInput = screen.getByPlaceholderText(/cerca contratti/i);
    await userEvent.type(searchInput, 'xyz-no-match');

    expect(screen.getByText(/modifica i criteri di ricerca/i)).toBeInTheDocument();
  });

  it('pre-fills the search box from initialSearchQuery (header search deep-link)', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract]),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} initialSearchQuery="Acme" />, { wrapper: createWrapper() });

    expect(screen.getByPlaceholderText(/cerca contratti/i)).toHaveValue('Acme');
  });

  it('re-syncs the search box when initialSearchQuery changes without remounting', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract]),
      isLoading: false,
      isError: false,
    });

    const { rerender } = render(
      <ContractTable onEditClick={onEditClick} initialSearchQuery="Acme" />,
      { wrapper: createWrapper() }
    );
    rerender(<ContractTable onEditClick={onEditClick} initialSearchQuery="Beta" />);

    expect(screen.getByPlaceholderText(/cerca contratti/i)).toHaveValue('Beta');
  });

  // ── Data rendering ────────────────────────────────────────────────────────

  it('renders contract rows with number, customer name and status', () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('CNT-001')).toBeInTheDocument();
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(screen.getByText('Attivo')).toBeInTheDocument();

    expect(screen.getByText('CNT-002')).toBeInTheDocument();
    expect(screen.getByText('Beta Ltd')).toBeInTheDocument();
    expect(screen.getByText('Scaduto')).toBeInTheDocument();
  });

  it('adds an "In scadenza" badge only to ACTIVE contracts ending within 30 days', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([
        { ...activeContract, daysUntilExpiry: 12 },
        { ...activeContract, id: uid(3), contractNumber: 'CNT-003', daysUntilExpiry: 90 },
        expiredContract,
      ]),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const badges = screen.getAllByText('In scadenza');
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveAttribute('title', 'Scade tra 12 giorni');
    const row = screen.getByText('CNT-001').closest('tr') as HTMLElement;
    expect(within(row).getByText('In scadenza')).toBeInTheDocument();
    // One status per row: the deadline replaces "Attivo" instead of sitting beside it.
    expect(within(row).queryByText('Attivo')).not.toBeInTheDocument();
  });

  it('shows fallback text for a contract without an assigned manager', () => {
    const unassignedContract: Contract = {
      ...activeContract,
      id: uid(3),
      contractNumber: 'CNT-003',
      managerName: '',
    };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([unassignedContract]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('Non assegnato')).toBeInTheDocument();
  });

  it('shows the date to act on: the last day to give notice for a tacit renewal, otherwise the end date', () => {
    freezeToday();
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([
        { ...activeContract, id: uid(4), contractNumber: 'CNT-TACIT', endDate: '2026-12-31', autoRenew: true,
          noticeDays: 90, renewalMonths: 12, noticeDeadline: '2026-10-02' },
        { ...activeContract, id: uid(5), contractNumber: 'CNT-PLAIN', endDate: '2026-12-31' },
      ]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const tacit = screen.getByText('CNT-TACIT').closest('tr')!;
    const plain = screen.getByText('CNT-PLAIN').closest('tr')!;
    expect(tacit).toHaveTextContent('2/10/2026');
    expect(tacit).toHaveTextContent('ultimo giorno per disdire');
    expect(plain).toHaveTextContent('31/12/2026');
    expect(plain).not.toHaveTextContent('ultimo giorno per disdire');
    expect(screen.queryByRole('button', { name: /codice wbs/i })).not.toBeInTheDocument();
  });

  it('once the notice deadline has passed, shows the renewal date instead of a deadline already gone', () => {
    freezeToday();
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([
        { ...activeContract, id: uid(6), contractNumber: 'CNT-LATE', endDate: '2026-12-31', autoRenew: true,
          noticeDays: 60, renewalMonths: 12, noticeDeadline: '2026-11-01', daysUntilNoticeDeadline: -4 },
      ]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const late = screen.getByText('CNT-LATE').closest('tr')!;
    expect(late).toHaveTextContent('31/12/2026');
    expect(late).toHaveTextContent('si rinnova: termine di disdetta passato');
    expect(late).not.toHaveTextContent('ultimo giorno per disdire');
  });

  it('on a phone shows one card per contract with its status and next deadline, opening it on tap', async () => {
    freezeToday();
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn(),
    }) as unknown as typeof window.matchMedia;
    try {
      (useContractsPaged as jest.Mock).mockReturnValue({
        data: makePageResponse([
          { ...activeContract, id: uid(4), contractNumber: 'CNT-TACIT', projectName: 'Manutenzione', endDate: '2026-12-31',
            autoRenew: true, noticeDays: 90, renewalMonths: 12, noticeDeadline: '2026-10-02' },
        ]),
        isLoading: false,
        isError: false,
      });
      render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      const card = screen.getByRole('button', { name: /CNT-TACIT/ });
      expect(card).toHaveTextContent('Manutenzione');
      expect(card).toHaveTextContent(/Prossima scadenza: 0?2\/10\/2026/);
      expect(card).toHaveTextContent('ultimo giorno per disdire');
      await userEvent.click(card);
      expect(mockPush).toHaveBeenCalledWith(`/contracts/${uid(4)}`);
    } finally {
      window.matchMedia = original;
    }
  });

  it('on a phone still reads well with a counterparty, without one, without an end date or with an unknown status', () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn(),
    }) as unknown as typeof window.matchMedia;
    try {
      (useContractsPaged as jest.Mock).mockReturnValue({
        data: makePageResponse([
          { ...activeContract, id: uid(5), contractNumber: 'CNT-WITH' },
          { ...activeContract, id: uid(6), contractNumber: 'CNT-BARE', counterparty: undefined,
            endDate: null as unknown as string, status: 'ARCHIVED' as Contract['status'] },
        ]),
        isLoading: false,
        isError: false,
      });
      render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

      expect(screen.getByRole('button', { name: /CNT-WITH/ })).toHaveTextContent(activeContract.counterparty!.name);
      const bare = screen.getByRole('button', { name: /CNT-BARE/ });
      expect(bare).toHaveTextContent('N/D');
      expect(bare).toHaveTextContent('Prossima scadenza: N/D');
      expect(bare).toHaveTextContent('ARCHIVED');
    } finally {
      window.matchMedia = original;
    }
  });

  it('lists the nearest deadline first by default, then past dates, then contracts with no date', () => {
    const day = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.toLocaleDateString('sv-SE');
    };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([
        { ...activeContract, id: uid(7), contractNumber: 'CNT-NODATE', endDate: null as unknown as string, noticeDeadline: null },
        { ...activeContract, id: uid(8), contractNumber: 'CNT-PAST', endDate: day(-100) },
        { ...activeContract, id: uid(9), contractNumber: 'CNT-LATER', endDate: day(200) },
        // Its notice deadline has passed: it renews at the end date, which is still ahead.
        { ...activeContract, id: uid(10), contractNumber: 'CNT-SOON', endDate: day(20), autoRenew: true,
          noticeDays: 30, noticeDeadline: day(-10), daysUntilNoticeDeadline: -10 },
      ]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const numbers = screen.getAllByRole('row').slice(1).map((r) => /CNT-(NODATE|PAST|LATER|SOON)/.exec(r.textContent ?? '')?.[0]);
    expect(numbers).toEqual(['CNT-SOON', 'CNT-LATER', 'CNT-PAST', 'CNT-NODATE']);
  });

  it('says what happened instead of a past date, and lists closed contracts after the open ones', () => {
    const day = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.toLocaleDateString('sv-SE');
    };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([
        { ...activeContract, id: uid(7), contractNumber: 'CNT-ENDED', status: 'EXPIRED', endDate: '2026-08-06' },
        // Cancelled before its end: nothing to act on, even with a date ahead.
        { ...activeContract, id: uid(8), contractNumber: 'CNT-CANCELLED', status: 'CANCELLED', endDate: day(90) },
        { ...activeContract, id: uid(9), contractNumber: 'CNT-EXPIRED', status: 'EXPIRED', endDate: null as unknown as string, noticeDeadline: null },
        { ...activeContract, id: uid(10), contractNumber: 'CNT-OPEN', endDate: day(200) },
      ]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row').slice(1);
    const numbers = rows.map((r) => /CNT-(ENDED|CANCELLED|EXPIRED|OPEN)/.exec(r.textContent ?? '')?.[0]);
    expect(numbers).toEqual(['CNT-OPEN', 'CNT-EXPIRED', 'CNT-ENDED', 'CNT-CANCELLED']);
    const ended = new Date('2026-08-06').toLocaleDateString('it-IT');
    expect(within(rows[2]).getByText(`terminato il ${ended}`)).toBeInTheDocument();
    expect(within(rows[3]).getByText('contratto annullato')).toBeInTheDocument();
    expect(within(rows[1]).getByText('contratto scaduto')).toBeInTheDocument();
    expect(within(rows[2]).queryByText(ended)).not.toBeInTheDocument();
  });

  it('shows fallback text and sorts correctly for a contract with no counterparty', async () => {
    const noCounterpartyContract: Contract = {
      ...activeContract,
      id: uid(3),
      contractNumber: 'CNT-003',
      counterparty: undefined,
    };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract, noCounterpartyContract]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('N/D')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /controparte/i }));
    const order = screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[2].textContent);
    expect(order).toEqual(['N/D', 'Acme Corp']);
  });

  it('sorts a contract with no subject first by subject, as an empty one', async () => {
    const noSubjectContract: Contract = {
      ...activeContract,
      id: uid(8),
      contractNumber: 'CNT-NOSUBJECT',
      projectName: null as unknown as string,
    };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract, noSubjectContract]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /oggetto/i }));
    const order = screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[1].textContent);
    expect(order).toEqual(['CNT-NOSUBJECT', activeContract.contractNumber]);
  });

  it('falls back to the raw status value when it is not a known status', () => {
    const unknownStatusContract = { ...activeContract, status: 'ON_HOLD' as Contract['status'] };
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([unknownStatusContract]),
      isLoading: false,
      isError: false,
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });
    expect(screen.getByText('ON_HOLD')).toBeInTheDocument();
  });

  it('shows total contract count in the toolbar', () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText(/2 contratti/i)).toBeInTheDocument();
  });

  it('shows singular "contract" when there is exactly one', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract]),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('1 contratto')).toBeInTheDocument();
  });

  // ── Actions ───────────────────────────────────────────────────────────────

  it('opens the contract detail page when its row is clicked, and links its number', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getAllByRole('cell')[2]);

    expect(mockPush).toHaveBeenCalledWith(`/contracts/${uid(1)}`);
    expect(within(rows[1]).getByRole('link', { name: 'CNT-001' })).toHaveAttribute('href', `/contracts/${uid(1)}`);
  });

  it('keeps a click on the actions menu from opening the contract', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('calls onEditClick with the correct contract when Edit is clicked', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);
    await userEvent.click(screen.getByRole('menuitem', { name: /modifica/i }));

    expect(onEditClick).toHaveBeenCalledTimes(1);
    expect(onEditClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: uid(1), contractNumber: 'CNT-001' })
    );
  });

  it('opens the delete confirmation dialog when Delete is clicked', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);
    await userEvent.click(screen.getByRole('menuitem', { name: /elimina/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText(/sei sicuro/i)).toBeInTheDocument();
    expect(within(dialog).getByText('CNT-001')).toBeInTheDocument();
  });

  it('closes the delete dialog when Cancel is clicked', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);
    await userEvent.click(screen.getByRole('menuitem', { name: /elimina/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  // ── Filters ───────────────────────────────────────────────────────────────

  it('renders the status filter select with all options', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const trigger = screen.getByRole('combobox', { name: /filtra per stato/i });
    expect(trigger).toHaveTextContent('Tutti');

    await userEvent.click(trigger);
    expect(await screen.findByRole('option', { name: /attivo/i })).toBeInTheDocument();
  });

  it('shows the Clear button when status filter is active', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // Initially no Clear button
    expect(screen.queryByRole('button', { name: /pulisci/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: /filtra per stato/i }));
    await userEvent.click(await screen.findByRole('option', { name: /^attivo$/i }));

    expect(screen.getByRole('button', { name: /pulisci/i })).toBeInTheDocument();
  });

  it('hides the Clear button after filters are reset', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('combobox', { name: /filtra per stato/i }));
    await userEvent.click(await screen.findByRole('option', { name: /^attivo$/i }));
    expect(screen.getByRole('button', { name: /pulisci/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /pulisci/i }));
    expect(screen.queryByRole('button', { name: /pulisci/i })).not.toBeInTheDocument();
  });

  // ── Role-based visibility ─────────────────────────────────────────────────

  it('gives ADMIN an actions menu with Edit and Delete', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });
    await openRowActions(1);
    expect(screen.getByRole('menuitem', { name: /modifica/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /elimina/i })).toBeInTheDocument();
  });

  it('hides Edit and Delete buttons when user is not yet loaded', () => {
    (useAuthStore as unknown as jest.Mock).mockImplementation((selector) => {
      const state = { user: null, isAuthenticated: false };
      return selector ? selector(state) : state;
    });
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).queryByRole('button', { name: /azioni per/i })).not.toBeInTheDocument();
  });

  it('hides Edit and Delete buttons for MANAGER', () => {
    mockAuthAs('MANAGER');
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).queryByRole('button', { name: /azioni per/i })).not.toBeInTheDocument();
    expect(within(rows[1]).getByRole('link', { name: 'CNT-001' })).toBeInTheDocument();
  });

  // ── Pagination ────────────────────────────────────────────────────────────

  it('hides pagination controls when there is only one page', () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: /pagina successiva/i })).not.toBeInTheDocument();
  });

  it('shows pagination controls when there are multiple pages', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract, expiredContract], 3),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByRole('button', { name: /pagina successiva/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pagina precedente/i })).toBeInTheDocument();
    // On page 1, Prev should be disabled; Next should be enabled
    expect(screen.getByRole('button', { name: /pagina precedente/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /pagina successiva/i })).not.toBeDisabled();
  });

  it('disables Next button on the last page', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 2), totalElements: 20 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // Click Next to go to page 2 (last page since totalPages = 2)
    await userEvent.click(screen.getByRole('button', { name: /pagina successiva/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /pagina successiva/i })).toBeDisabled();
    });
  });

  it('confirms delete and shows success toast', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);
    await userEvent.click(screen.getByRole('menuitem', { name: /elimina/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Contratto eliminato');
    });
  });

  it('shows error toast when delete fails', async () => {
    (contractsService.delete as jest.Mock).mockRejectedValueOnce(new Error('fail'));
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await openRowActions(1);
    await userEvent.click(screen.getByRole('menuitem', { name: /elimina/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Eliminazione del contratto non riuscita');
    });
  });

  // ── Numbered pagination — ellipsis branches ──────────────────────────────

  it('shows near-start ellipsis pattern for large page counts', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 10), totalElements: 100 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // page=0, total=10 → [0,1,2,3,4,"ellipsis-end",9] → pages 1–5 and 10 visible
    expect(screen.getByRole('button', { name: 'Vai a pagina 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vai a pagina 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vai a pagina 10' })).toBeInTheDocument();
    expect(screen.getByText('…')).toBeInTheDocument();
  });

  it('shows middle double-ellipsis pattern when on a middle page', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 10), totalElements: 100 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // Click page 5 (index 4) → current=4 → middle: [0,"…",3,4,5,"…",9]
    await userEvent.click(screen.getByRole('button', { name: 'Vai a pagina 5' }));

    await waitFor(() => {
      expect(screen.getAllByText('…')).toHaveLength(2);
      expect(screen.getByRole('button', { name: 'Vai a pagina 4' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Vai a pagina 6' })).toBeInTheDocument();
    });
  });

  it('shows near-end ellipsis pattern when on the last pages', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 10), totalElements: 100 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // Click page 10 (index 9) → current=9 → near-end: [0,"…",5,6,7,8,9]
    await userEvent.click(screen.getByRole('button', { name: 'Vai a pagina 10' }));

    await waitFor(() => {
      expect(screen.getByText('…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Vai a pagina 7' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /pagina successiva/i })).toBeDisabled();
    });
  });

  it('changes righe per pagina and resets to first page', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: makePageResponse([activeContract, expiredContract], 3),
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('combobox', { name: /righe per pagina/i }));
    // 25 is the default now: pick another size, so the change really happens.
    await userEvent.click(await screen.findByRole('option', { name: '50' }));

    expect(screen.getByRole('combobox', { name: /righe per pagina/i })).toHaveTextContent('50');
  });

  it('navigates to page 1 when page 1 button is clicked', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 3), totalElements: 30 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // Go to page 2 first
    await userEvent.click(screen.getByRole('button', { name: /pagina successiva/i }));
    // Then click page 1
    await userEvent.click(screen.getByRole('button', { name: /vai a pagina 1/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /pagina precedente/i })).toBeDisabled();
    });
  });

  it('navigates to previous page when previous page button is clicked', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 3), totalElements: 30 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /pagina successiva/i }));
    await userEvent.click(screen.getByRole('button', { name: /pagina precedente/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /pagina precedente/i })).toBeDisabled();
    });
  });

  it('navigates to last page when last page button is clicked', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { ...makePageResponse([activeContract], 3), totalElements: 30 },
      isLoading: false,
      isError: false,
    });

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    // totalPages=3, so click "Go to page 3"
    await userEvent.click(screen.getByRole('button', { name: /vai a pagina 3/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /pagina successiva/i })).toBeDisabled();
    });
  });

  // ── Sorting (client-side, current page only) ─────────────────────────────

  it('sorts ascending then descending when a column header is clicked twice', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const getCustomerOrder = () =>
      screen.getAllByRole('row').slice(1).map((row) => within(row).getByText(/corp|ltd/i).textContent);

    const header = screen.getByRole('button', { name: /controparte/i });
    await userEvent.click(header);
    expect(getCustomerOrder()).toEqual(['Acme Corp', 'Beta Ltd']);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'ascending');

    await userEvent.click(header);
    expect(getCustomerOrder()).toEqual(['Beta Ltd', 'Acme Corp']);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'descending');

    await userEvent.click(header);
    expect(getCustomerOrder()).toEqual(['Acme Corp', 'Beta Ltd']);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'ascending');
  });

  it('sorts by every other sortable column without error', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    for (const name of [/oggetto/i, /responsabile/i, /^stato/i, /prossima scadenza/i]) {
      const header = screen.getByRole('button', { name });
      await userEvent.click(header);
      expect(header.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    }
  });

  it('resets to ascending when switching to a different column', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const customerHeader = screen.getByRole('button', { name: /controparte/i });
    await userEvent.click(customerHeader);
    await userEvent.click(customerHeader);
    expect(customerHeader.closest('th')).toHaveAttribute('aria-sort', 'descending');

    const numberHeader = screen.getByRole('button', { name: /^numero/i });
    await userEvent.click(numberHeader);
    expect(numberHeader.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    expect(customerHeader.closest('th')).toHaveAttribute('aria-sort', 'none');
  });

  // ── Bulk actions ───────────────────────────────────────────────────────────

  it('does not show row checkboxes for non-admin users', () => {
    mockAuthAs('MANAGER');
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows the bulk action bar with a count when rows are selected', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));

    expect(screen.getByText('1 contratto selezionato')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /elimina selezionati/i })).toBeInTheDocument();
  });

  it('selects and deselects all rows with the header checkbox', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const headerCheckbox = screen.getByRole('checkbox', { name: /seleziona tutti/i });
    await userEvent.click(headerCheckbox);
    expect(screen.getByText('2 contratti selezionati')).toBeInTheDocument();

    await userEvent.click(headerCheckbox);
    expect(screen.queryByText(/selezionat/i)).not.toBeInTheDocument();
  });

  it('bulk-deletes selected contracts and shows a success toast', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(within(rows[2]).getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /elimina selezionati/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('2')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(contractsService.delete).toHaveBeenCalledWith(uid(1));
      expect(contractsService.delete).toHaveBeenCalledWith(uid(2));
      expect(toast.success).toHaveBeenCalledWith('2 contratti eliminati');
    });
  });

  it('reports partial failure when some bulk deletes fail', async () => {
    (contractsService.delete as jest.Mock)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('fail'));

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(within(rows[2]).getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /elimina selezionati/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('1 eliminati, 1 non riusciti');
    });
  });

  it('uses singular wording when bulk-deleting exactly one contract', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /elimina selezionati/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('1 contratto eliminato');
    });
  });

  it('reports total failure when every bulk delete fails', async () => {
    (contractsService.delete as jest.Mock).mockRejectedValue(new Error('fail'));

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(within(rows[2]).getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /elimina selezionati/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^elimina$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Eliminazione dei contratti selezionati non riuscita');
    });
  });

  it('cancels the bulk delete dialog without deleting anything', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /elimina selezionati/i }));

    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^annulla$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(contractsService.delete).not.toHaveBeenCalled();
    expect(screen.getByText('1 contratto selezionato')).toBeInTheDocument();
  });

  it('deselects a single row without affecting the others', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    await userEvent.click(within(rows[2]).getByRole('checkbox'));
    expect(screen.getByText('2 contratti selezionati')).toBeInTheDocument();

    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    expect(screen.getByText('1 contratto selezionato')).toBeInTheDocument();
  });

  it('clears the selection when filters change', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    const rows = screen.getAllByRole('row');
    await userEvent.click(within(rows[1]).getByRole('checkbox'));
    expect(screen.getByText('1 contratto selezionato')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: /filtra per stato/i }));
    await userEvent.click(await screen.findByRole('option', { name: /^attivo$/i }));

    expect(screen.queryByText(/selezionat/i)).not.toBeInTheDocument();
  });

  // ── Saved views ───────────────────────────────────────────────────────────

  it('shows a placeholder when no views are saved', () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('Viste salvate')).toBeInTheDocument();
  });

  it('saves the current filters as a named view and persists it to localStorage', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /salva vista corrente/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/nome vista/i), 'La mia vista');
    await userEvent.click(within(dialog).getByRole('button', { name: /^salva$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('La mia vista')).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem(`bcm-contract-views-${uid(1)}`) ?? '[]');
    expect(stored).toEqual([
      expect.objectContaining({ name: 'La mia vista', statusFilter: 'ALL' }),
    ]);
  });

  it('disables the Save button until a name is entered', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /salva vista corrente/i }));
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByRole('button', { name: /^salva$/i })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/nome vista/i), 'X');
    expect(within(dialog).getByRole('button', { name: /^salva$/i })).not.toBeDisabled();
  });

  it('deletes the active saved view', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /salva vista corrente/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/nome vista/i), 'Temporanea');
    await userEvent.click(within(dialog).getByRole('button', { name: /^salva$/i }));

    expect(screen.getByText('Temporanea')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /elimina vista corrente/i }));

    expect(screen.queryByText('Temporanea')).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(`bcm-contract-views-${uid(1)}`) ?? '[]')).toEqual([]);
  });

  it('loads previously saved views for the current user on mount (without dropping them on a new save)', async () => {
    localStorage.setItem(
      `bcm-contract-views-${uid(1)}`,
      JSON.stringify([{ name: 'Esistente', searchQuery: '', statusFilter: 'ACTIVE', pageSize: 10, sortKey: null, sortDirection: 'asc' }])
    );

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /salva vista corrente/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/nome vista/i), 'Nuova');
    await userEvent.click(within(dialog).getByRole('button', { name: /^salva$/i }));

    const stored = JSON.parse(localStorage.getItem(`bcm-contract-views-${uid(1)}`) ?? '[]');
    expect(stored.map((v: { name: string }) => v.name)).toEqual(['Esistente', 'Nuova']);
  });

  it('does not load saved views belonging to a different user', () => {
    localStorage.setItem(
      `bcm-contract-views-${uid(2)}`,
      JSON.stringify([{ name: 'Di un altro utente', searchQuery: '', statusFilter: 'ALL', pageSize: 10, sortKey: null, sortDirection: 'asc' }])
    );

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.queryByText('Di un altro utente')).not.toBeInTheDocument();
  });

  it('shows a corrupt saved-views entry as an empty list instead of crashing', () => {
    localStorage.setItem(`bcm-contract-views-${uid(1)}`, '{not valid json');

    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    expect(screen.getByText('Viste salvate')).toBeInTheDocument();
  });

  it('cancels the save-view dialog without persisting anything', async () => {
    render(<ContractTable onEditClick={onEditClick} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /salva vista corrente/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/nome vista/i), 'Mai salvata');
    await userEvent.click(within(dialog).getByRole('button', { name: /^annulla$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.queryByText('Mai salvata')).not.toBeInTheDocument();
    expect(localStorage.getItem(`bcm-contract-views-${uid(1)}`)).toBeNull();
  });
});
