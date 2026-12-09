import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';
import { uid } from '../mocks/ids';

const loaded = (data: unknown[]) => ({ data, isLoading: false, isError: false });
const mockSave = jest.fn();

jest.mock('@/hooks/useUpsertContract', () => ({ useUpsertContract: () => ({ mutateAsync: mockSave, isPending: false }) }));
jest.mock('@/hooks/useBusinessAreas', () => ({ useBusinessAreas: () => loaded([{ id: uid(1), name: 'Acquisti', description: '' }]) }));
jest.mock('@/hooks/useManagers', () => ({ useManagers: () => loaded([{ id: uid(4), firstName: 'Lucia', lastName: 'Verdi', email: 'l@v.it' }]) }));
jest.mock('@/hooks/useCounterparties', () => ({ useCounterparties: () => loaded([{ id: uid(10), name: 'Impianti Rossetti', type: 'SUPPLIER' }]) }));
jest.mock('@/hooks/useFinancialTypes', () => ({ useFinancialTypes: () => loaded([{ id: uid(21), name: 'Costi', category: 'COST' }]) }));
jest.mock('@/hooks/useUpsertFinancialType', () => ({ useUpsertFinancialType: () => ({ mutateAsync: jest.fn(), isPending: false }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

import ContractForm from '@/components/contracts/ContractForm';
import type { Contract } from '@/types';

/**
 * A contract saved without the optional WBS code and subject comes back from
 * the API with null in both: editing it must still save, not stop on
 * "Invalid input: expected string, received null" (live test, 9 December 2026).
 */
describe('ContractForm — editing a contract saved without WBS code or subject', () => {
  it('saves, sending both as not set', async () => {
    mockSave.mockResolvedValue({});
    const contract = {
      id: uid(50), version: 0, counterpartyId: uid(10), contractNumber: 'MAN-2026',
      wbsCode: null, projectName: null, startDate: '2026-02-01', endDate: '2027-01-31',
      status: 'ACTIVE', areaId: uid(1), managerId: uid(4), managerName: 'Lucia Verdi', createdAt: '2026-01-15T00:00:00Z',
      autoRenew: true, noticeDays: 90, renewalMonths: 12,
    } as unknown as Contract;

    render(<ContractForm onClose={jest.fn()} contract={contract} />, { wrapper: createWrapper() });
    await userEvent.click(screen.getByRole('button', { name: /salva|aggiorna/i }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/expected string/)).not.toBeInTheDocument();
    const payload = mockSave.mock.calls[0][0].payload;
    expect(payload.wbsCode).toBeUndefined();
    expect(payload.projectName).toBeUndefined();
    expect(payload.noticeDays).toBe(90);
  });
});
