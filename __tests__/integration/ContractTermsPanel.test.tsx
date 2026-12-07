import React from 'react';
import { render, screen } from '@testing-library/react';
import ContractTermsPanel from '@/components/contracts/ContractTermsPanel';
import type { ContractTerm } from '@/types';
import { uid } from "../mocks/ids";

const term = (field: ContractTerm['field'], value: string, asWritten: string): ContractTerm => ({
  field, value, asWritten, sentence: `frase per ${field}`,
});

const renderTerms = (terms: ContractTerm[]) =>
  render(<ContractTermsPanel result={{ documentId: uid(1), terms } as never} isAdmin={false} onApply={jest.fn()} />);

describe('ContractTermsPanel — how each value is written', () => {
  it('says "No" when the text excludes the tacit renewal', () => {
    renderTerms([term('AUTO_RENEW', 'false', 'non si rinnova')]);
    expect(screen.getByText('No')).toBeInTheDocument();
  });

  it('shows a notice already in days as written, without the conversion', () => {
    renderTerms([term('NOTICE_DAYS', '60', '60 giorni')]);
    expect(screen.getByText('60 giorni')).toBeInTheDocument();
    expect(screen.queryByText(/circa/)).not.toBeInTheDocument();
  });

  it('adds the days BCM would use when the notice is written in months', () => {
    renderTerms([term('NOTICE_DAYS', '90', '3 mesi')]);
    expect(screen.getByText('3 mesi (circa 90 giorni)')).toBeInTheDocument();
  });

  it('uses the singular for a one-month renewal', () => {
    renderTerms([term('RENEWAL_MONTHS', '1', 'un mese')]);
    expect(screen.getByText('1 mese')).toBeInTheDocument();
  });

  it('tells a non-admin that only an admin can apply the values', () => {
    renderTerms([term('RENEWAL_MONTHS', '12', '12 mesi')]);
    expect(screen.getByText('12 mesi')).toBeInTheDocument();
    expect(screen.getByText('Solo un amministratore può riportare questi valori nel contratto.')).toBeInTheDocument();
  });
});

describe('ContractTermsPanel — read by the AI', () => {
  it('without clauses to show, still tells a non-admin that only an admin can apply the values', () => {
    render(<ContractTermsPanel
      result={{ documentId: uid(1), terms: [term('NOTICE_DAYS', '60', '60 giorni')], aiStatus: 'DONE' } as never}
      isAdmin={false}
      onApply={jest.fn()}
    />);

    expect(screen.getByText('Solo un amministratore può riportare questi valori nel contratto.')).toBeInTheDocument();
  });
});

describe('ContractTermsPanel — what the contract holds today', () => {
  const saved = { autoRenew: true, noticeDays: 30, renewalMonths: 12, startDate: '2026-01-21', endDate: '2027-01-20' };
  const renderAgainst = (terms: ContractTerm[], aiStatus?: string, contract: object = saved) =>
    render(
      <ContractTermsPanel
        result={{ documentId: uid(1), terms, clauses: [], aiStatus } as never}
        isAdmin
        onApply={jest.fn()}
        contract={contract}
      />,
    );

  it('says what the contract holds where the AI proposes something else', () => {
    renderAgainst([term('NOTICE_DAYS', '90', '3 mesi'), term('RENEWAL_MONTHS', '12', '12 mesi')], 'DONE');

    expect(screen.getByText('Nella scheda: 30 giorni')).toBeInTheDocument();
    // The renewal is the same: nothing to say about it.
    expect(screen.getAllByText(/Nella scheda/)).toHaveLength(1);
  });

  it('writes each kind of saved value as the proposals are written', () => {
    renderAgainst(
      [term('AUTO_RENEW', 'false', 'non si rinnova'), term('RENEWAL_MONTHS', '24', '24 mesi'), term('END_DATE', '2027-06-30', '30/06/2027')],
      undefined,
      { ...saved, renewalMonths: 1 },
    );

    expect(screen.getByText('Nella scheda: Sì')).toBeInTheDocument();
    expect(screen.getByText('Nella scheda: 1 mese')).toBeInTheDocument();
    expect(screen.getByText('Nella scheda: 20 gennaio 2027')).toBeInTheDocument();
  });

  it('says "non indicato" when the contract has no value yet, and "No" for a contract that does not renew', () => {
    renderAgainst(
      [term('NOTICE_DAYS', '60', '60 giorni'), term('RENEWAL_MONTHS', '6', '6 mesi'), term('AUTO_RENEW', 'true', 'si rinnova')],
      'DONE',
      { autoRenew: false, noticeDays: null, renewalMonths: 12 },
    );

    expect(screen.getByText('Nella scheda: non indicato')).toBeInTheDocument();
    expect(screen.getByText('Nella scheda: 12 mesi')).toBeInTheDocument();
    expect(screen.getByText('Nella scheda: No')).toBeInTheDocument();
  });

  it('shows no comparison where the contract is not given', () => {
    renderTerms([term('NOTICE_DAYS', '90', '3 mesi')]);
    expect(screen.queryByText(/Nella scheda/)).not.toBeInTheDocument();
  });
});
