import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { Pricing } from '@/components/landing/Pricing';

/**
 * The price list is a promise to customers: it must match what the backend
 * enforces (15 / 200 contracts, Pro checkout switched off: Pro is not
 * offered yet) and promise
 * nothing hidden, undecided or absolute.
 */
describe('Pricing', () => {
  const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('div')!.parentElement!;

  it('offers Free now and shows Pro as coming, with no price or offer', () => {
    render(<Pricing />);

    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Free', 'Pro']);
    expect(within(card('Free')).getByText('Gratuito')).toBeInTheDocument();
    expect(within(card('Free')).getByText('Fino a 15 contratti')).toBeInTheDocument();
    expect(within(card('Pro')).getByText('In arrivo')).toBeInTheDocument();
    expect(within(card('Pro')).queryByText(/€/)).not.toBeInTheDocument();
    expect(within(card('Pro')).getByText('Fino a 200 contratti')).toBeInTheDocument();
  });

  it('links only to the free sign-up: Pro cannot be asked for or bought', () => {
    render(<Pricing />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Inizia gratis' })).toHaveAttribute('href', '/register-org');
    expect(within(card('Pro')).queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([/per sempre/i, /enterprise/i, /\bAI\b|intelligenza artificiale/i, /frode|antifrode/i, /GDPR/i, /illimitat/i])(
    'promises nothing hidden, undecided or absolute (%s)',
    (forbidden) => {
      const { container } = render(<Pricing />);

      expect(container.textContent).not.toMatch(forbidden);
    }
  );
});
