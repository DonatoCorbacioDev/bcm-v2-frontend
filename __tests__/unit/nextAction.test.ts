import { nextAction } from '@/components/contracts/NextActionCard';
import type { Contract } from '@/types';
import { uid } from "../mocks/ids";

const base: Contract = {
  id: uid(1), counterpartyId: uid(1), contractNumber: 'MAN-1', wbsCode: '', projectName: 'Manutenzione impianti',
  areaId: uid(1), managerId: uid(1), managerName: 'Marco Bellini', startDate: '2025-12-31', endDate: '2026-12-31',
  status: 'ACTIVE', createdAt: '2025-12-01',
};

describe('nextAction: what to do about a contract now', () => {
  it('asks to give notice by the deadline of a tacit renewal, saying what happens otherwise', () => {
    const action = nextAction({ ...base, autoRenew: true, noticeDays: 90, renewalMonths: 12,
      noticeDeadline: '2026-10-02', daysUntilNoticeDeadline: 20, daysUntilExpiry: 110 });

    expect(action.title).toBe('Disdici entro il 2 ottobre 2026 (tra 20 giorni) se non vuoi rinnovarlo');
    expect(action.detail).toBe('Dopo questa data si rinnova per altri 12 mesi.');
    expect(action.tone).toBe('warning');
  });

  it('says the deadline has passed and the contract will renew', () => {
    const action = nextAction({ ...base, autoRenew: true, noticeDays: 90, renewalMonths: 12,
      noticeDeadline: '2026-10-02', daysUntilNoticeDeadline: -5, daysUntilExpiry: 85 });

    expect(action.title).toBe('Termine di disdetta passato: il 31 dicembre 2026 si rinnova per altri 12 mesi');
  });

  it('reassures when the notice deadline is still far', () => {
    const action = nextAction({ ...base, autoRenew: true, noticeDays: 30, renewalMonths: 12,
      noticeDeadline: '2026-12-01', daysUntilNoticeDeadline: 200 });

    expect(action.title).toBe('Nessuna azione nei prossimi 30 giorni');
    expect(action.detail).toBe('Ultimo giorno per disdire: 1 dicembre 2026.');
    expect(action.tone).toBe('ok');
  });

  it('asks to complete a tacit renewal without notice or length', () => {
    expect(nextAction({ ...base, autoRenew: true }).title).toBe('Verifica il rinnovo');
  });

  it('warns about an ordinary contract ending within 30 days', () => {
    expect(nextAction({ ...base, daysUntilExpiry: 1 }).title).toBe('Scade il 31 dicembre 2026 (domani)');
    expect(nextAction({ ...base, daysUntilExpiry: 0 }).title).toBe('Scade il 31 dicembre 2026 (oggi)');
  });

  it('reassures about an ordinary contract ending later', () => {
    const action = nextAction({ ...base, daysUntilExpiry: 120 });

    expect(action.title).toBe('Nessuna scadenza nei prossimi 30 giorni');
    expect(action.detail).toBe('Scade il 31 dicembre 2026.');
  });

  it('describes contracts that are not active', () => {
    expect(nextAction({ ...base, status: 'EXPIRED' }).title).toBe('Scaduto il 31 dicembre 2026');
    expect(nextAction({ ...base, status: 'DRAFT' }).title).toBe('Bozza: non ancora attiva');
    expect(nextAction({ ...base, status: 'CANCELLED' }).title).toBe('Contratto annullato');
  });

  describe("with the contract's invoices, in the home page's order", () => {
    const inv = (over: object) => ({ id: uid(1), invoiceNumber: 'FA-1', matchStatus: 'CONFIRMED', sepaBatchId: null, ibanChanged: false, ...over }) as never;

    it('puts a changed IBAN before any deadline', () => {
      const action = nextAction(
        { ...base, daysUntilExpiry: 3, counterparty: { verifiedIban: 'IT...8400' } } as never,
        [inv({ ibanChanged: true, invoiceNumber: 'FA-2026-4T' })],
      );

      expect(action.title).toBe('IBAN cambiato: verifica prima di pagare');
      expect(action.detail).toBe('La fattura FA-2026-4T chiede il pagamento su un conto diverso da quello verificato.');
      expect(action.tone).toBe('danger');
    });

    it('with no verified IBAN, says the invoices disagree rather than that the IBAN changed', () => {
      const action = nextAction({ ...base, daysUntilExpiry: 3 }, [inv({ ibanChanged: true, invoiceNumber: 'FA-2026-4T' })]);

      expect(action.title).toBe('IBAN diversi nelle fatture: verifica prima di pagare');
      expect(action.detail).toBe('La fattura FA-2026-4T chiede un conto diverso da altre fatture di questo fornitore, e nessuno è ancora verificato.');
      expect(action.tone).toBe('danger');
      expect(action.ibanInvoice).toMatchObject({ invoiceNumber: 'FA-2026-4T' });
    });

    it('names both accounts when it knows them, so the user sees what changed', () => {
      const action = nextAction(
        { ...base, counterparty: { verifiedIban: 'IT...8400' } } as never,
        [inv({ ibanChanged: true, invoiceNumber: 'FA-2026-4T', supplierIban: 'IT...5519' })],
      );

      expect(action.detail).toBe('La fattura FA-2026-4T chiede il pagamento su IT...5519 invece che sul conto verificato IT...8400.');
      expect(action.ibanInvoice).toMatchObject({ invoiceNumber: 'FA-2026-4T' });
    });

    it('ignores a changed IBAN once the invoice is paid', () => {
      expect(nextAction({ ...base, daysUntilExpiry: 120 }, [inv({ ibanChanged: true, sepaBatchId: uid(7) })]).tone).toBe('ok');
    });

    it('keeps a near deadline before invoices to match', () => {
      expect(nextAction({ ...base, daysUntilExpiry: 3 }, [inv({ matchStatus: 'SUGGESTED' })]).title)
        .toBe('Scade il 31 dicembre 2026 (tra 3 giorni)');
    });

    it('names an invoice to match instead of saying there is nothing to do', () => {
      expect(nextAction({ ...base, daysUntilExpiry: 120 }, [inv({ matchStatus: 'SUGGESTED', invoiceNumber: 'NCS-11' })]).title)
        .toBe('Fattura NCS-11 da abbinare');
      expect(nextAction({ ...base, daysUntilExpiry: 120 }, [
        inv({ matchStatus: 'UNMATCHED' }), inv({ id: uid(2), matchStatus: 'COUNTERPARTY_MISMATCH' }),
      ]).title).toBe('2 fatture da abbinare');
    });
  });
});

