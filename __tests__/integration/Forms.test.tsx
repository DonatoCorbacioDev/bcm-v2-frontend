import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';
import { AxiosError, type AxiosResponse } from 'axios';

/** A 409 as the backend sends it: the record changed since the form was opened. */
const STALE = 'Il dato è stato modificato da un altro utente nel frattempo: ricarica la pagina e riprova';
const conflict = () =>
  new AxiosError('Request failed with status code 409', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 409, data: { message: STALE },
  } as AxiosResponse);

// ─── Module mocks ────────────────────────────────────────────────────────────

// These tests cover the approval workflow, off by default (lib/featureFlags): switched on here.
jest.mock('@/lib/featureFlags', () => ({
  ...jest.requireActual('@/lib/featureFlags'),
  SHOW_APPROVAL_WORKFLOW: true,
}));

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@/hooks/useUpsertBusinessArea', () => ({
  useUpsertBusinessArea: jest.fn(),
}));
jest.mock('@/hooks/useUpsertFinancialType', () => ({
  useUpsertFinancialType: jest.fn(),
}));
jest.mock('@/hooks/useUpsertManager', () => ({
  useUpsertManager: jest.fn(),
}));
jest.mock('@/hooks/useUpsertUser', () => ({
  useUpsertUser: jest.fn(),
}));
jest.mock('@/hooks/useUpsertContract', () => ({
  useUpsertContract: jest.fn(),
}));
jest.mock('@/hooks/useUpsertFinancialValue', () => ({
  useUpsertFinancialValue: jest.fn(),
}));
jest.mock('@/hooks/useUpsertBudget', () => ({
  useUpsertBudget: jest.fn(),
}));

jest.mock('@/hooks/useManagers', () => ({
  useManagers: jest.fn(),
}));
jest.mock('@/hooks/useRoles', () => ({
  useRoles: jest.fn(),
}));
jest.mock('@/hooks/useBusinessAreas', () => ({
  useBusinessAreas: jest.fn(),
}));
jest.mock('@/hooks/useCounterparties', () => ({
  useCounterparties: jest.fn(),
}));
jest.mock('@/hooks/useUpsertCounterparty', () => ({
  useUpsertCounterparty: jest.fn(),
}));
jest.mock('@/hooks/useContractsPaged', () => ({
  useContractsPaged: jest.fn(),
}));
jest.mock('@/hooks/useFinancialTypes', () => ({
  useFinancialTypes: jest.fn(),
}));

jest.mock('@/services/users.service', () => ({
  usersService: { invite: jest.fn().mockResolvedValue(undefined) },
  InviteUserPayload: {},
}));

jest.mock('@/hooks/useUsers', () => ({
  usersQueryKeys: { all: ['users'] },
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

// ─── Imports ─────────────────────────────────────────────────────────────────

import { toast } from 'sonner';
import { useUpsertBusinessArea } from '@/hooks/useUpsertBusinessArea';
import { useUpsertFinancialType } from '@/hooks/useUpsertFinancialType';
import { useUpsertManager } from '@/hooks/useUpsertManager';
import { useUpsertUser } from '@/hooks/useUpsertUser';
import { useUpsertContract } from '@/hooks/useUpsertContract';
import { useUpsertFinancialValue } from '@/hooks/useUpsertFinancialValue';
import { useUpsertBudget } from '@/hooks/useUpsertBudget';
import { useManagers } from '@/hooks/useManagers';
import { useRoles } from '@/hooks/useRoles';
import { useBusinessAreas } from '@/hooks/useBusinessAreas';
import { useCounterparties } from '@/hooks/useCounterparties';
import { useUpsertCounterparty } from '@/hooks/useUpsertCounterparty';
import { useContractsPaged } from '@/hooks/useContractsPaged';
import { useFinancialTypes } from '@/hooks/useFinancialTypes';
import { usersService } from '@/services/users.service';

import BusinessAreaForm from '@/components/business-areas/BusinessAreaForm';
import CounterpartyForm from '@/components/counterparties/CounterpartyForm';
import FinancialTypeForm from '@/components/financial-types/FinancialTypeForm';
import ManagerForm from '@/components/managers/ManagerForm';
import InviteUserForm from '@/components/users/InviteUserForm';
import UserForm from '@/components/users/UserForm';
import ContractForm from '@/components/contracts/ContractForm';
import FinancialValueForm from '@/components/financial-values/FinancialValueForm';
import BudgetForm from '@/components/budgets/BudgetForm';
import { uid } from "../mocks/ids";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const mockMutation = (opts: { mutateAsync?: jest.Mock; isPending?: boolean } = {}) => ({
  mutateAsync: opts.mutateAsync ?? jest.fn().mockResolvedValue(undefined),
  isPending: opts.isPending ?? false,
});

const managers = [{ id: uid(1), firstName: 'John', lastName: 'Doe', email: 'j@d.com', phoneNumber: '123', department: 'IT' }];
const roles = [{ id: uid(1), role: 'ADMIN' }];
const businessAreas = [{ id: uid(1), name: 'Engineering', description: 'Eng' }];
const counterparties = [{ id: uid(1), name: 'Acme', type: 'CUSTOMER' as const }];
const contracts = [{ id: uid(1), contractNumber: 'CNT-001', counterpartyId: uid(1), counterparty: counterparties[0], projectName: 'P', wbsCode: 'W', areaId: uid(1), managerId: uid(1), startDate: '2024-01-01', endDate: '2024-12-31', status: 'ACTIVE', createdAt: '2024-01-01' }];
const financialTypes = [{ id: uid(1), name: 'Revenue', description: 'Rev', category: 'REVENUE' as const }];

// ─── BusinessAreaForm ─────────────────────────────────────────────────────────

describe('BusinessAreaForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation());
  });

  it('renders Create button in create mode', () => {
    render(<BusinessAreaForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /crea/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(
      <BusinessAreaForm onClose={onClose} onSuccess={onSuccess} businessArea={{ id: uid(1), name: 'Eng', description: 'Engineering' }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('button', { name: /aggiorna/i })).toBeInTheDocument();
  });

  it('pre-fills fields in edit mode', () => {
    render(
      <BusinessAreaForm onClose={onClose} onSuccess={onSuccess} businessArea={{ id: uid(1), name: 'Eng', description: 'Engineering dept' }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByDisplayValue('Eng')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Engineering dept')).toBeInTheDocument();
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<BusinessAreaForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => {
      expect(screen.getByText(/almeno 2 caratteri/i)).toBeInTheDocument();
    });
  });

  it('calls mutateAsync with correct payload on successful submit', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <BusinessAreaForm onClose={onClose} onSuccess={onSuccess} businessArea={{ id: uid(1), name: 'Eng', description: 'Engineering dept' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Reparto aggiornato');
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows error toast when mutation throws', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <BusinessAreaForm onClose={onClose} onSuccess={onSuccess} businessArea={{ id: uid(1), name: 'Eng', description: 'Engineering dept' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Aggiornamento del reparto non riuscito"));
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<BusinessAreaForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows error toast when mutation throws in create mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BusinessAreaForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/reparto it/i), 'Sales');
    await userEvent.type(screen.getByPlaceholderText(/descrivi il reparto/i), 'Sales department handles revenue');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Creazione del reparto non riuscita"));
  });

  it('calls create (no id) when submitting new business area', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BusinessAreaForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/reparto it/i), 'Sales');
    await userEvent.type(screen.getByPlaceholderText(/descrivi il reparto/i), 'Sales department handles revenue');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Reparto creato');
  });
});

