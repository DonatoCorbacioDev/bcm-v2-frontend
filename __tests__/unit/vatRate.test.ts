import { vatRateFromInvoices, withVat } from '@/lib/vatRate';
import { nextAction } from '@/components/contracts/NextActionCard';
import type { Contract, ElectronicInvoice } from '@/types';
import { uid } from '../mocks/ids';

const inv = (taxable: number | null, vat: number | null, date = '2026-10-01', documentType = 'TD01') =>
  ({ id: uid(1), taxableAmount: taxable, vatAmount: vat, invoiceDate: date, documentType }) as unknown as ElectronicInvoice;

describe('vatRateFromInvoices: the rate the supplier really charges, never typed', () => {
  it('reads 22% and 10% from the latest invoice', () => {
    expect(vatRateFromInvoices([inv(1000, 220)])).toBe(22);
    expect(vatRateFromInvoices([inv(1000, 220, '2026-01-01'), inv(1000, 100, '2026-10-01')])).toBe(10);
  });

  it('tolerates the rounding of a real invoice', () => {
    expect(vatRateFromInvoices([inv(333.33, 73.33)])).toBe(22);
  });

  it('does not guess without invoices, with no VAT, with mixed rates or from a credit note', () => {
    expect(vatRateFromInvoices(undefined)).toBeNull();
    expect(vatRateFromInvoices([])).toBeNull();
    expect(vatRateFromInvoices([inv(1000, 0)])).toBeNull();
    expect(vatRateFromInvoices([inv(1000, 160)])).toBeNull();
    expect(vatRateFromInvoices([inv(1000, 220, '2026-10-01', 'TD04')])).toBeNull();
  });

  it('adds VAT to the cent', () => {
    expect(withVat(6000, 22)).toBe(7320);
    expect(withVat(99.99, 10)).toBe(109.99);
  });
});

describe('nextAction: the cost of letting a contract renew', () => {
  const contract: Contract = {
    id: uid(1), counterpartyId: uid(1), contractNumber: 'MAN-1', wbsCode: '', projectName: 'Manutenzione',
    areaId: uid(1), managerId: uid(1), managerName: 'Marco Bellini', startDate: '2025-12-31', endDate: '2026-12-31', status: 'ACTIVE',
    createdAt: '2025-12-01', autoRenew: true, noticeDays: 90, renewalMonths: 12, annualValue: 6000,
    noticeDeadline: '2026-10-02', daysUntilNoticeDeadline: 20, daysUntilExpiry: 110,
  };

  it('says + IVA without invoices to read the rate from', () => {
    expect(nextAction(contract).detail).toMatch(/: 6\.000,00\s€ \+ IVA\.$/);
  });

  it('adds what leaves the bank account when the invoices tell the rate', () => {
    expect(nextAction(contract, [inv(500, 110)]).detail).toMatch(/: 6\.000,00\s€ \+ IVA \(7\.320,00\s€ con IVA al 22%\)\.$/);
  });
});

describe('vatRateFromInvoices: incomplete invoices', () => {
  it('skips an invoice without amounts and orders undated ones last', () => {
    expect(vatRateFromInvoices([inv(null, 220), inv(1000, null)])).toBeNull();
    const undated = { ...inv(1000, 100), invoiceDate: undefined } as unknown as ElectronicInvoice;
    expect(vatRateFromInvoices([undated, inv(1000, 220, '2026-01-01')])).toBe(22);
    expect(vatRateFromInvoices([inv(1000, 220, '2026-01-01'), undated])).toBe(22);
  });
});
