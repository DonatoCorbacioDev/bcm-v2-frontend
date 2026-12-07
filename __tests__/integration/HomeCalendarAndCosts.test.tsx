import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('@/lib/download', () => ({ downloadBlob: jest.fn() }));
jest.mock('@/hooks/useBudgets', () => ({ useBudgets: jest.fn() }));
jest.mock('@/hooks/useFinancialValues', () => ({ useFinancialValues: jest.fn() }));
let mockInvoicing: { invoicedYtd: number } | undefined;
jest.mock('@/hooks/useDashboardStats', () => ({ useInvoicingSummary: () => ({ data: mockInvoicing }) }));

import { downloadBlob } from '@/lib/download';
import { useBudgets } from '@/hooks/useBudgets';
import { useFinancialValues } from '@/hooks/useFinancialValues';
import { AddToCalendarMenu } from '@/components/calendar/AddToCalendarMenu';
import { HomeCostsCard } from '@/components/dashboard/HomeCostsCard';

describe('AddToCalendarMenu', () => {
  const event = { title: 'Disdetta NRT-119', date: '2026-12-01', details: 'Ultimo giorno per disdire' };
  let open: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    open = jest.spyOn(globalThis, 'open').mockImplementation(() => null);
  });

  afterEach(() => open.mockRestore());

  async function choose(item: string) {
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al calendario' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: item }));
  }

  it.each([
    ['Google Calendar', 'https://calendar.google.com/calendar/render?'],
    ['Outlook.com', 'https://outlook.live.com/calendar/0/deeplink/compose?'],
    ['Outlook (Microsoft 365)', 'https://outlook.office.com/calendar/0/deeplink/compose?'],
  ])('opens %s in a new tab, without telling it where the user came from', async (item, start) => {
    render(<AddToCalendarMenu event={event} uid="contract-1-notice" />);

    await choose(item);

    expect(open).toHaveBeenCalledWith(expect.stringContaining(start), '_blank', 'noopener,noreferrer');
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('downloads an .ics file named after the event, for Apple Calendar and the rest', async () => {
    render(<AddToCalendarMenu event={event} uid="contract-1-notice" label="Nel calendario" size="default" />);

    await userEvent.click(screen.getByRole('button', { name: 'Nel calendario' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Apple Calendar e altri (file .ics)' }));

    const [blob, name] = (downloadBlob as jest.Mock).mock.calls[0];
    expect(name).toBe('contract-1-notice.ics');
    expect((blob as Blob).type).toBe('text/calendar;charset=utf-8');
    expect(open).not.toHaveBeenCalled();
  });
});

describe('HomeCostsCard', () => {
  const cost = (month: number, financialAmount: number) => ({
    id: `fv-${month}`, contractId: 'c1', customerName: 'Rossi', areaName: 'IT',
    year: 2026, month, category: 'COST', financialAmount,
  });
  const budget = (targetAmount: number) => ({ id: 'b1', year: 2026, category: 'COST', areaName: 'IT', targetAmount });

  function withData(values: unknown[] | undefined, budgets: unknown[] | undefined, loading = false) {
    (useFinancialValues as jest.Mock).mockReturnValue({ data: values, isLoading: loading });
    (useBudgets as jest.Mock).mockReturnValue({ data: budgets, isLoading: false });
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-07-01T10:00:00') });
  });

  afterEach(() => jest.useRealTimers());

  it('shows nothing while loading, or before the first cost or budget', () => {
    withData([], [], true);
    const { container, rerender } = render(<HomeCostsCard />);
    expect(container).toBeEmptyDOMElement();

    withData(undefined, undefined);
    rerender(<HomeCostsCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says it is in line when the spending is below the budget pace', () => {
    withData([cost(1, 1000), cost(2, 1000)], [budget(12000)]);
    render(<HomeCostsCard />);

    expect(screen.getByRole('heading', { name: 'Costi del 2026' })).toBeInTheDocument();
    expect(screen.getByText(/su .*12\.000.* di budget/)).toBeInTheDocument();
    expect(screen.getByText('In linea con il budget')).toBeInTheDocument();
  });

  it('says by how much it ran ahead of the pace', () => {
    withData([cost(1, 4000), cost(2, 4000)], [budget(12000)]);
    render(<HomeCostsCard />);

    expect(screen.getByText(/^Sopra il ritmo di/)).toBeInTheDocument();
    expect(screen.queryByText('In linea con il budget')).not.toBeInTheDocument();
  });

  it('without a budget, shows what the contracts planned and invites to set one', () => {
    mockInvoicing = undefined;
    withData([cost(1, 1500)], []);
    render(<HomeCostsCard />);

    expect(screen.getByText(/Previsti dai contratti fino a oggi, IVA esclusa/)).toBeInTheDocument();
    expect(screen.queryByText(/Fatturato/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Imposta un budget' })).toHaveAttribute('href', '/budgets');
    expect(screen.queryByText(/di budget/)).not.toBeInTheDocument();
  });

  it('puts what the suppliers really invoiced next to what the contracts planned', () => {
    mockInvoicing = { invoicedYtd: 2000 };
    withData([cost(1, 1500)], []);
    render(<HomeCostsCard />);

    expect(screen.getByText(/Fatturato:/).textContent).toMatch(/Fatturato: 2\.000\s€ \(fatture abbinate\)/);
  });
});
