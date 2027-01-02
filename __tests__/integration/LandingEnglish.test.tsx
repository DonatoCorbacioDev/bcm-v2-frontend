import React from 'react';
import { render, screen, within } from '@testing-library/react';

jest.mock('next/dynamic', () => () => () => null);

import { LandingNav } from '@/components/landing/LandingNav';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { Hero } from '@/components/landing/Hero';
import { Features } from '@/components/landing/Features';
import { Pricing } from '@/components/landing/Pricing';
import { TrustSection } from '@/components/landing/TrustSection';
import { HowItsBuiltFacts, BuiltBy } from '@/components/landing/HowItsBuilt';
import { BUILT_COPY, PRICING_COPY } from '@/components/landing/copy';
import { createWrapper } from '../mocks/wrapper';

/** The public pages in English (/en, /en/how-its-built): same promises, other words, Italian untouched. */
describe('Landing in English', () => {
  it('switches language from the top bar, to the same page in the other language', () => {
    render(<LandingNav locale="en" otherLanguageHref="/come-e-fatto" />, { wrapper: createWrapper() });

    const toItalian = screen.getByRole('link', { name: 'Leggi in italiano' });
    expect(toItalian).toHaveAttribute('href', '/come-e-fatto');
    expect(toItalian).toHaveAttribute('hreflang', 'it');
    expect(screen.getByRole('link', { name: 'The project' })).toHaveAttribute('href', '/en#progetto');
    expect(screen.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/demo');
    expect(screen.getByRole('link', { name: "How it's built" })).toHaveAttribute('href', '/en/how-its-built');
  });

  it('keeps the Italian bar as it was, with a way to English', () => {
    render(<LandingNav />, { wrapper: createWrapper() });

    expect(screen.getByRole('link', { name: 'Read in English' })).toHaveAttribute('href', '/en');
    expect(screen.getByRole('link', { name: 'Il progetto' })).toHaveAttribute('href', '/#progetto');
  });

  it('says the app is in Italian under the product picture, and keeps the picture marked Italian', () => {
    const { container } = render(<Hero locale="en" />, { wrapper: createWrapper() });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Contract and deadline management for small businesses');
    expect(screen.getByText(/The app's interface is in Italian/)).toBeInTheDocument();
    expect(container.querySelector('[inert][lang="it"]')).not.toBeNull();
  });

  it('describes the features and the trust commitments in English, pointing to the Italian legal texts', () => {
    render(<><Features locale="en" /><TrustSection locale="en" /></>, { wrapper: createWrapper() });

    expect(screen.getByRole('heading', { name: 'What BCM does' })).toBeInTheDocument();
    expect(screen.getByText('Warns you when the bank account changes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('hreflang', 'it');
    expect(screen.getByText(/\(in Italian\)/)).toBeInTheDocument();
  });

  it('makes the same price promises in both languages', () => {
    render(<Pricing locale="en" />);
    const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('div')!.parentElement!;

    expect(within(card('Free')).getByText('Up to 15 contracts')).toBeInTheDocument();
    expect(within(card('Pro')).getByText('Coming soon')).toBeInTheDocument();
    expect(PRICING_COPY.en.free.features).toHaveLength(PRICING_COPY.it.free.features.length);
    expect(PRICING_COPY.en.pro.features).toHaveLength(PRICING_COPY.it.pro.features.length);
  });

  it('lists the same technical facts in both languages, the local AI among them', () => {
    render(<><HowItsBuiltFacts locale="en" /><BuiltBy locale="en" /></>);

    expect(screen.getByRole('heading', { name: 'Artificial intelligence' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "See how it's built" })).toHaveAttribute('href', '/en/how-its-built');
    expect(BUILT_COPY.en.facts).toHaveLength(BUILT_COPY.it.facts.length);
  });

  it('offers both languages in the footer, the current one not as a link', () => {
    render(<LandingFooter locale="en" otherLanguageHref="/" />, { wrapper: createWrapper() });

    expect(screen.getByRole('link', { name: 'Italiano' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'English' })).not.toBeInTheDocument();
    expect(screen.getByText('Legal (in Italian)')).toBeInTheDocument();
  });
});
