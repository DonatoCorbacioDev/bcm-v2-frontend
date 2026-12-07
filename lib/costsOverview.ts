/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import type { Budget, FinancialCategory, FinancialValue } from "@/types";

/**
 * The numbers behind "Costi e budget", from the contracts' expected amounts
 * (financial values: generated from each contract's annual value, or entered
 * by hand) and the budgets. "Fino a oggi" counts the months up to the
 * current one; the forecast counts the whole year, future months included,
 * as the contracts foresee them. All amounts are VAT excluded.
 */
export interface MonthPoint {
  readonly month: number; // 1-12
  readonly label: string; // "gen"
  /** Cumulative amount up to this month, for the months up to today; null after. */
  readonly actual: number | null;
  /** Cumulative amount as the contracts foresee it, from today's month on; null before. */
  readonly forecast: number | null;
  /** Where the budget says one should be by the end of this month. */
  readonly pace: number | null;
}

export interface AreaRow {
  readonly areaName: string;
  readonly toDate: number;
  /** The whole year as the contracts foresee it, future months included. */
  readonly yearForecast: number;
  readonly budget: number | null;
}

export interface ContractRow {
  readonly contractId: string;
  readonly name: string;
  readonly areaName: string;
  readonly yearTotal: number;
}

export interface CostsOverview {
  readonly toDate: number;
  readonly yearForecast: number;
  readonly budget: number;
  /** Where one should be today: the budget times the share of the year gone by. */
  readonly paceToday: number;
  readonly months: MonthPoint[];
  readonly areas: AreaRow[];
  readonly topContracts: ContractRow[];
}

const MONTH_LABELS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/** The months of a year already lived: all of a past year, none of a future one. */
function monthsLived(year: number, today: Date): number {
  if (year < today.getFullYear()) return 12;
  return year > today.getFullYear() ? 0 : today.getMonth() + 1;
}

/** The share of `year` gone by on `today`: 0 before it starts, 1 after it ends. */
export function yearShare(year: number, today: Date): number {
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  return Math.min(1, Math.max(0, (today.getTime() - start) / (end - start)));
}

export function buildCostsOverview(
  values: readonly FinancialValue[],
  budgets: readonly Budget[],
  year: number,
  category: FinancialCategory,
  today: Date = new Date(),
): CostsOverview {
  const ofYear = values.filter((v) => v.year === year && v.category === category);
  // The months already lived: all of a past year, none of a future one.
  const lastLived = monthsLived(year, today);

  const byMonth = new Array<number>(12).fill(0);
  for (const v of ofYear) byMonth[v.month - 1] += v.financialAmount;

  const budget = budgets.filter((b) => b.year === year && b.category === category).reduce((s, b) => s + b.targetAmount, 0);

  let running = 0;
  const months: MonthPoint[] = byMonth.map((amount, i) => {
    running += amount;
    const month = i + 1;
    return {
      month,
      label: MONTH_LABELS[i],
      actual: month <= lastLived ? running : null,
      // The forecast line starts where the actual one stops, so the two join.
      forecast: month >= lastLived ? running : null,
      pace: budget > 0 ? (budget * month) / 12 : null,
    };
  });

  const toDate = byMonth.slice(0, lastLived).reduce((s, a) => s + a, 0);
  const yearForecast = byMonth.reduce((s, a) => s + a, 0);

  const areaNames = new Set<string>();
  for (const v of ofYear) areaNames.add(v.areaName ?? "Senza reparto");
  const areaBudgets = budgets.filter((b) => b.year === year && b.category === category);
  for (const b of areaBudgets) areaNames.add(b.areaName);
  const areas: AreaRow[] = [...areaNames]
    .map((areaName) => ({
      areaName,
      toDate: ofYear
        .filter((v) => (v.areaName ?? "Senza reparto") === areaName && v.month <= lastLived)
        .reduce((s, v) => s + v.financialAmount, 0),
      yearForecast: ofYear
        .filter((v) => (v.areaName ?? "Senza reparto") === areaName)
        .reduce((s, v) => s + v.financialAmount, 0),
      budget: areaBudgets.filter((b) => b.areaName === areaName).reduce((s, b) => s + b.targetAmount, 0) || null,
    }))
    .sort((a, b) => b.toDate - a.toDate);

  const byContract = new Map<string, ContractRow>();
  for (const v of ofYear) {
    const row = byContract.get(v.contractId);
    byContract.set(v.contractId, {
      contractId: v.contractId,
      name: v.customerName ?? "Contratto",
      areaName: v.areaName ?? "",
      yearTotal: (row?.yearTotal ?? 0) + v.financialAmount,
    });
  }
  const topContracts = [...byContract.values()].sort((a, b) => b.yearTotal - a.yearTotal).slice(0, 5);

  return { toDate, yearForecast, budget, paceToday: budget * yearShare(year, today), months, areas, topContracts };
}

