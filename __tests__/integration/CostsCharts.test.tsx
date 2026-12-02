import React from 'react';
import { act, render, screen } from '@testing-library/react';
import type { MonthPoint } from '@/lib/costsOverview';

// Recharts draws nothing in jsdom (no layout), so each part is replaced by a
// stand-in that calls what the chart hands it: the bar shape for every month,
// the label above every bar, the axis and tooltip formatters, the line's dot.
const mockChart: { data: Record<string, unknown>[]; ticks: string[]; tooltip: unknown[]; bareShape?: boolean } = { data: [], ticks: [], tooltip: [] };

jest.mock('recharts', () => {
  const chart = ({ data, children }: { data: Record<string, unknown>[]; children: React.ReactNode }) => {
    mockChart.data = data;
    return <svg>{children}</svg>;
  };
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    BarChart: chart,
    ComposedChart: chart,
    CartesianGrid: () => null,
    XAxis: () => null,
    ReferenceLine: () => null,
    YAxis: ({ tickFormatter }: { tickFormatter: (v: number) => string }) => {
      mockChart.ticks = [0, 2500, 800].map((v) => tickFormatter(v));
      return null;
    },
    Tooltip: ({ formatter }: { formatter: (value: number, name: string) => unknown }) => {
      mockChart.tooltip = [formatter(800, 'Costi'), formatter(300, 'Fino a oggi')];
      return null;
    },
    Rectangle: ({ fill, fillOpacity }: { fill: string; fillOpacity: number }) => (
      <rect data-testid="bar" data-fill={fill} data-opacity={String(fillOpacity)} />
    ),
    Bar: ({ shape: Shape, children, isAnimationActive }: {
      shape: React.ComponentType<{ payload: unknown }>; children: React.ReactNode; isAnimationActive: boolean;
    }) => (
      <g data-testid="bars" data-animated={String(isAnimationActive)}>
        {mockChart.data.map((d, i) => <Shape key={i} payload={d} />)}
        {mockChart.bareShape && <Shape key="bare" payload={undefined} />}
        {children}
      </g>
    ),
    LabelList: ({ content: Content }: { content: React.ComponentType<Record<string, unknown>> }) => (
      <g>
        {mockChart.data.map((d, i) => <Content key={i} x={10} y={50} width={20} value={d.overText} />)}
      </g>
    ),
    Line: ({ name, dot }: { name: string; dot?: React.ComponentType<Record<string, unknown>> | false }) => {
      if (!dot) return <g data-testid={`line-${name}`} />;
      const Dot = dot;
      return (
        <g data-testid={`line-${name}`}>
          {mockChart.data.map((d, i) => <Dot key={i} index={i} cx={i * 10} cy={20} payload={d} />)}
          <Dot index={99} payload={mockChart.data[0]} />
          <Dot index={98} cx={5} payload={mockChart.data[0]} />
          <Dot index={97} cx={5} cy={5} />
        </g>
      );
    },
  };
});

import { CostsVsBudgetChart, compactEuro } from '@/components/charts/CostsVsBudgetChart';
import { CumulativeChart } from '@/components/costs/CumulativeChart';

const MONTHS = [
  { label: 'gen', cost: 400 },
  { label: 'feb', cost: 800 },
  { label: 'mar', cost: 500 },
];

describe('compactEuro', () => {
  it('writes thousands as "k" and smaller amounts in whole euros', () => {
    expect(compactEuro(4500)).toBe('4,5k €');
    expect(compactEuro(800.4)).toBe('800 €');
  });
});