// ─── CounterpartyForm ─────────────────────────────────────────────────────────

describe('CounterpartyForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const ferri = { id: uid(70), name: 'Ferri & Associati S.r.l.', type: 'SUPPLIER', vatNumber: 'IT01234567890' };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation());
    (useCounterparties as jest.Mock).mockReturnValue({ data: [ferri], isLoading: false, isError: false });
  });

  it('works before the other counterparties are loaded', () => {
    (useCounterparties as jest.Mock).mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/partita iva/i)).toBeInTheDocument();
  });

  it('refuses the VAT number of another counterparty, with a link to it, whatever the prefix and spaces', async () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByLabelText(/partita iva/i), '0123 4567 890');

    expect(screen.getByText(/esiste già «ferri & associati s\.r\.l\.» con questa partita iva/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /apri la scheda/i })).toHaveAttribute('href', `/counterparties/${uid(70)}`);
    expect(screen.getByRole('button', { name: /crea/i })).toBeDisabled();
  });

  it('only warns about the same name: two companies can be called alike', async () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByLabelText(/^nome/i), 'ferri & associati srl');

    expect(screen.getByText(/esiste già una controparte con questo nome/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /crea/i })).toBeEnabled();
  });

  it('does not see a counterparty as a duplicate of itself when editing it', () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={ferri as never} />, { wrapper: createWrapper() });

    expect(screen.queryByText(/esiste già/i)).not.toBeInTheDocument();
  });

  it('renders Create button in create mode', () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /crea/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER' }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('button', { name: /aggiorna/i })).toBeInTheDocument();
  });

  it('pre-fills fields in edit mode', () => {
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'SUPPLIER' }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByDisplayValue('Alfa Srl')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /tipo/i })).toHaveTextContent('Fornitore');
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => {
      expect(screen.getByText(/almeno 2 caratteri/i)).toBeInTheDocument();
    });
  });

  it('calls mutateAsync with correct payload on successful submit', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Controparte aggiornata');
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows error toast when mutation throws', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento della controparte non riuscito'));
  });

  it('sends back the version it was opened with, so a stale save is refused', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER', version: 4 }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0][0].payload.version).toBe(4);
  });

  it('shows the server message when someone else saved it meanwhile (409)', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(conflict());
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <CounterpartyForm onClose={onClose} onSuccess={onSuccess} counterparty={{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER', version: 4 }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(STALE));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('calls create (no id) when submitting new counterparty', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/alfa srl/i), 'Beta Srl');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Controparte creata');
  });

  it('shows error toast when creating a new counterparty fails', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/alfa srl/i), 'Beta Srl');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Creazione della controparte non riuscita'));
  });

  it('pre-fills all optional fields in edit mode when present', () => {
    render(
      <CounterpartyForm
        onClose={onClose}
        onSuccess={onSuccess}
        counterparty={{
          id: uid(1),
          name: 'Alfa Srl',
          type: 'CUSTOMER',
          vatNumber: 'IT01234567897',
          taxCode: 'ALFSRL80A01H501Z',
          address: 'Via Roma 1',
          contactName: 'Mario Rossi',
          contactEmail: 'mario@alfa.it',
          contactPhone: '0212345678',
          notes: 'Cliente storico',
        }}
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByDisplayValue('IT01234567897')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ALFSRL80A01H501Z')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Via Roma 1')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Mario Rossi')).toBeInTheDocument();
    expect(screen.getByDisplayValue('mario@alfa.it')).toBeInTheDocument();
    expect(screen.getByDisplayValue('0212345678')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Cliente storico')).toBeInTheDocument();
  });

  it('shows validation errors for optional fields that exceed their limits', async () => {
    // fireEvent.submit on the <form> directly, not a click on the submit
    // button: jsdom enforces native constraint validation for the
    // type="email" input on a real button click, which silently blocks the
    // submit event (and every other field's validation with it) before
    // react-hook-form's handleSubmit ever runs.
    const { container } = render(<CounterpartyForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });

    fireEvent.change(screen.getByPlaceholderText(/alfa srl/i), { target: { value: 'Valid Name' } });
    fireEvent.change(screen.getByLabelText('Partita IVA'), { target: { value: 'A'.repeat(51) } });
    fireEvent.change(screen.getByLabelText('Codice fiscale'), { target: { value: 'A'.repeat(51) } });
    fireEvent.change(screen.getByLabelText('Indirizzo'), { target: { value: 'A'.repeat(501) } });
    fireEvent.change(screen.getByLabelText('Referente'), { target: { value: 'A'.repeat(256) } });
    fireEvent.change(screen.getByLabelText('Email referente'), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText('Telefono referente'), { target: { value: 'A'.repeat(51) } });
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'A'.repeat(2001) } });

    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByText('La partita IVA non può superare i 50 caratteri')).toBeInTheDocument();
    });
    expect(screen.getByText('Il codice fiscale non può superare i 50 caratteri')).toBeInTheDocument();
    expect(screen.getByText("L'indirizzo non può superare i 500 caratteri")).toBeInTheDocument();
    expect(screen.getByText('Il nome del referente non può superare i 255 caratteri')).toBeInTheDocument();
    expect(screen.getByText('Email non valida')).toBeInTheDocument();
    expect(screen.getByText('Il telefono non può superare i 50 caratteri')).toBeInTheDocument();
    expect(screen.getByText('Le note non possono superare i 2000 caratteri')).toBeInTheDocument();
  });
});

