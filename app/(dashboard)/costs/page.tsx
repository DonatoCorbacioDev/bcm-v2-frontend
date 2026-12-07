"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, TrendingDown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CumulativeChart } from "@/components/costs/CumulativeChart";
import { useAuthStore } from "@/store/authStore";
import { useBudgets } from "@/hooks/useBudgets";
import { useFinancialValues } from "@/hooks/useFinancialValues";
import { useInvoicingSummary } from "@/hooks/useDashboardStats";
import { budgetHeadline, buildCostsOverview, costsCsv, type AreaRow, type BudgetHeadline, type ContractRow } from "@/lib/costsOverview";
import { formatMoney } from "@/lib/formatMoney";
import type { FinancialCategory } from "@/types";

const euro = (n: number) => formatMoney(n, { decimals: 0 });

/** "Restano 2.000 €" for a department's costs, "Mancano 2.000 €" for its revenues; over the budget when negative. */
function areaLeftLabel(left: number, isCost: boolean): string {
  if (isCost) return left >= 0 ? `Restano ${euro(left)}` : `Oltre il budget di ${euro(-left)}`;
  return left > 0 ? `Mancano ${euro(left)} all'obiettivo` : `Obiettivo raggiunto, ${euro(-left)} in più`;
}

/** Costs or revenues: both are always offered, so someone with no revenue yet still finds out they exist. */
function CategorySwitch({ shown, onChange }: Readonly<{ shown: FinancialCategory; onChange: (c: FinancialCategory) => void }>) {
  return (
    <fieldset className="inline-flex rounded-md border border-border bg-card p-0.5">
      <legend className="sr-only">Costi o ricavi</legend>
      {(["COST", "REVENUE"] as const).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={shown === c}
          onClick={() => onChange(c)}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            shown === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {c === "COST" ? "Costi" : "Ricavi"}
        </button>
      ))}
    </fieldset>
  );
}

/** A year with no amounts and no budget: where the numbers come from, and the two ways to start. */
function EmptyYear({ year, isCost, setTarget }: Readonly<{ year: number; isCost: boolean; setTarget: string }>) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
      <p className="font-medium text-foreground">Ancora niente da mostrare per il {year}</p>
      <p className="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">
        {isCost
          ? "I costi arrivano dal valore annuo dei contratti con i fornitori: aggiungilo a un contratto e compaiono qui mese per mese. Poi imposta un budget per vedere se sei in linea."
          : "I ricavi arrivano dai contratti con i clienti: aggiungi il valore annuo a un contratto, poi imposta un obiettivo per vedere quanto manca."}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button asChild><Link href="/contracts">Vai ai contratti</Link></Button>
        <Button asChild variant="outline"><Link href="/budgets">{setTarget}</Link></Button>
      </div>
    </div>
  );
}

/** The sentence that answers "how much is left?", amber when it needs attention. */
function HeadlineBox({
  headline,
  yearUnderWay,
  gap,
  worrying,
  paceToday,
}: Readonly<{ headline: BudgetHeadline; yearUnderWay: boolean; gap: number; worrying: boolean; paceToday: number }>) {
  const warn = headline.tone === "warn";
  const distance = gap > 0 ? `${euro(gap)} sopra` : `${euro(-gap)} sotto`;
  return (
    <div
      className={`rounded-xl border p-5 ${
        warn ? "border-[var(--status-amber-mark)]/40 bg-[var(--status-amber-bg)]" : "border-[var(--status-green-fg)]/30 bg-[var(--status-green-bg)]"
      }`}
    >
      <p className={`text-lg font-semibold ${warn ? "text-[var(--status-amber-fg)]" : "text-[var(--status-green-fg)]"}`}>
        {headline.lead}
      </p>
      {headline.detail && <p className="mt-1 text-foreground">{headline.detail}</p>}
      {yearUnderWay && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          {gap > 0 ? <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <TrendingDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {worrying ? "Sopra il ritmo" : "In linea"}: {distance} quanto il budget prevede a oggi ({euro(paceToday)}).
        </p>
      )}
    </div>
  );
}

