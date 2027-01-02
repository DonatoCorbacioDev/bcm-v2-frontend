import React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// next/dynamic is replaced by a stand-in that keeps what Features hands it:
// the import of the chart and the placeholder shown while it loads.
const mockDynamic: { loader?: () => Promise<unknown>; loading?: () => React.ReactNode } = {};
jest.mock('next/dynamic', () => (loader: () => Promise<unknown>, options: { loading: () => React.ReactNode }) => {
  mockDynamic.loader = loader;
  mockDynamic.loading = options.loading;
  return () => null;
});

// Recharts draws nothing in jsdom: the chart is replaced by a stand-in that
// keeps the props the landing passes to it.
const mockChart: { props?: { data: { label: string; cost: number }[]; budget: number; ariaLabel: string; locale: string } } = {};
jest.mock('@/components/charts/CostsVsBudgetChart', () => ({
  CostsVsBudgetChart: (props: typeof mockChart.props) => {
    mockChart.props = props;
    return null;
  },
}));

import { LandingNav } from '@/components/landing/LandingNav';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { Hero } from '@/components/landing/Hero';
import { Features } from '@/components/landing/Features';
import { BudgetChart } from '@/components/landing/BudgetChart';
import { NoticeTimeline } from '@/components/landing/NoticeTimeline';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { CalculatorSection } from '@/components/landing/CalculatorSection';
import { TrustSection } from '@/components/landing/TrustSection';
import { IbanAlertPreview } from '@/components/landing/IbanAlertPreview';
import { HowItsBuiltFacts, BuiltBy } from '@/components/landing/HowItsBuilt';
import { useAuthStore } from '@/store/authStore';
import { createWrapper } from '../mocks/wrapper';

