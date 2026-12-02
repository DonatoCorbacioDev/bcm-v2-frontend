import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';
import { uid } from '../mocks/ids';

const loaded = (data: unknown[]) => ({ data, isLoading: false, isError: false });

jest.mock('@/hooks/useUpsertContract', () => ({ useUpsertContract: () => ({ mutateAsync: jest.fn(), isPending: false }) }));
jest.mock('@/hooks/useBusinessAreas', () => ({ useBusinessAreas: () => loaded([{ id: uid(1), name: 'Acquisti', description: '' }]) }));
jest.mock('@/hooks/useManagers', () => ({ useManagers: () => loaded([{ id: uid(4), firstName: 'Lucia', lastName: 'Verdi', email: 'l@v.it' }]) }));
jest.mock('@/hooks/useCounterparties', () => ({
  useCounterparties: () => loaded([
    { id: uid(10), name: 'Ferri Forniture', type: 'SUPPLIER' },
    { id: uid(11), name: 'Rossi Clienti', type: 'CUSTOMER' },
    { id: uid(12), name: 'Bianchi Misto', type: 'BOTH' },
  ]),
}));
const mockTwoTypes = [
  { id: uid(20), name: 'Ricavi', category: 'REVENUE' },
  { id: uid(21), name: 'Costi', category: 'COST' },
];
let mockTypes: unknown[] = mockTwoTypes;
// A tiny store, so the form re-renders when the list changes, as React Query does after a refetch.
const mockListeners = new Set<() => void>();
const mockSetTypes = (next: unknown[]) => { mockTypes = next; mockListeners.forEach((l) => l()); };
jest.mock('@/hooks/useFinancialTypes', () => ({
  useFinancialTypes: () => loaded(jest.requireActual('react').useSyncExternalStore(
    (l: () => void) => { mockListeners.add(l); return () => mockListeners.delete(l); },
    () => mockTypes,
  )),
}));
const mockCreateType = jest.fn();
jest.mock('@/hooks/useUpsertFinancialType', () => ({
  useUpsertFinancialType: () => ({ mutateAsync: mockCreateType, isPending: false }),
}));

import ContractForm from '@/components/contracts/ContractForm';
import { useAuthStore } from '@/store/authStore';

beforeEach(() => {
  mockTypes = mockTwoTypes;
  mockCreateType.mockReset();
  useAuthStore.setState({ user: { role: 'ADMIN' } as never });
});

async function chooseCounterparty(name: string) {
  await userEvent.click(screen.getByRole('combobox', { name: /controparte/i }));
  await userEvent.click(await screen.findByRole('option', { name }));
}

describe('ContractForm — the category follows the counterparty', () => {
  it('chooses Costi for a supplier', async () => {
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Ferri Forniture');

    expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent('Costi');
  });

  it('chooses Ricavi for a customer', async () => {
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Rossi Clienti');

    expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent('Ricavi');
  });

  it('leaves the choice open for a counterparty that is both supplier and customer, and lists costs first', async () => {
    mockTypes = [
      { id: uid(20), name: 'Vendite', category: 'REVENUE' },
      { id: uid(21), name: 'Utenze', category: 'COST' },
      { id: uid(22), name: 'Affitto', category: 'COST' },
      { id: uid(23), name: 'Canoni', category: 'REVENUE' },
    ];
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Bianchi Misto');

    const category = screen.getByRole('combobox', { name: /categoria/i });
    expect(category).not.toHaveTextContent(/Utenze|Affitto|Vendite|Canoni/);
    await userEvent.click(category);
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(
      ['Affitto (costo)', 'Utenze (costo)', 'Canoni (ricavo)', 'Vendite (ricavo)'],
    );
  });

  it('keeps a category already chosen', async () => {
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Ferri Forniture');
    await chooseCounterparty('Rossi Clienti');

    // Chosen with the first counterparty, not overwritten by the second.
    expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent('Costi');
  });

  it('leaves the choice open when there are several cost categories: picking the first would be a guess', async () => {
    mockTypes = [
      { id: uid(21), name: 'Affitto', category: 'COST' },
      { id: uid(22), name: 'Software e licenze', category: 'COST' },
    ];
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Ferri Forniture');

    expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent(/seleziona la categoria/i);
  });

  it('creates a missing category from the contract, as a cost for a supplier, and chooses it', async () => {
    mockCreateType.mockImplementation(async ({ payload }: { payload: { name: string; category: string } }) => {
      const created = { id: uid(30), ...payload };
      mockSetTypes([...mockTwoTypes, created]);
      return created;
    });
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });
    await chooseCounterparty('Ferri Forniture');
    await userEvent.click(screen.getByRole('button', { name: /nuova categoria/i }));
    await userEvent.type(screen.getByLabelText(/nome della nuova categoria/i), 'Software e licenze{Enter}');

    await waitFor(() => expect(mockCreateType).toHaveBeenCalledWith({ payload: { name: 'Software e licenze', description: '', category: 'COST' } }));
    await waitFor(() => expect(screen.queryByLabelText(/nome della nuova categoria/i)).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('combobox', { name: /categoria/i })).toHaveTextContent('Software e licenze'));
  });

  it('does not offer a new category to a responsabile, who cannot create one', () => {
    useAuthStore.setState({ user: { role: 'MANAGER' } as never });
    render(<ContractForm onClose={jest.fn()} />, { wrapper: createWrapper() });

    expect(screen.queryByRole('button', { name: /nuova categoria/i })).not.toBeInTheDocument();
  });
});
