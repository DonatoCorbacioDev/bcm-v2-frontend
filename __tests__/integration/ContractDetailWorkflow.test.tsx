import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

// ─── Module mocks ────────────────────────────────────────────────────────────

// These tests cover the approval workflow, off by default (lib/featureFlags): switched on here.
jest.mock('@/lib/featureFlags', () => ({
  ...jest.requireActual('@/lib/featureFlags'),
  SHOW_APPROVAL_WORKFLOW: true,
}));

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '00000000-0000-4000-8000-000000000001' }),
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => mockSearchParams,
}));

let mockSearchParams = new URLSearchParams();

jest.mock('@/hooks/useContract', () => ({
  useContract: jest.fn(),
}));

jest.mock('@/store/authStore', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@/services/contracts.service', () => ({
  contractsService: { delete: jest.fn(), generateFinancialValues: jest.fn() },
}));

jest.mock('@/services/contractWorkflow.service', () => ({
  contractWorkflowService: {
    submit: jest.fn(),
    approve: jest.fn(),
    reject: jest.fn(),
    getEvents: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('@/hooks/queries/contracts.queryKeys', () => ({
  contractsQueryKeys: { detail: (id: string) => ['contracts', id], all: ['contracts'] },
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue({ data: [] }),
    post: jest.fn(), put: jest.fn(), delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { headers: { common: {} } },
  },
}));

jest.mock('@/components/contracts/DocumentsTab', () => ({
  __esModule: true,
  default: ({ readTermsOnOpen }: { readTermsOnOpen?: boolean }) => (
    <div>Documents Tab Stub{readTermsOnOpen ? ': reading the terms' : ''}</div>
  ),
}));

jest.mock('@/components/contracts/InvoicesTab', () => ({
  __esModule: true,
  default: () => <div>Invoices Tab Stub</div>,
}));

jest.mock('@/components/contracts/ContractForm', () => ({
  __esModule: true,
  default: () => <div>Contract Form Stub</div>,
}));

// ─── Imports after mocks ─────────────────────────────────────────────────────

import { toast } from 'sonner';
import { useContract } from '@/hooks/useContract';
import { useAuthStore } from '@/store/authStore';
import { contractsService } from '@/services/contracts.service';
import { contractWorkflowService } from '@/services/contractWorkflow.service';
import api from '@/lib/api';
import ContractDetailPage from '@/app/(dashboard)/contracts/[id]/page';
import { uid } from "../mocks/ids";

const baseContract = {
  id: uid(1),
  counterpartyId: uid(1),
  counterparty: { id: uid(1), name: 'Acme', type: 'CUSTOMER' as const },
  contractNumber: 'CNT-1',
  wbsCode: 'WBS-1',
  projectName: 'Progetto',
  areaId: uid(1),
  managerId: uid(5),
  managerName: 'Mario Rossi',
  startDate: '2025-01-01',
  endDate: '2026-01-01',
  status: 'DRAFT',
  createdAt: '2025-01-01',
  workflowStage: null as string | null,
  financialTypeId: null as string | null,
  annualValue: null as number | null,
  billingFrequency: null as string | null,
  daysUntilExpiry: undefined as number | undefined,
  autoRenew: undefined as boolean | undefined,
};

const mockAuthAs = (overrides: Partial<{ role: string; managerId: string; canApproveContracts: boolean }>) => {
  (useAuthStore as unknown as jest.Mock).mockReturnValue({
    user: { id: uid(1), username: 'user', role: 'MANAGER', managerId: uid(5), canApproveContracts: false, ...overrides },
  });
};

const mockContract = (overrides: Partial<typeof baseContract>) => {
  (useContract as jest.Mock).mockReturnValue({
    data: { ...baseContract, ...overrides },
    isLoading: false,
    isError: false,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  (contractWorkflowService.getEvents as jest.Mock).mockResolvedValue([]);
});

describe('ContractDetailPage — approval workflow', () => {
  it('shows "Invia in revisione" for the contract\'s own manager when DRAFT', () => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('button', { name: /invia in revisione/i })).toBeInTheDocument();
  });

  it('does not show "Invia in revisione" for a manager who does not own the contract', () => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(999) });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: /invia in revisione/i })).not.toBeInTheDocument();
  });

  it('submits for review and shows a success toast', async () => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });
    (contractWorkflowService.submit as jest.Mock).mockResolvedValue(undefined);

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /invia in revisione/i }));

    await waitFor(() => expect(contractWorkflowService.submit).toHaveBeenCalledWith(uid(1)));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Contratto inviato in revisione'));
  });

  it('shows Approva/Rifiuta for an approver when IN_REVIEW', () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(999), canApproveContracts: true });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('button', { name: /approva/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rifiuta/i })).toBeInTheDocument();
  });

  it('asks an approver for a colleague on a contract assigned to them, without the buttons', () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5), canApproveContracts: true });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByText(/in attesa dell'approvazione di un collega/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approva/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /rifiuta/i })).not.toBeInTheDocument();
  });

  it('asks for a colleague when the approver submitted the contract themselves', async () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(999), canApproveContracts: true });
    (contractWorkflowService.getEvents as jest.Mock).mockResolvedValue([
      { id: uid(1), fromStage: 'DRAFT', toStage: 'IN_REVIEW', action: 'SUBMIT', actorUsername: 'user', comment: null, createdAt: '2026-11-01T10:00:00' },
    ]);

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(await screen.findByText(/in attesa dell'approvazione di un collega/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approva/i })).not.toBeInTheDocument();
  });

  it('lets an admin approve even their own contract', () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'ADMIN', managerId: uid(5), canApproveContracts: false });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('button', { name: /approva/i })).toBeInTheDocument();
  });

  it('does not show Approva/Rifiuta for a manager without the approval permission', () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5), canApproveContracts: false });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: /approva/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /rifiuta/i })).not.toBeInTheDocument();
  });

  it('approves the contract and shows a success toast', async () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'ADMIN' });
    (contractWorkflowService.approve as jest.Mock).mockResolvedValue(undefined);

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /approva/i }));

    await waitFor(() => expect(contractWorkflowService.approve).toHaveBeenCalledWith(uid(1)));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Contratto approvato e attivato'));
  });

  it('rejects the contract with a comment via the reject dialog', async () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'ADMIN' });
    (contractWorkflowService.reject as jest.Mock).mockResolvedValue(undefined);

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /rifiuta/i }));

    const textarea = await screen.findByLabelText(/motivo del rifiuto/i);
    await userEvent.type(textarea, "Manca l'allegato");

    const rejectButtons = screen.getAllByRole('button', { name: /rifiuta/i });
    await userEvent.click(rejectButtons[rejectButtons.length - 1]);

    await waitFor(() => expect(contractWorkflowService.reject).toHaveBeenCalledWith(uid(1), "Manca l'allegato"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Contratto rifiutato e rimandato in bozza'));
  });

  it('disables the reject confirmation button until a comment is entered', async () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /rifiuta/i }));

    const rejectButtons = screen.getAllByRole('button', { name: /rifiuta/i });
    expect(rejectButtons[rejectButtons.length - 1]).toBeDisabled();
  });

  it('does not show workflow action buttons once the contract is APPROVED', () => {
    mockContract({ workflowStage: 'APPROVED', status: 'ACTIVE' });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: /invia in revisione/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approva/i })).not.toBeInTheDocument();
  });

  it('shows the workflow stage badge when present', () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByText('In revisione')).toBeInTheDocument();
  });

  it('does not duplicate the status badge when the workflow stage is DRAFT', () => {
    mockContract({ workflowStage: 'DRAFT', status: 'DRAFT' });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    // Both the contract status and the workflow stage translate to "Bozza" —
    // only the status badge should render, not two identical badges side by side.
    expect(screen.getAllByText('Bozza')).toHaveLength(1);
  });
});

