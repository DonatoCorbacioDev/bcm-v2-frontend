import { cancellationLetter } from '@/lib/cancellationLetter';
import type { Contract } from '@/types';

const contract = {
  id: 'c1', counterpartyId: 's1', counterparty: { name: 'Gestio Software S.r.l.' },
  contractNumber: 'NRT-123', projectName: 'Licenza software gestionale', endDate: '2026-12-31',
  autoRenew: true, noticeDays: 30, renewalMonths: 12,
} as unknown as Contract;

describe('cancellationLetter', () => {
  it('fills sender, supplier, contract, end date and notice', () => {
    const { subject, body } = cancellationLetter(contract, 'Nortiva Solutions S.r.l.');

    expect(subject).toBe('Disdetta del contratto NRT-123 - Licenza software gestionale');
    expect(body).toContain('Spett.le Gestio Software S.r.l.,');
    expect(body).toContain('Nortiva Solutions S.r.l. comunica la disdetta del contratto n. NRT-123 "Licenza software gestionale", in scadenza il 31 dicembre 2026');
    expect(body).toContain('preavviso di 30 giorni previsto dal contratto');
    expect(body).toContain('confermare per iscritto la ricezione');
  });

  it('leaves visible blanks for what BCM does not know, never an invented value', () => {
    const { body } = cancellationLetter({ ...contract, noticeDays: null, counterparty: undefined } as unknown as Contract, null);

    expect(body).toContain('Spett.le [fornitore],');
    expect(body).toContain('[ragione sociale della tua azienda] comunica');
    expect(body).toContain('nel rispetto del preavviso previsto dal contratto.');
    expect(body).toContain('[nome, cognome e ruolo di chi firma]');
  });
});

describe('cancellationLetter signed by the user', () => {
  it("signs with the user's name and leaves only the role to fill in", () => {
    const { body } = cancellationLetter(contract, 'Nortiva', ' Giulia Bianchi ');

    expect(body).toContain('Nortiva\nGiulia Bianchi, [ruolo]');
    expect(body).not.toContain('[nome, cognome e ruolo di chi firma]');
  });

  it('keeps the blank when BCM does not know the name', () => {
    expect(cancellationLetter(contract, 'Nortiva', '').body).toContain('[nome, cognome e ruolo di chi firma]');
  });
});

describe('cancellationLetter without a project name', () => {
  it('names the contract by its number only', () => {
    const { subject, body } = cancellationLetter({ ...contract, projectName: undefined } as unknown as Contract, 'Nortiva');

    expect(subject).toBe('Disdetta del contratto NRT-123');
    expect(body).toContain('contratto n. NRT-123, in scadenza');
  });
});

// Found by mutation testing (StrykerJS): the letter's exact layout and the spaces around a name.
describe('cancellationLetter: the whole letter', () => {
  it('reads paragraph by paragraph, with names trimmed of stray spaces', () => {
    const { body } = cancellationLetter(contract, '  Nortiva Solutions S.r.l. ', ' Marco Bellini  ');

    expect(body).toBe([
      'Spett.le Gestio Software S.r.l.,',
      '',
      'con la presente Nortiva Solutions S.r.l. comunica la disdetta del contratto n. NRT-123 "Licenza software gestionale", in scadenza il 31 dicembre 2026, così che alla scadenza non si rinnovi tacitamente.',
      '',
      'La disdetta è inviata nel rispetto del preavviso di 30 giorni previsto dal contratto.',
      '',
      'Vi chiediamo di confermare per iscritto la ricezione della presente.',
      '',
      'Distinti saluti,',
      'Nortiva Solutions S.r.l.',
      'Marco Bellini, [ruolo]',
    ].join('\n'));
  });
});

describe('cancellationLetter: a name made only of spaces', () => {
  it('counts as unknown, so the blank to fill in stays', () => {
    const { body } = cancellationLetter(contract, 'Nortiva Solutions S.r.l.', '   ');
    expect(body.split('\n').at(-1)).toBe('[nome, cognome e ruolo di chi firma]');
  });
});
