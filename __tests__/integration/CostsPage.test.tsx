import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn(), push: jest.fn() }) }));
jest.mock('@/components/costs/CumulativeChart', () => ({ CumulativeChart: () => null }));
let mockValues: unknown[] = [];
let mockBudgets: unknown[] = [];
jest.mock('@/hooks/useFinancialValues', () => ({ useFinancialValues: () => ({ data: mockValues, isLoading: false }) }));
jest.mock('@/hooks/useBudgets', () => ({ useBudgets: () => ({ data: mockBudgets, isLoading: false }) }));
let mockInvoicing: { invoicedYtd: number } | undefined;
jest.mock('@/hooks/useDashboardStats', () => ({ useInvoicingSummary: () => ({ data: mockInvoicing }) }));

import CostsPage from '@/app/(dashboard)/costs/page';
import { useAuthStore } from '@/store/authStore';

const year = new Date().getFullYear();

beforeEach(() => {
  mockValues = [];
  mockBudgets = [];
  mockInvoicing = undefined;
  useAuthStore.setState({ user: { role: 'ADMIN' } as never });
});

describe('Costi e budget: planned and invoiced', () => {
  it('calls the figure what the contracts planned, and puts the invoiced amount beside it for this year', () => {
    mockValues = [{ id: 'v1', month: 1, year, financialAmount: 500, category: 'COST', contractId: 'c1', areaName: 'IT' }];
    mockInvoicing = { invoicedYtd: 2000 };
    render(<CostsPage />, { wrapper: createWrapper() });

    expect(screen.getByText('Previsti dai contratti fino a oggi')).toBeInTheDocument();
    expect(screen.getByText(/Fatturato:/).textContent).toMatch(/Fatturato: 2\.000\s€ \(fatture abbinate\)/);
  });
});

describe('Costi e budget: the revenue side', () => {
  it('always offers Ricavi, and explains where revenues come from when there are none yet', async () => {
    mockValues = [{ id: 'v1', month: 1, year, financialAmount: 500, category: 'COST', contractId: 'c1', areaName: 'IT' }];
    render(<CostsPage />, { wrapper: createWrapper() });

    await userEvent.click(screen.getByRole('button', { name: 'Ricavi' }));

    expect(screen.getByText(/i ricavi arrivano dai contratti con i clienti/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Imposta un obiettivo' })).toHaveAttribute('href', '/budgets');
  });

  it('calls a revenue budget an objective, a cost budget a budget', async () => {
    mockValues = [
      { id: 'v1', month: 1, year, financialAmount: 500, category: 'REVENUE', contractId: 'c1', areaName: 'Vendite' },
      { id: 'v2', month: 1, year, financialAmount: 300, category: 'COST', contractId: 'c2', areaName: 'IT' },
    ];
    mockBudgets = [{ id: 'b1', businessAreaId: 'a', areaName: 'Vendite', category: 'REVENUE', year, targetAmount: 10000, actualAmount: 0, percentUsed: 0 }];
    render(<CostsPage />, { wrapper: createWrapper() });

    expect(screen.getByText(`Budget del ${year}`)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ricavi' }));
    expect(screen.getByText(`Obiettivo del ${year}`)).toBeInTheDocument();
  });
});