describe('ContractDetailPage — expiry badge', () => {
  it('shows how many days are left next to "Attivo" when the contract ends within 30 days', () => {
    mockContract({ status: 'ACTIVE', workflowStage: 'APPROVED', daysUntilExpiry: 12 });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByText('Attivo')).toBeInTheDocument();
    expect(screen.getByText('Scade tra 12 giorni')).toBeInTheDocument();
  });

  it('shows no expiry badge when the end date is further away', () => {
    mockContract({ status: 'ACTIVE', workflowStage: 'APPROVED', daysUntilExpiry: 90 });
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.queryByText(/^Scade (tra|oggi)/)).not.toBeInTheDocument();
  });
});

describe('ContractDetailPage — section tabs', () => {
  beforeEach(() => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'ADMIN' });
  });

  // A tab's name is its label, then how many items it holds once loaded.
  const tab = (label: string) => screen.getByRole('tab', { name: new RegExp(`^${label}`) });

  it('exposes the sections as a labelled tablist, invoices first and open', () => {
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('tablist', { name: 'Sezioni del contratto' })).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.replace(/\d+$/, ''))).toEqual(['Fatture', 'Documenti', 'Importi previsti', 'Cronologia']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    // Only the active tab is in the Tab order (roving tabindex).
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel', { name: /^Fatture/ })).toBeInTheDocument();
  });

  it('opens the tab named in the link (?tab=documents)', () => {
    mockSearchParams = new URLSearchParams('tab=documents');
    try {
      render(<ContractDetailPage />, { wrapper: createWrapper() });
      expect(tab('Documenti')).toHaveAttribute('aria-selected', 'true');
    } finally {
      mockSearchParams = new URLSearchParams();
    }
  });

  it('opens the cancellation letter at once from the home page link (?action=disdetta)', () => {
    mockSearchParams = new URLSearchParams('action=disdetta');
    try {
      render(<ContractDetailPage />, { wrapper: createWrapper() });
      expect(screen.getByRole('dialog', { name: 'Prepara la disdetta' })).toBeInTheDocument();
    } finally {
      mockSearchParams = new URLSearchParams();
    }
  });

  it('ignores an unknown tab in the link', () => {
    mockSearchParams = new URLSearchParams('tab=nope');
    try {
      render(<ContractDetailPage />, { wrapper: createWrapper() });
      expect(tab('Fatture')).toHaveAttribute('aria-selected', 'true');
    } finally {
      mockSearchParams = new URLSearchParams();
    }
  });

  it('moves between tabs with the arrow, Home and End keys', async () => {
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    tab('Fatture').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Documenti')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Documenti')).toHaveFocus();

    await userEvent.keyboard('{End}');
    expect(tab('Cronologia')).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: /^Cronologia/ })).toBeInTheDocument();

    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Fatture')).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(tab('Cronologia')).toHaveFocus();

    await userEvent.keyboard('{Home}');
    expect(tab('Fatture')).toHaveAttribute('aria-selected', 'true');
  });

  it('ignores other keys on the tablist', async () => {
    render(<ContractDetailPage />, { wrapper: createWrapper() });
    tab('Fatture').focus();

    await userEvent.keyboard('{ArrowDown}');

    expect(tab('Fatture')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('ContractDetailPage — financial values tab', () => {
  it('totals revenue and cost separately instead of blending them together', async () => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url === `/financial-values/by-contract/${uid(1)}`) {
        return Promise.resolve({
          data: [
            { id: uid(1), typeName: 'Ricavi', areaName: 'IT', financialAmount: 1000, month: 1, year: 2025, category: 'REVENUE' },
            { id: uid(2), typeName: 'Costi', areaName: 'IT', financialAmount: 400, month: 1, year: 2025, category: 'COST' },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));

    // Italian accounting format, thousands always grouped ("1.000,00 €").
    const eur = (n: number) =>
      new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
        .format(n)
        .replace(/ /g, ' ');

    expect(await screen.findByText('Totale ricavi')).toBeInTheDocument();
    expect(screen.getByText('Totale costi')).toBeInTheDocument();
    expect(screen.getByText('Margine netto')).toBeInTheDocument();
    expect(screen.getAllByText(eur(1000)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(eur(400)).length).toBeGreaterThan(0);
    expect(screen.getByText(eur(600))).toBeInTheDocument();
    expect(screen.queryByText(/^Totale$/)).not.toBeInTheDocument();
  });

  it('lists the months in calendar order, names the matched invoice, and shows no margin for a costs-only contract', async () => {
    mockContract({ workflowStage: 'DRAFT' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url === `/financial-values/by-contract/${uid(1)}`) {
        return Promise.resolve({
          data: [
            { id: uid(1), typeName: 'Costi', areaName: 'IT', financialAmount: 4800, month: 1, year: 2026, category: 'COST' },
            { id: uid(2), typeName: 'Costi', areaName: 'IT', financialAmount: 4800, month: 12, year: 2025, category: 'COST' },
          ],
        });
      }
      if (url.includes('/invoices')) {
        return Promise.resolve({ data: [{ id: uid(9), invoiceNumber: 'NCS-2026-01', matchStatus: 'CONFIRMED', matchedFinancialValueId: uid(1), ibanChanged: false, sepaBatchId: null }] });
      }
      return Promise.resolve({ data: [] });
    });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));

    expect(await screen.findByText('Totale costi')).toBeInTheDocument();
    const months = screen.getAllByRole('row').slice(1, 3).map((r) => r.textContent ?? '');
    expect(months[0]).toMatch(/dic 2025/i);
    expect(months[1]).toMatch(/gen 2026/i);
    expect(months[1]).toMatch(/NCS-2026-01\s*Abbinata/);
    expect(months[0]).toMatch(/Nessuna fattura/);
    expect(screen.queryByText('Totale ricavi')).not.toBeInTheDocument();
    expect(screen.queryByText('Margine netto')).not.toBeInTheDocument();
  });
});

describe('ContractDetailPage — history tab', () => {
  it('names who changed the status, "Sistema" when nobody did, and lists the approval workflow after', async () => {
    mockContract({ workflowStage: 'IN_REVIEW' });
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url === `/contract-history/contract/${uid(1)}`) {
        return Promise.resolve({
          data: [
            { id: uid(1), contractId: uid(1), modifiedById: uid(7), modifiedByName: 'Marco Bellini', modificationDate: '2026-01-10T10:00:00',
              previousStatus: 'DRAFT', newStatus: 'ACTIVE' },
            { id: uid(2), contractId: uid(1), modifiedById: null, modifiedByName: null, modificationDate: '2026-02-10T04:00:00',
              previousStatus: 'ACTIVE', newStatus: 'EXPIRED' },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    (contractWorkflowService.getEvents as jest.Mock).mockResolvedValue([
      { id: uid(1), fromStage: 'DRAFT', toStage: 'IN_REVIEW', action: 'SUBMIT', actorUsername: 'demo', comment: null,
        createdAt: '2026-01-05T09:00:00' },
    ]);

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /^cronologia/i }));

    const named = await screen.findByText('Da: Marco Bellini');
    expect(screen.getByText('Da: Sistema')).toBeInTheDocument();
    expect(screen.queryByText(/utente ID/i)).not.toBeInTheDocument();
    const workflow = await screen.findByText('Workflow di approvazione');
    // Status changes first, the approval workflow below them.
    expect(named.compareDocumentPosition(workflow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('ContractDetailPage — regenerate financial values button', () => {
  const contractWithFinancialTerms = {
    financialTypeId: uid(1),
    annualValue: 36000,
    billingFrequency: 'MONTHLY' as const,
  };

  it('shows the button for an ADMIN when the contract has financial terms set', async () => {
    mockContract(contractWithFinancialTerms);
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));

    expect(await screen.findByRole('button', { name: /rigenera importi previsti/i })).toBeInTheDocument();
  });

  it('hides the button when the contract has no financial terms set', async () => {
    mockContract({}); // baseContract has no financialTypeId/annualValue/billingFrequency
    mockAuthAs({ role: 'ADMIN' });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));

    expect(screen.queryByRole('button', { name: /rigenera importi previsti/i })).not.toBeInTheDocument();
  });

  it('hides the button for a MANAGER even when financial terms are set', async () => {
    mockContract(contractWithFinancialTerms);
    mockAuthAs({ role: 'MANAGER', managerId: uid(5) });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));

    expect(screen.queryByRole('button', { name: /rigenera importi previsti/i })).not.toBeInTheDocument();
  });

  it('calls generateFinancialValues and shows a summary toast on click', async () => {
    mockContract(contractWithFinancialTerms);
    mockAuthAs({ role: 'ADMIN' });
    (contractsService.generateFinancialValues as jest.Mock).mockResolvedValue({
      created: 5, regenerated: 2, skippedManual: 1, values: [],
    });

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));
    await userEvent.click(await screen.findByRole('button', { name: /rigenera importi previsti/i }));

    await waitFor(() => expect(contractsService.generateFinancialValues).toHaveBeenCalledWith(uid(1)));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('5 creati'))
    );
  });

  it('shows an error toast when regeneration fails', async () => {
    mockContract(contractWithFinancialTerms);
    mockAuthAs({ role: 'ADMIN' });
    (contractsService.generateFinancialValues as jest.Mock).mockRejectedValue(new Error('fail'));

    render(<ContractDetailPage />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('tab', { name: /importi previsti/i }));
    await userEvent.click(await screen.findByRole('button', { name: /rigenera importi previsti/i }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Rigenerazione degli importi previsti non riuscita')
    );
  });
});