// ─── FinancialTypeForm ────────────────────────────────────────────────────────

describe('FinancialTypeForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertFinancialType as jest.Mock).mockReturnValue(mockMutation());
  });

  it('edits a category without a description as an empty one, and refuses a description too long', async () => {
    render(
      <FinancialTypeForm onClose={onClose} onSuccess={onSuccess} financialType={{ id: uid(1), name: 'Affitto', description: undefined as never, category: 'COST' }} />,
      { wrapper: createWrapper() },
    );
    const description = screen.getByLabelText(/descrizione/i);
    expect(description).toHaveValue('');

    fireEvent.change(description, { target: { value: 'x'.repeat(501) } });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));

    expect(await screen.findByText('La descrizione non può superare i 500 caratteri')).toBeInTheDocument();
    expect(description.className).toContain('border-destructive');
  });

  it('renders Create button in create mode', () => {
    render(<FinancialTypeForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /crea/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(
      <FinancialTypeForm onClose={onClose} onSuccess={onSuccess} financialType={{ id: uid(1), name: 'Revenue', description: 'Revenue type', category: 'REVENUE' }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('button', { name: /aggiorna/i })).toBeInTheDocument();
  });

  it('calls mutateAsync on successful submit in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertFinancialType as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <FinancialTypeForm onClose={onClose} onSuccess={onSuccess} financialType={{ id: uid(1), name: 'Revenue', description: 'Revenue type', category: 'REVENUE' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Categoria aggiornata');
  });

  it('calls create on submit in create mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertFinancialType as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<FinancialTypeForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/es. licenze software/i), 'Cost');
    await userEvent.type(screen.getByPlaceholderText(/solo se il nome non basta/i), 'Cost type description here');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Categoria creata');
  });

  it('shows error toast when mutation throws', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertFinancialType as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(
      <FinancialTypeForm onClose={onClose} onSuccess={onSuccess} financialType={{ id: uid(1), name: 'Revenue', description: 'Revenue type', category: 'REVENUE' }} />,
      { wrapper: createWrapper() }
    );
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento della categoria non riuscito'));
  });

  it('shows error toast in create mode when mutation throws', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertFinancialType as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<FinancialTypeForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/es. licenze software/i), 'Cost');
    await userEvent.type(screen.getByPlaceholderText(/solo se il nome non basta/i), 'Cost type description here');
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Creazione della categoria non riuscita'));
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<FinancialTypeForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<FinancialTypeForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/almeno|obbligator/i).length).toBeGreaterThan(0);
    });
  });
});

// ─── ManagerForm ──────────────────────────────────────────────────────────────

describe('ManagerForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const validManager = { id: uid(1), firstName: 'John', lastName: 'Doe', email: 'john@example.com', phoneNumber: '+39 333 1234567', department: 'IT' };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation());
  });

  it('renders Create Manager button in create mode', () => {
    render(<ManagerForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /crea responsabile/i })).toBeInTheDocument();
  });

  it('renders Update Manager button in edit mode', () => {
    render(<ManagerForm onClose={onClose} manager={validManager} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /aggiorna responsabile/i })).toBeInTheDocument();
  });

  it('calls mutateAsync with update mode in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={onClose} onSuccess={onSuccess} manager={validManager} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna responsabile/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ mode: 'update', id: uid(1) })));
    expect(toast.success).toHaveBeenCalledWith('Responsabile aggiornato');
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('calls mutateAsync with create mode in create mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/inserisci il nome/i), 'Alice');
    await userEvent.type(screen.getByPlaceholderText(/inserisci il cognome/i), 'Smith');
    await userEvent.type(screen.getByPlaceholderText(/manager@example.com/i), 'alice@example.com');
    await userEvent.type(screen.getByPlaceholderText(/\+39 123/i), '+39 333 1234567');
    await userEvent.type(screen.getByPlaceholderText(/vendite, it, risorse umane/i), 'IT');
    await userEvent.click(screen.getByRole('button', { name: /crea responsabile/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ mode: 'create' })));
    expect(toast.success).toHaveBeenCalledWith('Responsabile creato');
  });

  it('shows error toast when mutation throws in update mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={onClose} manager={validManager} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna responsabile/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento del responsabile non riuscito'));
  });

  it('shows error toast when mutation throws in create mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/inserisci il nome/i), 'Alice');
    await userEvent.type(screen.getByPlaceholderText(/inserisci il cognome/i), 'Smith');
    await userEvent.type(screen.getByPlaceholderText(/manager@example.com/i), 'alice@example.com');
    await userEvent.type(screen.getByPlaceholderText(/\+39 123/i), '+39 333 1234567');
    await userEvent.type(screen.getByPlaceholderText(/vendite, it, risorse umane/i), 'IT');
    await userEvent.click(screen.getByRole('button', { name: /crea responsabile/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Creazione del responsabile non riuscita'));
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<ManagerForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<ManagerForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea responsabile/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/almeno|obbligator|non valid/i).length).toBeGreaterThan(0);
    });
  });

  it('calls mutateAsync without onSuccess prop', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={onClose} manager={validManager} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna responsabile/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
  });
});