export interface BudgetHeadline {
  /** "ok" in line, "warn" needs attention (amber, never red). */
  readonly tone: "ok" | "warn";
  /** The sentence that answers "how much is left?". */
  readonly lead: string;
  /** What the contracts will still use by December, and what that leaves. */
  readonly detail: string | null;
}

/**
 * The one sentence on top of "Costi e budget": how much of the budget is
 * left, and how much is really free once the contracts have taken what they
 * foresee until December. Null without a budget. `euro` formats an amount.
 */
export function budgetHeadline(
  o: Pick<CostsOverview, "toDate" | "yearForecast" | "budget">,
  category: FinancialCategory,
  year: number,
  today: Date,
  euro: (n: number) => string,
): BudgetHeadline | null {
  if (o.budget <= 0) return null;
  const past = year < today.getFullYear();
  return category === "COST" ? costHeadline(o, past, year, euro) : revenueHeadline(o, past, year, euro);
}

type HeadlineFigures = Pick<CostsOverview, "toDate" | "yearForecast" | "budget">;

/** A cost budget is a ceiling: what is left of it, and what is really free once the contracts have taken their share. */
function costHeadline(o: HeadlineFigures, past: boolean, year: number, euro: (n: number) => string): BudgetHeadline {
  const still = o.yearForecast - o.toDate;
  if (past) {
    const diff = o.budget - o.toDate;
    return diff >= 0
      ? { tone: "ok", lead: `Nel ${year} i contratti prevedevano ${euro(o.toDate)} di costi: ${euro(diff)} meno del budget.`, detail: null }
      : { tone: "warn", lead: `Nel ${year} i contratti prevedevano ${euro(o.toDate)} di costi: ${euro(-diff)} oltre il budget.`, detail: null };
  }
  const left = o.budget - o.toDate;
  if (left < 0) {
    return {
      tone: "warn",
      lead: `Le rate dei contratti fino a oggi superano il budget del ${year} di ${euro(-left)}.`,
      detail: still > 0 ? `I contratti prevedono altri ${euro(still)} entro dicembre.` : null,
    };
  }
  const lead = `Ti restano ${euro(left)} di budget per il ${year}.`;
  if (still <= 0) return { tone: "ok", lead, detail: null };
  const free = o.budget - o.yearForecast;
  return free >= 0
    ? { tone: "ok", lead, detail: `I contratti ne useranno altri ${euro(still)} entro dicembre: ${euro(free)} sono liberi.` }
    : { tone: "warn", lead, detail: `I contratti ne useranno altri ${euro(still)} entro dicembre: a fine anno sarai oltre di ${euro(-free)}.` };
}

/** A revenue budget is a target: how much is missing, and whether the contracts already cover it. */
function revenueHeadline(o: HeadlineFigures, past: boolean, year: number, euro: (n: number) => string): BudgetHeadline {
  const still = o.yearForecast - o.toDate;
  if (past) {
    const diff = o.toDate - o.budget;
    return diff >= 0
      ? { tone: "ok", lead: `Nel ${year} i contratti prevedevano ${euro(o.toDate)} di ricavi: ${euro(diff)} oltre l'obiettivo.`, detail: null }
      : { tone: "warn", lead: `Nel ${year} i contratti prevedevano ${euro(o.toDate)} di ricavi: ${euro(-diff)} sotto l'obiettivo.`, detail: null };
  }
  const missing = o.budget - o.toDate;
  if (missing <= 0) {
    return { tone: "ok", lead: `Le rate dei contratti fino a oggi raggiungono già l'obiettivo del ${year}, con ${euro(-missing)} in più.`, detail: null };
  }
  const lead = `Mancano ${euro(missing)} all'obiettivo del ${year}.`;
  const toFind = o.budget - o.yearForecast;
  if (toFind <= 0) {
    return { tone: "ok", lead, detail: `I contratti con i clienti ne porteranno ${euro(still)} entro dicembre: l'obiettivo è coperto.` };
  }
  return {
    tone: "warn",
    lead,
    detail: still > 0
      ? `I contratti con i clienti ne porteranno ${euro(still)} entro dicembre: restano da trovare ${euro(toFind)}.`
      : "Nessun contratto ne prevede altri: vanno trovati con nuovi clienti.",
  };
}

/** The year's amounts as a CSV that Excel opens in Italian (";" and decimal comma). */
export function costsCsv(values: readonly FinancialValue[], year: number, category: FinancialCategory): string {
  const amount = (n: number) => n.toFixed(2).replace(".", ",");
  const cell = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const rows = values
    .filter((v) => v.year === year && v.category === category)
    .sort((a, b) => a.month - b.month || (a.customerName ?? "").localeCompare(b.customerName ?? ""))
    .map((v) => [
      `${String(v.month).padStart(2, "0")}/${v.year}`,
      cell(v.customerName ?? ""),
      cell(v.areaName ?? ""),
      cell(v.typeName ?? ""),
      amount(v.financialAmount),
    ].join(";"));
  return ["Mese;Controparte;Reparto;Categoria;Importo (IVA esclusa)", ...rows].join("\r\n");
}
