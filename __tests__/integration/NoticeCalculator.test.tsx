import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { NoticeCalculator } from '@/components/notice-calculator/NoticeCalculator';

/**
 * The public calculator, end to end in the component: what the visitor types,
 * what it answers. The arithmetic itself is covered in noticeDeadline.test.ts.
 */
describe('NoticeCalculator', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-25T10:00:00'));
  });
  afterEach(() => jest.useRealTimers());

  const fill = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('asks for the terms before answering', () => {
    render(<NoticeCalculator />);

    expect(screen.getByText(/qui compare l'ultimo giorno per disdire/)).toBeInTheDocument();
  });

  it('gives the last day and the days left, and says it must arrive, not leave', () => {
    render(<NoticeCalculator />);
    fill('Scadenza del contratto', '2027-03-15');
    fill('Preavviso scritto nel contratto', '90');

    expect(screen.getByText(/15 dicembre 2026/)).toBeInTheDocument();
    expect(screen.getByText('tra 20 giorni')).toBeInTheDocument();
    expect(screen.getByText('arrivare')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prova la demo' })).toHaveAttribute('href', '/demo');
  });

  it('says today and tomorrow in words', () => {
    render(<NoticeCalculator />);
    fill('Preavviso scritto nel contratto', '30');
    fill('Scadenza del contratto', '2026-12-25');
    expect(screen.getByText('oggi')).toBeInTheDocument();

    fill('Scadenza del contratto', '2026-12-26');
    expect(screen.getByText('domani')).toBeInTheDocument();
  });

  it('counts the notice in months when the unit is changed', () => {
    render(<NoticeCalculator />);
    fill('Scadenza del contratto', '2027-06-30');
    fill('Preavviso scritto nel contratto', '3');

    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Unità del preavviso' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('option', { name: 'mesi' }));

    expect(screen.getByText(/30 marzo 2027/)).toBeInTheDocument();
  });

  it('warns when the last day is a Saturday or a Sunday', () => {
    render(<NoticeCalculator />);
    fill('Scadenza del contratto', '2027-01-05');
    fill('Preavviso scritto nel contratto', '30');

    expect(screen.getByText(/Cade di sabato o domenica/)).toBeInTheDocument();
  });

  it('a passed deadline asks for the renewal, then gives the next one', () => {
    render(<NoticeCalculator />);
    fill('Scadenza del contratto', '2026-12-01');
    fill('Preavviso scritto nel contratto', '60');

    expect(screen.getByText('Termine passato')).toBeInTheDocument();

    fill(/per quanti mesi/, '12');

    expect(screen.getByText(/si è rinnovato/)).toBeInTheDocument();
    expect(screen.getByText(/2 ottobre 2027/)).toBeInTheDocument();
  });

  it('explains what is wrong instead of answering', () => {
    render(<NoticeCalculator />);
    fill('Scadenza del contratto', '2027-03-15');
    fill('Preavviso scritto nel contratto', '0');

    expect(screen.getByText(/Inserisci il preavviso/)).toBeInTheDocument();
  });

  it('keeps what is typed in the browser: the form never posts', () => {
    render(<NoticeCalculator />);
    const form = screen.getByRole('form', { name: 'Calcolo della disdetta' });
    const submit = new Event('submit', { bubbles: true, cancelable: true });

    form.dispatchEvent(submit);

    expect(submit.defaultPrevented).toBe(true);
  });

  it('speaks English on the English pages: labels, date, days left, errors, and says the demo is in Italian', () => {
    render(<NoticeCalculator locale="en" />);
    expect(screen.getByText(/the last day to cancel appears here/)).toBeInTheDocument();

    fill('Contract end date', '2027-03-15');
    fill('Notice period written in the contract', '90');

    expect(screen.getByText(/Tuesday,? 15 December 2026/)).toBeInTheDocument();
    expect(screen.getByText('in 20 days')).toBeInTheDocument();
    expect(screen.getByText('reach')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/demo');
    expect(screen.getByText('The demo app is in Italian.')).toBeInTheDocument();
    expect(screen.queryByText(/dicembre|giorni/)).not.toBeInTheDocument();

    fill('Notice period written in the contract', '0');
    expect(screen.getByText('Enter the notice period: a whole number of days or months.')).toBeInTheDocument();
  });

  it('in English too, a passed deadline asks for the renewal, then gives the next one', () => {
    render(<NoticeCalculator locale="en" />);
    fill('Contract end date', '2026-12-01');
    fill('Notice period written in the contract', '60');

    expect(screen.getByText('Deadline passed')).toBeInTheDocument();
    expect(screen.getByText(/The last day to cancel was .*2 October 2026, 54 days ago\./)).toBeInTheDocument();

    fill(/for how many months/, '12');

    expect(screen.getByText(/has passed: the contract has renewed until .*1 December 2027\./)).toBeInTheDocument();
    expect(screen.getByText(/2 October 2027/)).toBeInTheDocument();
  });
});