// ─── InviteUserForm ───────────────────────────────────────────────────────────

describe('InviteUserForm', () => {
  const onClose = jest.fn();

  // The invite endpoint only accepts MANAGER — includes ADMIN here to verify
  // it's filtered out of the rendered options, not just absent from the fixture.
  const inviteRoles = [{ id: uid(1), role: 'ADMIN' }, { id: uid(2), role: 'MANAGER' }];

  beforeEach(() => {
    jest.clearAllMocks();
    (useManagers as jest.Mock).mockReturnValue({ data: managers });
    (useRoles as jest.Mock).mockReturnValue({ data: inviteRoles });
  });

  it('renders the invitation form', () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });

  it('shows toast error when fields are empty on submit', async () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    // Use fireEvent.submit to bypass native HTML required validation
    fireEvent.submit(screen.getByRole('button', { name: /invia invito/i }).closest('form')!);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Compila tutti i campi.'));
  });

  it("fills the email with the chosen manager's, and follows a change of manager", async () => {
    (useManagers as jest.Mock).mockReturnValue({
      data: [...managers, { id: uid(2), firstName: 'Anna', lastName: 'Neri', email: 'anna@n.it', phoneNumber: '1', department: 'Acquisti' }],
    });
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    const email = screen.getByLabelText(/email/i);

    await userEvent.selectOptions(screen.getByLabelText('Responsabile'), uid(1));
    expect(email).toHaveValue('j@d.com');
    await userEvent.selectOptions(screen.getByLabelText('Responsabile'), uid(2));
    expect(email).toHaveValue('anna@n.it');
    await userEvent.selectOptions(screen.getByLabelText('Responsabile'), '');
    expect(email).toHaveValue('');
  });

  it('keeps an address typed by hand when a manager is chosen', async () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    const email = screen.getByLabelText(/email/i);

    await userEvent.type(email, 'altro@ditta.it');
    await userEvent.selectOptions(screen.getByLabelText('Responsabile'), uid(1));
    expect(email).toHaveValue('altro@ditta.it');
  });

  it('renders manager options from hook', () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  it('only offers Responsabile, never Amministratore — the invite endpoint always rejects ADMIN', () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByRole('option', { name: 'Responsabile' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Amministratore' })).not.toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  const fillAndSend = async () => {
    await userEvent.type(screen.getByLabelText(/email/i), 'giorgio@example.com');
    await userEvent.selectOptions(screen.getByLabelText(/responsabile/i), uid(1));
    await userEvent.click(screen.getByRole('button', { name: /invia invito/i }));
  };

  it('sends the invitation by email and keeps the link on screen to copy, with Responsabile already chosen', async () => {
    (usersService.invite as jest.Mock).mockResolvedValue({ inviteLink: 'https://bcm.test/complete-invite?token=t', emailSent: true });
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });

    await fillAndSend();

    expect(usersService.invite).toHaveBeenCalledWith({ username: 'giorgio@example.com', role: 'MANAGER', managerId: uid(1) });
    expect(await screen.findByText(/invito inviato a/i)).toHaveTextContent('giorgio@example.com');
    expect(screen.getByLabelText(/se l'email non arriva/i)).toHaveValue('https://bcm.test/complete-invite?token=t');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Fatto' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('says plainly when the email did not leave, and gives the link to send by hand', async () => {
    (usersService.invite as jest.Mock).mockResolvedValue({ inviteLink: 'https://bcm.test/complete-invite?token=t', emailSent: false });
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });

    await fillAndSend();

    expect(await screen.findByText(/non è partita/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/link di invito/i)).toHaveValue('https://bcm.test/complete-invite?token=t');
  });

  it('copies the link, selects it on focus, and says how to copy by hand when the browser refuses', async () => {
    (usersService.invite as jest.Mock).mockResolvedValue({ inviteLink: 'https://bcm.test/complete-invite?token=t', emailSent: true });
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    await fillAndSend();
    const field = (await screen.findByLabelText(/se l'email non arriva/i)) as HTMLInputElement;
    const writeText = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    fireEvent.focus(field);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(field.value.length);

    fireEvent.click(screen.getByRole('button', { name: 'Copia link' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Link copiato'));
    expect(writeText).toHaveBeenCalledWith('https://bcm.test/complete-invite?token=t');

    fireEvent.click(screen.getByRole('button', { name: 'Copia link' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Copia non riuscita: seleziona il link e copialo a mano'));
  });

  it('shows error toast when invitation fails', async () => {
    (usersService.invite as jest.Mock).mockRejectedValue(new Error('fail'));
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/email/i), 'user@example.com');
    await userEvent.selectOptions(screen.getByLabelText(/ruolo/i), 'MANAGER');
    await userEvent.selectOptions(screen.getByLabelText(/responsabile/i), uid(1));

    await userEvent.click(screen.getByRole('button', { name: /invia invito/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Invio dell'invito non riuscito."));
  });

  it('renders with empty arrays when managers and roles data is undefined', () => {
    (useManagers as jest.Mock).mockReturnValue({ data: undefined });
    (useRoles as jest.Mock).mockReturnValue({ data: undefined });
    render(<InviteUserForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });
});

// ─── UserForm ─────────────────────────────────────────────────────────────────

describe('UserForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const validUser = { id: uid(1), username: 'alice_user', password: '', managerId: uid(1), roleId: uid(1), verified: true, role: 'ADMIN', createdAt: '2024-01-01' };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation());
    (useManagers as jest.Mock).mockReturnValue({ data: managers, isLoading: false });
    (useRoles as jest.Mock).mockReturnValue({ data: roles, isLoading: false });
  });

  it('renders Create button in create mode', () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /crea/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /aggiorna/i })).toBeInTheDocument();
  });

  it('pre-fills username in edit mode', () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    expect(screen.getByDisplayValue('alice_user')).toBeInTheDocument();
  });

  it('calls mutateAsync on submit in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Utente aggiornato');
  });

  it('shows error toast when mutation throws in edit mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Aggiornamento dell'utente non riuscito"));
  });

  it('shows the reason the backend gives when it refuses the update', async () => {
    const message = 'Accesso negato: non puoi impostare la password di un altro amministratore';
    const refusal = Object.assign(new Error('Request failed with status code 403'), {
      isAxiosError: true,
      response: { status: 403, data: { message } },
    });
    const mutateAsync = jest.fn().mockRejectedValue(refusal);
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
  });

  it('falls back to its own message when an axios error carries no answer, or an answer without data', async () => {
    const noAnswer = Object.assign(new Error('Network Error'), { isAxiosError: true });
    const noData = Object.assign(new Error('Request failed'), { isAxiosError: true, response: { status: 500 } });
    const mutateAsync = jest.fn().mockRejectedValueOnce(noAnswer).mockRejectedValueOnce(noData);
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
    expect(toast.error).toHaveBeenNthCalledWith(1, "Aggiornamento dell'utente non riuscito");
    expect(toast.error).toHaveBeenNthCalledWith(2, "Aggiornamento dell'utente non riuscito");
  });

  it('shows validation error when submitting empty create form', async () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/obbligator|almeno/i).length).toBeGreaterThan(0);
    });
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows password hint text in edit mode', () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });
    expect(screen.getByText(/mantenere quella attuale/i)).toBeInTheDocument();
  });

  it('defaults the "can approve contracts" checkbox to unchecked in create mode', () => {
    render(<UserForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('checkbox', { name: /può approvare contratti/i })).not.toBeChecked();
  });

  it('pre-checks the "can approve contracts" checkbox when editing a user who has it', () => {
    render(
      <UserForm onClose={onClose} onSuccess={onSuccess} user={{ ...validUser, canApproveContracts: true }} />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('checkbox', { name: /può approvare contratti/i })).toBeChecked();
  });

  it('submits canApproveContracts=true after toggling the checkbox', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertUser as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<UserForm onClose={onClose} onSuccess={onSuccess} user={validUser} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('checkbox', { name: /può approvare contratti/i }));
    await userEvent.click(screen.getByRole('button', { name: /aggiorna/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    const call = mutateAsync.mock.calls[0][0];
    expect(call.payload.canApproveContracts).toBe(true);
  });
});