/**
 * A department against its budget: a bar of what it spent (or earned), the
 * notch where it should be today, and how much is left.
 */
function AreaBudget({
  area: a,
  expected,
  isCost,
  yearUnderWay,
}: Readonly<{ area: AreaRow; expected: number | null; isCost: boolean; yearUnderWay: boolean }>) {
  if (!a.budget) {
    return (
      <li>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">{a.areaName}</span>
          <span className="tabular-nums text-muted-foreground">{euro(a.toDate)}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Nessun budget per questo reparto</p>
      </li>
    );
  }
  const share = a.toDate / a.budget;
  // Ahead of the pace: above it for costs, below it for revenues.
  const over = expected != null && (isCost ? share > expected : share < expected);
  const left = a.budget - a.toDate;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{a.areaName}</span>
        <span className="tabular-nums text-muted-foreground">
          {euro(a.toDate)} di {euro(a.budget)}
        </span>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-muted" aria-hidden="true">
        <div
          className={`h-2 rounded-full ${over ? "bg-[var(--status-amber-mark)]" : "bg-primary"}`}
          style={{ width: `${Math.min(100, share * 100)}%` }}
        />
        {expected != null && (
          <div className="absolute -top-1 h-4 w-0.5 rounded bg-foreground" style={{ left: `${expected * 100}%` }} />
        )}
      </div>
      <p className={`mt-1 text-sm ${over || left < 0 ? "text-[var(--status-amber-fg)]" : "text-muted-foreground"}`}>
        {areaLeftLabel(left, isCost)}
        {yearUnderWay && left >= 0 && (over ? ", sopra il ritmo" : ", in linea")}
      </p>
    </li>
  );
}