describe('CostsVsBudgetChart', () => {
  afterEach(() => {
    delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
  });

  it('marks in amber only the months over the budget, with how much they went over', () => {
    render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi del 2026" />);

    expect(screen.getByRole('img', { name: 'Costi del 2026' })).toBeInTheDocument();
    const bars = screen.getAllByTestId('bar');
    expect(bars.map((b) => b.dataset.fill)).toEqual([
      'var(--chart-1)', 'var(--status-amber-mark)', 'var(--chart-1)',
    ]);
    expect(bars.map((b) => b.dataset.opacity)).toEqual(['0.4', '1', '0.4']);
    // Only February gets a label above its bar; a month at the budget is not over it.
    expect(screen.getByText('+300 €')).toBeInTheDocument();
    expect(screen.getAllByText(/^\+/)).toHaveLength(1);
    expect(screen.getByText('Sopra il budget: feb')).toBeInTheDocument();
    expect(screen.getByText('Budget 500 € al mese')).toBeInTheDocument();
  });

  it('writes the axis and the tooltip in Italian, the overrun in the tooltip too', () => {
    render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi" />);

    expect(mockChart.ticks).toEqual(['0', '2,5k €', '800 €']);
    expect(mockChart.tooltip[0]).toEqual(['800 €, +300 € sopra il budget', 'Costi']);
    expect(mockChart.tooltip[1]).toEqual(['300 €', 'Costi']);
  });

  it('speaks English on the English landing', () => {
    render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costs" locale="en" />);

    expect(screen.getByText('Over budget: feb')).toBeInTheDocument();
    expect(screen.getByText('Budget €500 a month')).toBeInTheDocument();
    expect(mockChart.ticks).toEqual(['0', '€2.5k', '€800']);
    expect(mockChart.tooltip[0]).toEqual(['€800, +€300 over budget', 'Costs']);
  });

  it('draws a readable axis when there is nothing yet, no cost and no budget', () => {
    render(<CostsVsBudgetChart data={[{ label: 'gen', cost: 0 }]} budget={0} ariaLabel="Costi" />);

    expect(mockChart.ticks[0]).toBe('0');
    expect(screen.getByText('Nessun mese sopra il budget')).toBeInTheDocument();
  });

  it('a bar drawn without its month stays quiet', () => {
    mockChart.bareShape = true;
    try {
      render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi" />);
      expect(screen.getAllByTestId('bar').at(-1)?.dataset.fill).toBe('var(--chart-1)');
    } finally {
      mockChart.bareShape = false;
    }
  });

  it('says so when no month went over the budget', () => {
    render(<CostsVsBudgetChart data={MONTHS} budget={1000} ariaLabel="Costi" />);

    expect(screen.getByText('Nessun mese sopra il budget')).toBeInTheDocument();
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });

  describe('when the browser can tell it is on screen', () => {
    let onSight: (entries: { isIntersecting: boolean }[]) => void;
    const disconnect = jest.fn();

    beforeEach(() => {
      disconnect.mockClear();
      (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = jest.fn((callback) => {
        onSight = callback;
        return { observe: jest.fn(), disconnect };
      });
    });

    // jest.setup.ts polyfills matchMedia (never reduced motion); one test replaces it.
    const polyfill = globalThis.matchMedia;
    afterEach(() => {
      globalThis.matchMedia = polyfill;
    });

    it('waits off screen, then makes the bars rise once', () => {
      render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi" />);
      expect(screen.queryByTestId('bars')).not.toBeInTheDocument();

      act(() => onSight([{ isIntersecting: false }]));
      expect(screen.queryByTestId('bars')).not.toBeInTheDocument();

      act(() => onSight([{ isIntersecting: true }]));
      expect(screen.getByTestId('bars').dataset.animated).toBe('true');
      expect(disconnect).toHaveBeenCalled();
    });

    it('makes them rise in a browser that cannot say whether motion is wanted', () => {
      globalThis.matchMedia = undefined as unknown as typeof globalThis.matchMedia;
      render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi" />);

      act(() => onSight([{ isIntersecting: true }]));
      expect(screen.getByTestId('bars').dataset.animated).toBe('true');
    });

    it('draws them still when the user asked for reduced motion', () => {
      globalThis.matchMedia = jest.fn(() => ({ matches: true })) as unknown as typeof globalThis.matchMedia;
      render(<CostsVsBudgetChart data={MONTHS} budget={500} ariaLabel="Costi" />);

      act(() => onSight([{ isIntersecting: true }]));
      expect(screen.getByTestId('bars').dataset.animated).toBe('false');
    });
  });
});

describe('CumulativeChart', () => {
  const point = (month: number, actual: number | null, forecast: number | null, pace: number | null): MonthPoint =>
    ({ month, label: `m${month}`, actual, forecast, pace });

  it('draws an amber, larger dot on the months that ran ahead of the budget pace', () => {
    const months = [point(1, 100, null, 200), point(2, 500, null, 400), point(3, null, 600, 600)];
    const { container } = render(<CumulativeChart months={months} hasBudget />);

    const dots = [...container.querySelectorAll('circle')];
    expect(dots.map((d) => d.getAttribute('fill'))).toEqual(['var(--chart-1)', 'var(--status-amber-mark)']);
    expect(dots.map((d) => d.getAttribute('r'))).toEqual(['3.5', '5']);
    expect(screen.getByTestId('line-Ritmo del budget')).toBeInTheDocument();
    expect(screen.getByText('Mese sopra il ritmo')).toBeInTheDocument();
    expect(mockChart.ticks).toEqual(['0', '2,5k €', '800 €']);
    expect(mockChart.tooltip[1]).toEqual(['300 €', 'Fino a oggi']);
  });

  it('leaves out the budget line and its legend without a budget', () => {
    const { container } = render(<CumulativeChart months={[point(1, 100, null, null)]} hasBudget={false} />);

    expect(container.querySelectorAll('circle')).toHaveLength(1);
    expect(container.querySelector('circle')?.getAttribute('fill')).toBe('var(--chart-1)');
    expect(screen.queryByTestId('line-Ritmo del budget')).not.toBeInTheDocument();
    expect(screen.queryByText('Mese sopra il ritmo')).not.toBeInTheDocument();
    expect(screen.getByText('Previsione dai contratti')).toBeInTheDocument();
  });
});