describe('nextAction: edge cases', () => {
  const invoice = (over: Record<string, unknown>) => ({
    id: uid(9), invoiceNumber: null, matchStatus: 'SUGGESTED', ibanChanged: false, sepaBatchId: null, ...over,
  }) as never;

  it('names an invoice without a number as "Una fattura" for a changed IBAN', () => {
    const action = nextAction({ ...base, counterparty: { verifiedIban: 'IT...8400' } } as never, [invoice({ ibanChanged: true })]);
    expect(action.detail).toBe('Una fattura chiede il pagamento su un conto diverso da quello verificato.');
    expect(nextAction(base, [invoice({ ibanChanged: true })]).detail)
      .toBe('Una fattura chiede un conto diverso da altre fatture di questo fornitore, e nessuno è ancora verificato.');
  });

  it('names an invoice without a number as "Una fattura" when it waits to be matched', () => {
    expect(nextAction({ ...base, daysUntilExpiry: 120 }, [invoice({})]).title).toBe('Una fattura da abbinare');
  });

  it('says it renews automatically when the renewal length is missing', () => {
    const action = nextAction({ ...base, autoRenew: true, noticeDays: 30,
      noticeDeadline: '2026-12-01', daysUntilNoticeDeadline: 10 });
    expect(action.detail).toBe('Dopo questa data si rinnova automaticamente.');
  });

  it('uses the singular for a one-month renewal', () => {
    const action = nextAction({ ...base, autoRenew: true, noticeDays: 30, renewalMonths: 1,
      noticeDeadline: '2026-12-01', daysUntilNoticeDeadline: 10 });
    expect(action.detail).toBe('Dopo questa data si rinnova per un altro mese.');
  });
});
