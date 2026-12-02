import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { HomeAttentionItem } from '@/types';
import { createWrapper } from '../mocks/wrapper';
import { uid } from '../mocks/ids';

jest.mock('@/services/invoiceBatch.service', () => ({ invoiceBatchService: { upload: jest.fn() } }));

import { HomeInvoices, HomeNow } from '@/components/dashboard/HomeNow';

const item = (over: Partial<HomeAttentionItem>): HomeAttentionItem => ({
  type: 'EXPIRY', contractId: uid(1), contractNumber: 'NRT-1', counterpartyName: 'Rossi Impianti S.r.l.',
  projectName: 'Manutenzione', dueDate: '2026-12-07', daysLeft: 5, managerName: 'Marco Bellini',
  renewalMonths: null, invoiceId: null, invoiceNumber: null, invoiceAmount: null, ...over,
});

describe('HomeNow', () => {
  it('names a contract ending soon, with or without its date', () => {
    render(<HomeNow items={[item({}), item({ contractId: uid(2), dueDate: null })]} />, { wrapper: createWrapper() });

    expect(screen.getByText(/^Scade il 7 dicembre/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Scade /)).toHaveLength(2);
  });
});

describe('HomeInvoices', () => {
  it('opens the batch upload from the Home', () => {
    render(<HomeInvoices items={[]} />, { wrapper: createWrapper() });

    fireEvent.click(screen.getByRole('button', { name: 'Carica fatture' }));

    expect(screen.getByRole('dialog', { name: 'Carica fatture' })).toBeInTheDocument();
  });
});