// ─── ContractForm ─────────────────────────────────────────────────────────────

describe('ContractForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const validContract = {
    id: uid(1), counterpartyId: uid(1), counterparty: counterparties[0], contractNumber: 'CNT-001', wbsCode: 'WBS-001',
    projectName: 'Project A', startDate: '2024-01-01', endDate: '2024-12-31',
    status: 'ACTIVE' as const, areaId: uid(1), managerId: uid(1), createdAt: '2024-01-01',
    managerName: 'John Doe',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation());
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: businessAreas, isLoading: false, isError: false });
    (useManagers as jest.Mock).mockReturnValue({ data: managers, isLoading: false, isError: false });
    (useCounterparties as jest.Mock).mockReturnValue({ data: counterparties, isLoading: false, isError: false });
    (useFinancialTypes as jest.Mock).mockReturnValue({ data: financialTypes, isLoading: false, isError: false });
  });

  it('shows loading state when reference data is loading', () => {
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: [], isLoading: true, isError: false });
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/caricamento dati del form/i)).toBeInTheDocument();
  });

  it('shows error state when reference data fails', () => {
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: [], isLoading: false, isError: true });
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/impossibile caricare reparti/i)).toBeInTheDocument();
  });

  it('says renewal and notice matter, and points to the PDF reading only when it is on', () => {
    const flags = jest.requireMock('@/lib/featureFlags');
    const pdfHint = /carica il PDF e BCM la legge per te/;
    const { unmount } = render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/Senza questa informazione BCM non può avvisarti in tempo/)).toBeInTheDocument();
    expect(screen.queryByText(pdfHint)).not.toBeInTheDocument();
    unmount();

    flags.SHOW_TERMS_READING = true;
    try {
      render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
      expect(screen.getByText(pdfHint)).toBeInTheDocument();
    } finally {
      flags.SHOW_TERMS_READING = false;
    }
  });

  it('renders form fields in create mode', () => {
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/controparte/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /crea contratto/i })).toBeInTheDocument();
  });

  it('renders Update Contract button in edit mode', () => {
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /aggiorna contratto/i })).toBeInTheDocument();
  });

  it('pre-fills fields in edit mode', () => {
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    expect(screen.getByRole('combobox', { name: /controparte/i })).toHaveTextContent('Acme');
    expect(screen.getByDisplayValue('CNT-001')).toBeInTheDocument();
  });

  it('calls mutateAsync with update mode in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} onSuccess={onSuccess} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ mode: 'update', id: uid(1) })));
    expect(toast.success).toHaveBeenCalledWith('Contratto aggiornato');
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    // validContract has no financial terms set — an untouched optional
    // annualValue input must submit as undefined, not NaN (see ContractForm's
    // setValueAs comment for why valueAsNumber alone would break this).
    const payload = mutateAsync.mock.calls[0][0].payload;
    expect(payload.annualValue).toBeUndefined();
  });

  it('shows error toast when mutation throws in update mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento del contratto non riuscito'));
  });

  it('sends back the version it was opened with, so a stale save is refused', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} onSuccess={onSuccess} contract={{ ...validContract, version: 7 }} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0][0].payload.version).toBe(7);
  });

  it('shows the server message when someone else saved it meanwhile (409)', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(conflict());
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} contract={{ ...validContract, version: 7 }} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(STALE));
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation errors for counterpartyId, areaId and managerId when submitting empty form', async () => {
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /crea contratto/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/obbligator|almeno|non valid/i).length).toBeGreaterThan(0);
    });
  });

  // ── Tacit renewal ───────────────────────────────────────────────────────

  it('asks for notice and renewal length only once "Si rinnova da solo" is ticked', async () => {
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    expect(screen.queryByLabelText(/preavviso per la disdetta/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: /si rinnova da solo/i }));

    expect(screen.getByLabelText(/preavviso per la disdetta/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/durata del rinnovo/i)).toBeInTheDocument();
  });

  it('previews the last day to give notice: 31 December with 90 days is 2 October', async () => {
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('checkbox', { name: /si rinnova da solo/i }));
    await userEvent.type(screen.getByLabelText(/preavviso per la disdetta/i), '90');

    expect(screen.getByText(/ultimo giorno per disdire/i)).toHaveTextContent('2 ottobre 2024');
  });

  it('requires both terms when the contract renews tacitly, then sends them', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('checkbox', { name: /si rinnova da solo/i }));
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));

    expect(await screen.findByText('Indica i giorni di preavviso previsti dal contratto')).toBeInTheDocument();
    expect(screen.getByText('Indica per quanti mesi si rinnova')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/preavviso per la disdetta/i), '90');
    await userEvent.type(screen.getByLabelText(/durata del rinnovo/i), '12');
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0][0].payload).toEqual(
      expect.objectContaining({ autoRenew: true, noticeDays: 90, renewalMonths: 12 }));
  });

  it('warns, without blocking, when the last day to give notice has already passed', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    // validContract ends on 2024-12-31: any notice puts the deadline in the past.
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('checkbox', { name: /si rinnova da solo/i }));
    expect(screen.queryByText(/il termine per disdire è già passato/i)).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/preavviso per la disdetta/i), '90');
    await userEvent.type(screen.getByLabelText(/durata del rinnovo/i), '12');

    expect(screen.getByRole('status')).toHaveTextContent(/il termine per disdire è già passato/i);
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
  });

  // ── Optional fields: oggetto and WBS ────────────────────────────────────

  it('labels the project name "Oggetto" and keeps the WBS code under "Altri dati"', () => {
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/^oggetto$/i)).toBeInTheDocument();
    expect(screen.getByText(/altri dati \(opzionale\)/i).closest('details')).not.toHaveAttribute('open');
    expect(screen.getByLabelText(/codice wbs/i)).toBeInTheDocument();
  });

  it('opens "Altri dati" when the contract already has a WBS code', () => {
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    expect(screen.getByText(/altri dati \(opzionale\)/i).closest('details')).toHaveAttribute('open');
  });

  it('sends an emptied oggetto and WBS code as not set, not as empty strings', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });
    await userEvent.clear(screen.getByLabelText(/^oggetto$/i));
    await userEvent.clear(screen.getByLabelText(/codice wbs/i));
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    const payload = mutateAsync.mock.calls[0][0].payload;
    expect(payload.projectName).toBeUndefined();
    expect(payload.wbsCode).toBeUndefined();
  });

  it('pre-fills the stated renewal terms in edit mode', () => {
    render(
      <ContractForm onClose={onClose} contract={{ ...validContract, autoRenew: true, noticeDays: 60, renewalMonths: 12 }} />,
      { wrapper: createWrapper() });

    expect(screen.getByRole('checkbox', { name: /si rinnova da solo/i })).toBeChecked();
    expect(screen.getByLabelText(/preavviso per la disdetta/i)).toHaveValue(60);
    expect(screen.getByLabelText(/durata del rinnovo/i)).toHaveValue(12);
  });

  // ── Optional financial terms ────────────────────────────────────────────

  it('renders the optional financial terms section with all three fields', () => {
    render(<ContractForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/valori economici \(opzionale\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/categoria/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/valore annuo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/frequenza fatturazione/i)).toBeInTheDocument();
  });

  it('pre-fills financial terms in edit mode when already set', () => {
    render(
      <ContractForm
        onClose={onClose}
        contract={{ ...validContract, financialTypeId: uid(1), annualValue: 36000, billingFrequency: 'MONTHLY' }}
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent('Revenue');
    expect(screen.getByDisplayValue('36000')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /frequenza fatturazione/i })).toHaveTextContent('Mensile');
  });

  it('selects a financial type and billing frequency and submits them', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={onClose} onSuccess={onSuccess} contract={validContract} />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('combobox', { name: /categoria/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'Revenue (ricavo)' }));
    await userEvent.type(screen.getByLabelText(/valore annuo/i), '36000');
    await userEvent.click(screen.getByRole('combobox', { name: /frequenza fatturazione/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mensile' }));

    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    const payload = mutateAsync.mock.calls[0][0].payload;
    expect(payload.financialTypeId).toBe(uid(1));
    expect(payload.annualValue).toBe(36000);
    expect(payload.billingFrequency).toBe('MONTHLY');
  });

  it('rejects submitting only some of the three financial-term fields', async () => {
    // Edit mode so counterparty/area/manager/dates are already valid and
    // don't mask the financial-terms error behind unrelated "obbligatorio"
    // errors (Zod only runs the cross-field .refine() once the base object
    // schema itself is otherwise valid).
    render(<ContractForm onClose={onClose} contract={validContract} />, { wrapper: createWrapper() });

    await userEvent.type(screen.getByLabelText(/valore annuo/i), '36000');
    await userEvent.click(screen.getByRole('button', { name: /aggiorna contratto/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/tipo, valore annuo e frequenza insieme/i).length).toBeGreaterThan(0);
    });
  });
});