describe('ContractDetailPage — the period card says what BCM needs about the renewal', () => {
  beforeEach(() => mockAuthAs({ role: 'MANAGER' }));
  afterEach(() => (api.get as jest.Mock).mockResolvedValue({ data: [] }));

  it('a contract that does not renew has nothing to cancel', () => {
    mockContract({ autoRenew: false });
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByText(/alla scadenza finisce, non c.è niente da disdire/)).toBeInTheDocument();
  });

  it('without the renewal and without a document, asks to fill it in', () => {
    mockContract({ autoRenew: undefined });
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(screen.getByText(/Non è indicato se si rinnova da solo.*Indicalo modificando il contratto/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apri i documenti' })).not.toBeInTheDocument();
  });

  it('without the renewal but with a document, opens the documents to check it', async () => {
    (api.get as jest.Mock).mockImplementation((url: string) =>
      Promise.resolve({ data: url.endsWith('/documents') ? [{ id: uid(7) }] : [] }));
    mockContract({ autoRenew: undefined });
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    await userEvent.click(await screen.findByRole('button', { name: 'Apri i documenti' }));

    expect(screen.getByText(/Il contratto ha un documento: aprilo per controllare rinnovo e preavviso/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Documenti/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Documents Tab Stub')).toBeInTheDocument();
  });

  it('with the AI reading on, offers to read renewal and notice from the PDF and starts it', async () => {
    // Jest turns a getter in the mock into a plain value: switch the flag on the mock itself.
    const flags = jest.requireMock('@/lib/featureFlags');
    flags.SHOW_TERMS_READING = true;
    try {
      (api.get as jest.Mock).mockImplementation((url: string) =>
        Promise.resolve({ data: url.endsWith('/documents') ? [{ id: uid(7) }] : [] }));
      mockContract({ autoRenew: undefined });
      render(<ContractDetailPage />, { wrapper: createWrapper() });

      await userEvent.click(await screen.findByRole('button', { name: 'Leggi rinnovo e scadenze dal PDF' }));

      expect(screen.getByText(/BCM può leggere rinnovo e preavviso dal PDF e proporteli da confermare/)).toBeInTheDocument();
      expect(screen.getByText('Documents Tab Stub: reading the terms')).toBeInTheDocument();
    } finally {
      flags.SHOW_TERMS_READING = false;
    }
  });
});
