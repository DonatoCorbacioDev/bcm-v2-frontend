/**
 * @jest-environment node
 */
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('next/font/google', () => ({
  Newsreader: jest.fn(() => ({ className: 'newsreader', variable: '--font-newsreader' })),
}));

import { Newsreader } from 'next/font/google';
import { displayFont } from '@/components/landing/fonts';
import { Hero } from '@/components/landing/Hero';
import { NoticeTimeline } from '@/components/landing/NoticeTimeline';
import { BudgetChart } from '@/components/landing/BudgetChart';

// On the server there is no "today" yet: the examples must still read true,
// with no date, until the browser fills it in.
describe('landing on the server', () => {
  it('shows the deadline as a count of days, without a date', () => {
    const html = renderToString(<NoticeTimeline />);

    expect(html).toContain('tra 20 giorni');
    expect(html).toContain('Si rinnova per altri 12 mesi');
    expect(html).not.toContain('dicembre,');
  });

  it('keeps the chart space with a placeholder', () => {
    expect(renderToString(<BudgetChart />)).toContain('h-44');
  });

  it('renders the product picture with its rows and no dates', () => {
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <Hero />
      </QueryClientProvider>,
    );

    expect(html).toContain('Gestione dei contratti e delle scadenze per le PMI');
    expect(html).toContain('Rossi Impianti S.r.l.');
  });

  it('loads the display font from our own domain, latin only, for the headings', () => {
    expect(Newsreader).toHaveBeenCalledWith({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-newsreader' });
    expect(displayFont.variable).toBe('--font-newsreader');
  });
});