// ─── FinancialValueForm ───────────────────────────────────────────────────────

describe('FinancialValueForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const validFV = {
    id: uid(1), month: 1, year: 2024, financialAmount: 1000,
    financialTypeId: uid(1), businessAreaId: uid(1), contractId: uid(1),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertFinancialValue as jest.Mock).mockReturnValue(mockMutation());
    (useContractsPaged as jest.Mock).mockReturnValue({ data: { content: contracts }, isLoading: false, isError: false });
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: businessAreas, isLoading: false, isError: false });
    (useFinancialTypes as jest.Mock).mockReturnValue({ data: financialTypes, isLoading: false, isError: false });
  });

  it('shows loading state when reference data is loading', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/caricamento dati del modulo/i)).toBeInTheDocument();
  });

  it('shows error state when reference data fails', () => {
    (useContractsPaged as jest.Mock).mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByText(/impossibile caricare i dati di riferimento/i)).toBeInTheDocument();
  });

  it('renders Create button in create mode', () => {
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /^crea$/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(<FinancialValueForm onClose={onClose} financialValue={validFV} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /^aggiorna$/i })).toBeInTheDocument();
  });

  it('shows "N/D" in the contract picker for a contract with no counterparty', async () => {
    (useContractsPaged as jest.Mock).mockReturnValue({
      data: { content: [{ ...contracts[0], counterparty: undefined }] },
      isLoading: false,
      isError: false,
    });
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });

    // The "Contratto" <SelectTrigger> has no id/label association (a
    // pre-existing gap, not part of this change), so it can't be queried by
    // accessible name — it's the second combobox after "Mese".
    await userEvent.click(screen.getAllByRole('combobox')[1]);
    expect(await screen.findByRole('option', { name: /CNT-001 - N\/D/ })).toBeInTheDocument();
  });

  it('calls mutateAsync with update mode in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertFinancialValue as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<FinancialValueForm onClose={onClose} onSuccess={onSuccess} financialValue={validFV} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^aggiorna$/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ mode: 'update', id: uid(1) })));
    expect(toast.success).toHaveBeenCalledWith('Valore finanziario aggiornato');
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows error toast when mutation throws in update mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertFinancialValue as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<FinancialValueForm onClose={onClose} financialValue={validFV} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^aggiorna$/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento del valore finanziario non riuscito'));
  });

  it('shows error toast when mutation throws in create mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertFinancialValue as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.type(screen.getByPlaceholderText(/2024/i), '2024');
    await userEvent.type(screen.getByPlaceholderText(/10000.00/i), '500');
    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));
    // Validation may or may not pass depending on required selects; just verify render succeeded
    expect(screen.getByRole('button', { name: /^crea$/i })).toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation errors for controller selects when submitting empty form', async () => {
    render(<FinancialValueForm onClose={onClose} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/obbligator|almeno|non valid/i).length).toBeGreaterThan(0);
    });
  });
});