/** The homepage in Italian, its default language, and the parts that change for a signed-in visitor. */
describe('Landing in Italian', () => {
  afterEach(() => {
    act(() => useAuthStore.setState({ isAuthenticated: false }));
    document.documentElement.classList.remove('dark');
    localStorage.clear();
  });

  describe('top bar', () => {
    it('opens and closes the phone menu, which closes again after a link is chosen', async () => {
      render(<LandingNav />, { wrapper: createWrapper() });

      await userEvent.click(screen.getByRole('button', { name: 'Apri menu' }));
      const menu = screen.getByRole('navigation', { name: 'Navigazione mobile' });
      expect(screen.getByRole('button', { name: 'Chiudi menu' })).toHaveAttribute('aria-expanded', 'true');
      expect(within(menu).getByRole('link', { name: 'Accedi' })).toHaveAttribute('href', '/login');

      // A link to a section of this page: jsdom follows a hash, not a page change.
      await userEvent.click(within(menu).getByRole('link', { name: 'Funzionalità' }));
      expect(screen.queryByRole('navigation', { name: 'Navigazione mobile' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Apri menu' }));
      await userEvent.click(screen.getByRole('button', { name: 'Chiudi menu' }));
      expect(screen.queryByRole('navigation', { name: 'Navigazione mobile' })).not.toBeInTheDocument();
    });

    it('switches between light and dark mode', async () => {
      render(<LandingNav />, { wrapper: createWrapper() });

      await userEvent.click(screen.getByRole('button', { name: 'Passa alla modalità scura' }));
      expect(screen.getByRole('button', { name: 'Passa alla modalità chiara' })).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Passa alla modalità chiara' }));
      expect(screen.getByRole('button', { name: 'Passa alla modalità scura' })).toBeInTheDocument();
    });

    it('takes a signed-in visitor straight to the app, with no sign-in link in the phone menu', async () => {
      act(() => useAuthStore.setState({ isAuthenticated: true }));
      render(<LandingNav />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'Apri BCM' })).toHaveAttribute('href', '/dashboard');
      expect(screen.queryByRole('link', { name: 'Prova la demo' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Apri menu' }));
      const menu = screen.getByRole('navigation', { name: 'Navigazione mobile' });
      expect(within(menu).queryByRole('link', { name: 'Accedi' })).not.toBeInTheDocument();
    });
  });

  describe('footer', () => {
    it('points the other language to its homepage when the page has no translation', () => {
      render(<LandingFooter />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en');
      expect(screen.queryByRole('link', { name: 'Italiano' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Accedi' })).toHaveAttribute('href', '/login');
      expect(screen.getByRole('link', { name: 'Prova la demo' })).toHaveAttribute('href', '/demo');
      expect(screen.getByRole('link', { name: 'Il progetto' })).toHaveAttribute('href', '/#progetto');
      expect(screen.queryByRole('link', { name: 'Registrati' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Donato Corbacio' })).toHaveAttribute('href', 'https://donatocorbacio.dev');
    });

    it('points the other language to the same page when it has one', () => {
      render(<LandingFooter otherLanguageHref="/en/how-its-built" />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en/how-its-built');
    });

    it('in English, points back to the Italian homepage when the page has no translation', () => {
      render(<LandingFooter locale="en" />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'Italiano' })).toHaveAttribute('href', '/');
    });

    it('offers the dashboard instead of sign-in to a signed-in visitor', () => {
      act(() => useAuthStore.setState({ isAuthenticated: true }));
      render(<LandingFooter />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
      expect(screen.queryByRole('link', { name: 'Accedi' })).not.toBeInTheDocument();
    });
  });

  describe('hero', () => {
    it('names the category in Italian and leads to the demo, with no sign-up', () => {
      render(<Hero />, { wrapper: createWrapper() });

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Gestione dei contratti e delle scadenze per le PMI');
      expect(screen.getByRole('link', { name: 'Prova la demo' })).toHaveAttribute('href', '/demo');
      expect(screen.getByRole('link', { name: 'Come è fatto' })).toHaveAttribute('href', '/come-e-fatto');
      expect(screen.getByText(/progetto del mio portfolio, sviluppato da Donato Corbacio\. Puoi provarlo senza registrarti/)).toBeInTheDocument();
      expect(screen.queryByText(/non è in vendita/)).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Inizia gratis/ })).not.toBeInTheDocument();
    });

    it('takes a signed-in visitor to the app', () => {
      act(() => useAuthStore.setState({ isAuthenticated: true }));
      render(<Hero />, { wrapper: createWrapper() });

      expect(screen.getByRole('link', { name: 'Apri BCM' })).toHaveAttribute('href', '/dashboard');
    });
  });

  describe('features', () => {
    it('shows every tile in Italian, the chart loaded on its own with a placeholder meanwhile', async () => {
      render(<Features />, { wrapper: createWrapper() });

      expect(screen.getByRole('heading', { level: 2, name: 'Cosa fa BCM' })).toBeInTheDocument();
      expect(screen.getByText('Fattura FA-2026-4T')).toBeInTheDocument();
      expect(screen.getByText('IBAN verificato')).toBeInTheDocument();

      await expect(mockDynamic.loader!()).resolves.toBe(BudgetChart);
      const { container } = render(<>{mockDynamic.loading!()}</>);
      expect(container.firstChild).toHaveClass('h-44');
    });

    it('draws the last eight months against the budget, in the page language', () => {
      render(<BudgetChart />);
      const it = mockChart.props!;
      expect(it.data.map((d) => d.cost)).toEqual([3900, 4200, 4600, 4100, 5100, 4300, 3700, 4400]);
      expect(it.data.at(-1)!.label).toBe(new Date().toLocaleDateString('it-IT', { month: 'short' }));
      expect(it.budget).toBe(4500);
      expect(it.ariaLabel).toMatch(/^Costi mensili dei fornitori/);

      render(<BudgetChart locale="en" />);
      expect(mockChart.props!.ariaLabel).toMatch(/^Monthly supplier costs/);
      expect(mockChart.props!.data.at(-1)!.label).toBe(new Date().toLocaleDateString('en-GB', { month: 'short' }));
    });
  });

  describe('notice timeline', () => {
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('counts the last day to cancel from today and names the renewal date', () => {
      // 20 days to the last day, 90 days' notice: the contract ends on 1 March
      // 2027, so it started on the 1st and the twelfth month mark is its end,
      // not a tick on the line.
      jest.useFakeTimers({ now: new Date(2026, 10, 11, 10) });
      const { container } = render(<NoticeTimeline />);

      expect(screen.getByRole('img')).toHaveAccessibleName(/mancano 20 giorni all'ultimo giorno per disdirlo/);
      expect(screen.getByText(/dicembre, tra 20 giorni$/)).toBeInTheDocument();
      expect(screen.getByText('Si rinnova fino al 1 marzo 2028')).toBeInTheDocument();
      expect(container.querySelectorAll('span.top-14')).toHaveLength(11);
    });

    it('fills the elapsed part once, when a strip below the fold scrolls into view', () => {
      jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 5000 } as DOMRect);
      const animate = jest.fn();
      Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });
      const observers: { callback: IntersectionObserverCallback; disconnect: jest.Mock }[] = [];
      globalThis.IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
        const observer = { callback, observe: jest.fn(), disconnect: jest.fn() };
        observers.push(observer);
        return observer;
      }) as unknown as typeof IntersectionObserver;

      const { unmount } = render(<NoticeTimeline locale="en" />);
      const [observer] = observers;
      const fire = (isIntersecting: boolean) =>
        observer.callback([{ isIntersecting } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);

      fire(false);
      expect(animate).not.toHaveBeenCalled();
      fire(true);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(observer.disconnect).toHaveBeenCalledTimes(1);

      unmount();
      expect(observer.disconnect).toHaveBeenCalledTimes(2);
      delete (Element.prototype as { animate?: unknown }).animate;
    });

    it('never animates under reduced motion', () => {
      const original = window.matchMedia;
      window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
      const rect = jest.spyOn(Element.prototype, 'getBoundingClientRect');
      try {
        render(<NoticeTimeline />);
        expect(rect).not.toHaveBeenCalled();
      } finally {
        window.matchMedia = original;
      }
    });

    it('still works in a browser without matchMedia, leaving a strip already on screen as it is', () => {
      const original = window.matchMedia;
      window.matchMedia = undefined as unknown as typeof window.matchMedia;
      const rect = jest.spyOn(Element.prototype, 'getBoundingClientRect');
      try {
        render(<NoticeTimeline />);
        expect(rect).toHaveBeenCalled();
      } finally {
        window.matchMedia = original;
      }
    });
  });

  it('shows the other sections in Italian by default', () => {
    render(
      <>
        <HowItWorks />
        <CalculatorSection />
        <IbanAlertPreview />
        <TrustSection />
        <HowItsBuiltFacts />
        <BuiltBy />
      </>,
      { wrapper: createWrapper() },
    );

    expect(screen.getByRole('heading', { name: 'Come funziona' })).toBeInTheDocument();
    expect(screen.getByText('Passo 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Prova il calcolo su un tuo contratto' })).toBeInTheDocument();
    expect(screen.getByText('IBAN in fattura')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Come BCM tratta i dati' })).toBeInTheDocument();
    expect(screen.queryByText(/rimborso/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Intelligenza artificiale' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /come è fatto/i })).toHaveAttribute('href', '/come-e-fatto');
  });

  it('numbers the steps in English too', () => {
    render(<HowItWorks locale="en" />);

    expect(screen.getByText('Step 1')).toBeInTheDocument();
  });
});
