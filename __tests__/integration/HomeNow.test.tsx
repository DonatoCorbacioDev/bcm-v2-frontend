import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { HomeAttentionItem } from '@/types';
import { createWrapper } from '../mocks/wrapper';
import { uid } from '../mocks/ids';

jest.mock('@/services/invoiceBatch.service', () => ({ invoiceBatchService: { upload: jest.fn() } }));

import { HomeInvoices, HomeNow, summarySentence } from '@/components/dashboard/HomeNow';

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

describe('HomeNow: the rows with missing data', () => {
  it('reads well without a supplier name, a due date or a long renewal', () => {
    render(<HomeNow items={[
      item({ type: 'IBAN_CHANGED', contractId: uid(3), counterpartyName: null, invoiceId: uid(9) }),
      item({ type: 'NOTICE_DEADLINE', contractId: uid(4), dueDate: null, daysLeft: 1, renewalMonths: 1 }),
    ]} />, { wrapper: createWrapper() });

    expect(screen.getByText('IBAN cambiato: un fornitore')).toBeInTheDocument();
    expect(screen.getByText(/^Disdici entro\s+\(domani\)/)).toBeInTheDocument();
    expect(screen.getByText(/si rinnova per un altro mese/)).toBeInTheDocument();
  });

  it('puts invoices that disagree on the IBAN among the things to do now, and counts them as IBAN to check', () => {
    const conflict = item({ type: 'IBAN_CONFLICT', contractId: uid(3), counterpartyName: 'Ferri', invoiceId: uid(9), invoiceNumber: 'FA-9' });
    render(<HomeNow items={[conflict]} />, { wrapper: createWrapper() });

    expect(screen.getByText('IBAN diversi nelle fatture: Ferri')).toBeInTheDocument();
    expect(screen.getByText(/La fattura FA-9 chiede un conto diverso da altre dello stesso fornitore/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Verifica' })).toHaveAttribute('href', `/contracts/${uid(3)}?tab=invoices`);
    expect(summarySentence([conflict], 30)).toBe('Hai 1 IBAN da verificare.');
  });

  it('reads well for invoices that disagree without a supplier name or an invoice number', () => {
    render(<HomeNow items={[item({ type: 'IBAN_CONFLICT', contractId: uid(3), counterpartyName: null, invoiceId: uid(9), invoiceNumber: null })]} />,
      { wrapper: createWrapper() });

    expect(screen.getByText('IBAN diversi nelle fatture: un fornitore')).toBeInTheDocument();
    expect(screen.getByText(/^Una fattura chiede un conto diverso da altre dello stesso fornitore/)).toBeInTheDocument();
  });

  it('names an invoice without a number and without an amount plainly', () => {
    render(<HomeInvoices items={[item({ type: 'INVOICE_TO_MATCH', invoiceId: uid(8), invoiceNumber: null, invoiceAmount: null })]} />,
      { wrapper: createWrapper() });

    expect(screen.getByText('Fattura')).toBeInTheDocument();
  });

  it('counts several contracts ending this week in the plural', () => {
    expect(summarySentence([item({ daysLeft: 2 }), item({ contractId: uid(5), daysLeft: 3 })], 30))
      .toBe('Hai 2 contratti che scadono questa settimana.');
  });
});