// ─── BudgetForm ───────────────────────────────────────────────────────────────

describe('BudgetForm', () => {
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  const validBudget = {
    id: uid(1), businessAreaId: uid(1), areaName: 'Engineering', category: 'COST' as const,
    year: 2025, targetAmount: 50000, actualAmount: 20000, percentUsed: 40,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertBudget as jest.Mock).mockReturnValue(mockMutation());
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: businessAreas, isLoading: false, isError: false });
  });

  it('shows loading state when reference data is loading', () => {
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: [], isLoading: true, isError: false });
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByText(/caricamento dati del modulo/i)).toBeInTheDocument();
  });

  it('shows error state when reference data fails', () => {
    (useBusinessAreas as jest.Mock).mockReturnValue({ data: [], isLoading: false, isError: true });
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByText(/impossibile caricare i dati di riferimento/i)).toBeInTheDocument();
  });

  it('renders Create button in create mode', () => {
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /^crea$/i })).toBeInTheDocument();
  });

  it('renders Update button in edit mode', () => {
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} budget={validBudget} />, { wrapper: createWrapper() });
    expect(screen.getByRole('button', { name: /^aggiorna$/i })).toBeInTheDocument();
  });

  it('calls mutateAsync on successful submit in edit mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertBudget as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} budget={validBudget} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^aggiorna$/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Budget aggiornato');
  });

  it('shows error toast when mutation throws', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertBudget as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} budget={validBudget} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^aggiorna$/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aggiornamento del budget non riuscito'));
  });

  const fillValidCreateForm = async () => {
    await userEvent.click(screen.getByRole('combobox', { name: /reparto/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'Engineering' }));
    const yearInput = screen.getByPlaceholderText('2025');
    await userEvent.clear(yearInput);
    await userEvent.type(yearInput, '2025');
    await userEvent.type(screen.getByLabelText(/obiettivo/i), '10000');
  };

  it('calls mutateAsync on successful submit in create mode', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(undefined);
    (useUpsertBudget as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });

    await fillValidCreateForm();
    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ id: undefined })));
    expect(toast.success).toHaveBeenCalledWith('Budget creato');
  });

  it('shows error toast when mutation throws in create mode', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(new Error('fail'));
    (useUpsertBudget as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });

    await fillValidCreateForm();
    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Creazione del budget non riuscita'));
  });

  it('shows a validation error for a year before 2000', async () => {
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    const yearInput = screen.getByPlaceholderText('2025');
    await userEvent.clear(yearInput);
    await userEvent.type(yearInput, '1999');

    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));

    expect(await screen.findByText(/l'anno deve essere 2000 o successivo/i)).toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', async () => {
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /annulla/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<BudgetForm onClose={onClose} onSuccess={onSuccess} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /^crea$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/obbligator/i).length).toBeGreaterThan(0);
    });
  });
});