/** The contracts that weigh most in the year, each a link to its page. */
function TopContracts({ contracts, isCost, year }: Readonly<{ contracts: readonly ContractRow[]; isCost: boolean; year: number }>) {
  return (
    <section aria-labelledby="costs-top" className="rounded-xl border border-border bg-card p-5">
      <h2 id="costs-top" className="text-base font-semibold text-foreground">
        I contratti che {isCost ? "costano" : "rendono"} di più nel {year}
      </h2>
      <ol className="mt-4 divide-y divide-border">
        {contracts.map((c) => (
          <li key={c.contractId}>
            <Link
              href={`/contracts/${c.contractId}`}
              className="flex items-baseline justify-between gap-3 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{c.name}</span>
                {c.areaName && <span className="block text-xs text-muted-foreground">{c.areaName}</span>}
              </span>
              <span className="shrink-0 tabular-nums text-foreground">{euro(c.yearTotal)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * "Costi e budget": the three questions a small company asks about its
 * suppliers, on one page. How much am I spending this year? Am I within what
 * I planned? Which contracts weigh most? Budgets and the full list of
 * amounts stay one link away. Starts on costs; revenues appear only for an
 * organization that has them.
 */
export default function CostsPage() {
  const router = useRouter();
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  useEffect(() => {
    if (!isAdmin) router.replace("/dashboard");
  }, [isAdmin, router]);

  const { data: values = [], isLoading: loadingValues } = useFinancialValues();
  const { data: budgets = [], isLoading: loadingBudgets } = useBudgets();
  // What the suppliers really invoiced this year (matched invoices): only the current year is known.
  const { data: invoicing } = useInvoicingSummary();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [category, setCategory] = useState<FinancialCategory>("COST");

  const years = useMemo(() => {
    const all = new Set<number>([thisYear, ...values.map((v) => v.year), ...budgets.map((b) => b.year)]);
    return [...all].sort((a, b) => b - a);
  }, [values, budgets, thisYear]);
  // Both views are always offered: someone with no revenue yet must still find out they exist.
  const shown: FinancialCategory = category;
  const o = useMemo(() => buildCostsOverview(values, budgets, year, shown), [values, budgets, year, shown]);

  if (!isAdmin) return null;
  if (loadingValues || loadingBudgets) {
    return <div className="h-96 rounded-xl border border-border bg-card animate-pulse" aria-hidden="true" />;
  }

  const isCost = shown === "COST";
  const noun = isCost ? "costi" : "ricavi";
  const hasBudget = o.budget > 0;
  const nothing = o.yearForecast === 0 && !hasBudget;
  // A cost budget is a ceiling, a revenue one a target ("obiettivo"): the words follow.
  const setTarget = isCost ? "Imposta un budget" : "Imposta un obiettivo";
  // For costs, being above the pace is the warning; for revenues, being below.
  const gap = o.toDate - o.paceToday;
  const worrying = isCost ? gap > 0 : gap < 0;
  const headline = budgetHeadline(o, shown, year, new Date(), euro);
  const yearUnderWay = year === thisYear;

  const exportCsv = () => {
    const blob = new Blob(["﻿" + costsCsv(values, year, shown)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bcm-${noun}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Costi e budget</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Quanto {isCost ? "spendi in fornitori" : "incassi dai clienti"} rispetto a quanto avevi previsto. Importi IVA esclusa,
            dai valori dei tuoi contratti.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CategorySwitch shown={shown} onChange={setCategory} />
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger aria-label="Anno" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" onClick={exportCsv} disabled={o.yearForecast === 0}>
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            Esporta in Excel
          </Button>
        </div>
      </div>

      {nothing ? (
        <EmptyYear year={year} isCost={isCost} setTarget={setTarget} />
      ) : (
        <>
          {/* Three numbers, then the sentence that says what they mean. */}
          <dl className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              {/* The contracts' instalments, not the invoices: said so, and the invoiced figure beside it. */}
              <dt className="text-sm text-muted-foreground">Previsti dai contratti fino a oggi</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{euro(o.toDate)}</dd>
              {isCost && year === thisYear && invoicing && (
                <dd className="mt-1 text-sm text-muted-foreground">
                  Fatturato: <span className="font-medium tabular-nums text-foreground">{euro(invoicing.invoicedYtd)}</span>{" "}
                  (fatture abbinate)
                </dd>
              )}
            </div>
            <div className="px-5 py-4">
              <dt className="text-sm text-muted-foreground">{isCost ? "Budget" : "Obiettivo"} del {year}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                {hasBudget ? euro(o.budget) : <Link href="/budgets" className="text-base font-medium text-primary underline-offset-4 hover:underline">{setTarget}</Link>}
              </dd>
            </div>
            <div className="px-5 py-4">
              <dt className="text-sm text-muted-foreground">Previsione a fine anno</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{euro(o.yearForecast)}</dd>
            </div>
          </dl>

          {/* The sentence that answers "how much is left?", amber when it needs attention. */}
          {headline && (
            <HeadlineBox headline={headline} yearUnderWay={yearUnderWay} gap={gap} worrying={worrying} paceToday={o.paceToday} />
          )}

          <section aria-labelledby="costs-chart" className="rounded-xl border border-border bg-card p-5">
            <h2 id="costs-chart" className="text-base font-semibold text-foreground">Mese per mese, sommati</h2>
            <div className="mt-4">
              <CumulativeChart months={o.months} hasBudget={hasBudget} />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-labelledby="costs-areas" className="rounded-xl border border-border bg-card p-5">
              <h2 id="costs-areas" className="text-base font-semibold text-foreground">Per reparto</h2>
              {yearUnderWay && o.areas.some((a) => a.budget) && (
                <p className="mt-1 text-sm text-muted-foreground">La tacca è dove dovresti essere oggi.</p>
              )}
              <ul className="mt-4 space-y-4">
                {o.areas.map((a) => (
                  <AreaBudget
                    key={a.areaName}
                    area={a}
                    expected={o.budget > 0 ? o.paceToday / o.budget : null}
                    isCost={isCost}
                    yearUnderWay={yearUnderWay}
                  />
                ))}
              </ul>
            </section>

            <TopContracts contracts={o.topContracts} isCost={isCost} year={year} />
          </div>
        </>
      )}

      <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link href="/financial-values" className="font-medium text-primary underline-offset-4 hover:underline">
          Vedi tutti gli importi, mese per mese
        </Link>
        <Link href="/budgets" className="font-medium text-primary underline-offset-4 hover:underline">
          Gestisci i budget
        </Link>
      </p>
    </div>
  );
}