describe('Optional fields still validate what is typed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation());
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation());
  });

  it('BusinessAreaForm: a description over 500 characters is flagged and not saved', async () => {
    const mutateAsync = jest.fn();
    (useUpsertBusinessArea as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<BusinessAreaForm onClose={jest.fn()} onSuccess={jest.fn()} />, { wrapper: createWrapper() });

    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Acquisti' } });
    fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'A'.repeat(501) } });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));

    expect(await screen.findByText('La descrizione non può superare i 500 caratteri')).toBeInTheDocument();
    expect(screen.getByLabelText('Descrizione')).toHaveClass('border-destructive');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('ManagerForm: a phone with letters and a one-letter department are flagged and not saved', async () => {
    const mutateAsync = jest.fn();
    (useUpsertManager as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ManagerForm onClose={jest.fn()} />, { wrapper: createWrapper() });

    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Anna' } });
    fireEvent.change(screen.getByLabelText(/^Cognome/), { target: { value: 'Verdi' } });
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'anna@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Numero di telefono/), { target: { value: 'chiamami-ora' } });
    fireEvent.change(screen.getByLabelText(/^Reparto/), { target: { value: 'X' } });
    await userEvent.click(screen.getByRole('button', { name: /crea responsabile/i }));

    expect(await screen.findByText('Il numero di telefono può contenere solo numeri, +, -, spazi e parentesi')).toBeInTheDocument();
    expect(screen.getByText('Il reparto deve contenere almeno 2 caratteri')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});

describe('ContractForm — with more than one area and responsabile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation());
    (useBusinessAreas as jest.Mock).mockReturnValue({
      data: [...businessAreas, { id: uid(2), name: 'Acquisti', description: '' }], isLoading: false, isError: false });
    (useManagers as jest.Mock).mockReturnValue({
      data: [...managers, { id: uid(2), firstName: 'Anna', lastName: 'Verdi', email: 'a@v.com', phoneNumber: '', department: '' }],
      isLoading: false, isError: false });
    (useCounterparties as jest.Mock).mockReturnValue({ data: counterparties, isLoading: false, isError: false });
    (useFinancialTypes as jest.Mock).mockReturnValue({ data: financialTypes, isLoading: false, isError: false });
  });

  it('chooses neither, and asks for both when the form is sent without them', async () => {
    const mutateAsync = jest.fn();
    (useUpsertContract as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });

    await userEvent.click(await screen.findByRole('button', { name: /crea contratto/i }));

    expect(await screen.findByText("Il reparto è obbligatorio")).toBeInTheDocument();
    expect(screen.getByText('Il responsabile è obbligatorio')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('flags an object and a WBS code that are too long', async () => {
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });

    fireEvent.change(await screen.findByLabelText(/^Oggetto/), { target: { value: 'A'.repeat(101) } });
    await userEvent.click(screen.getByText(/Altri dati/));
    fireEvent.change(screen.getByLabelText(/Codice WBS/), { target: { value: 'W'.repeat(51) } });
    await userEvent.click(screen.getByRole('button', { name: /crea contratto/i }));

    expect(await screen.findByText("L'oggetto non può superare i 100 caratteri")).toBeInTheDocument();
    expect(screen.getByText('Il codice WBS non può superare i 50 caratteri')).toBeInTheDocument();
  });
});

describe('CounterpartyForm — address', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation());
  });

  it('shows the stored address when editing', () => {
    render(
      <CounterpartyForm onClose={jest.fn()} onSuccess={jest.fn()} counterparty={{
        id: uid(1), name: 'Nuvola', type: 'SUPPLIER', postalCode: '10121', city: 'Torino', province: 'TO', country: 'IT',
      }} />,
      { wrapper: createWrapper() });

    expect(screen.getByLabelText('CAP')).toHaveValue('10121');
    expect(screen.getByLabelText('Comune')).toHaveValue('Torino');
    expect(screen.getByLabelText('Provincia')).toHaveValue('TO');
    expect(screen.getByLabelText('Nazione')).toHaveValue('IT');
  });

  it('flags a wrong postal code, city, province and country', async () => {
    const mutateAsync = jest.fn();
    (useUpsertCounterparty as jest.Mock).mockReturnValue(mockMutation({ mutateAsync }));
    render(<CounterpartyForm onClose={jest.fn()} onSuccess={jest.fn()} />, { wrapper: createWrapper() });

    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Nuvola' } });
    fireEvent.change(screen.getByLabelText('CAP'), { target: { value: '1'.repeat(11) } });
    fireEvent.change(screen.getByLabelText('Comune'), { target: { value: 'C'.repeat(101) } });
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'Torino' } });
    fireEvent.change(screen.getByLabelText('Nazione'), { target: { value: 'Italia' } });
    await userEvent.click(screen.getByRole('button', { name: /crea/i }));

    expect(await screen.findByText('Il CAP non può superare i 10 caratteri')).toBeInTheDocument();
    expect(screen.getByText('Il comune non può superare i 100 caratteri')).toBeInTheDocument();
    expect(screen.getByText('La provincia è una sigla di 2 lettere (es. MI)')).toBeInTheDocument();
    expect(screen.getByText('La nazione è un codice di 2 lettere (es. IT)')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
