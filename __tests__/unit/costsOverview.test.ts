import { budgetHeadline, buildCostsOverview, costsCsv } from "@/lib/costsOverview";
import type { Budget, FinancialValue } from "@/types";

const value = (month: number, amount: number, extra: Partial<FinancialValue> = {}): FinancialValue => ({
  id: `v${month}-${amount}`, month, year: 2026, financialAmount: amount, financialTypeId: "t", businessAreaId: "a",
  contractId: "c1", category: "COST", areaName: "IT", customerName: "Ferri", ...extra,
});
const budget = (target: number): Budget => ({
  id: "b", businessAreaId: "a", areaName: "IT", category: "COST", year: 2026, targetAmount: target, actualAmount: 0, percentUsed: 0,
});
// 30 June 2026: half a year gone by, six months lived.
const june30 = new Date(2026, 5, 30, 23, 59);

describe("buildCostsOverview", () => {
  const values = Array.from({ length: 12 }, (_, i) => value(i + 1, 1000));

  it("adds up the months lived, and the whole year as the forecast", () => {
    const o = buildCostsOverview(values, [budget(12000)], 2026, "COST", june30);
    expect(o.toDate).toBe(6000);
    expect(o.yearForecast).toBe(12000);
    expect(o.budget).toBe(12000);
    // About half the budget: the share of the year gone by on 30 June.
    expect(o.paceToday).toBeGreaterThan(5900);
    expect(o.paceToday).toBeLessThan(6000);
  });

  it("draws the actual line up to today and the forecast from today on, joined", () => {
    const o = buildCostsOverview(values, [budget(12000)], 2026, "COST", june30);
    expect(o.months[5]).toMatchObject({ actual: 6000, forecast: 6000, pace: 6000 });
    expect(o.months[6]).toMatchObject({ actual: null, forecast: 7000 });
    expect(o.months[0].forecast).toBeNull();
  });

  it("keeps costs and revenues apart, and lists the costliest contracts first", () => {
    const mixed = [...values, value(1, 99999, { category: "REVENUE" }), value(2, 5000, { contractId: "c2", customerName: "Rossi" })];
    const o = buildCostsOverview(mixed, [], 2026, "COST", june30);
    expect(o.yearForecast).toBe(17000);
    expect(o.topContracts.map((c) => c.name)).toEqual(["Ferri", "Rossi"]);
    expect(o.budget).toBe(0);
    expect(o.months[0].pace).toBeNull();
  });
});

describe("costsCsv", () => {
  it("writes an Italian CSV: semicolons and decimal commas", () => {
    const csv = costsCsv([value(3, 1234.5)], 2026, "COST");
    expect(csv.split("\r\n")[1]).toBe('03/2026;"Ferri";"IT";"";1234,50');
  });
});

describe("budgetHeadline: how much is left", () => {
  const e = (n: number) => `${n} €`;
  const now = new Date(2026, 10, 30);

  it("says nothing without a budget", () => {
    expect(budgetHeadline({ toDate: 100, yearForecast: 200, budget: 0 }, "COST", 2026, now, e)).toBeNull();
  });

  it("costs: what is left, and what stays free once the contracts take their share", () => {
    expect(budgetHeadline({ toDate: 8000, yearForecast: 17000, budget: 20000 }, "COST", 2026, now, e)).toEqual({
      tone: "ok",
      lead: "Ti restano 12000 € di budget per il 2026.",
      detail: "I contratti ne useranno altri 9000 € entro dicembre: 3000 € sono liberi.",
    });
  });

  it("costs: warns, in amber, when the contracts will go over the budget by December", () => {
    const h = budgetHeadline({ toDate: 8000, yearForecast: 21000, budget: 20000 }, "COST", 2026, now, e);
    expect(h).toMatchObject({ tone: "warn", detail: "I contratti ne useranno altri 13000 € entro dicembre: a fine anno sarai oltre di 1000 €." });
  });

  it("costs: says the budget is already passed", () => {
    expect(budgetHeadline({ toDate: 21500, yearForecast: 22000, budget: 20000 }, "COST", 2026, now, e)).toEqual({
      tone: "warn",
      lead: "Le rate dei contratti fino a oggi superano il budget del 2026 di 1500 €.",
      detail: "I contratti prevedono altri 500 € entro dicembre.",
    });
  });

  it("costs: a closed year is a balance, not a forecast", () => {
    expect(budgetHeadline({ toDate: 18000, yearForecast: 18000, budget: 20000 }, "COST", 2025, now, e)).toEqual({
      tone: "ok", lead: "Nel 2025 i contratti prevedevano 18000 € di costi: 2000 € meno del budget.", detail: null,
    });
  });

  it("revenues: what is missing to the target, and what still has to be found", () => {
    expect(budgetHeadline({ toDate: 30000, yearForecast: 45000, budget: 50000 }, "REVENUE", 2026, now, e)).toEqual({
      tone: "warn",
      lead: "Mancano 20000 € all'obiettivo del 2026.",
      detail: "I contratti con i clienti ne porteranno 15000 € entro dicembre: restano da trovare 5000 €.",
    });
    expect(budgetHeadline({ toDate: 30000, yearForecast: 52000, budget: 50000 }, "REVENUE", 2026, now, e)?.tone).toBe("ok");
    expect(budgetHeadline({ toDate: 51000, yearForecast: 51000, budget: 50000 }, "REVENUE", 2026, now, e)?.lead)
      .toBe("Le rate dei contratti fino a oggi raggiungono già l'obiettivo del 2026, con 1000 € in più.");
  });
});

describe("buildCostsOverview: years other than this one", () => {
  const values = [value(1, 1000), value(11, 2000), value(3, 500, { areaName: undefined })];

  it("counts a past year whole, as already lived", () => {
    const o = buildCostsOverview(values, [], 2026, "COST", new Date(2027, 2, 1));
    expect(o.toDate).toBe(3500);
    expect(o.months.every((m) => m.actual != null)).toBe(true);
  });

  it("counts nothing yet of a future year, and draws it all as forecast", () => {
    const o = buildCostsOverview(values, [budget(6000)], 2026, "COST", new Date(2025, 5, 1));
    expect(o.toDate).toBe(0);
    expect(o.paceToday).toBe(0);
    expect(o.months.every((m) => m.actual == null && m.forecast != null)).toBe(true);
  });

  it("puts values without an area under 'Senza reparto', and an area with only a budget too, most spent first", () => {
    const o = buildCostsOverview(values, [budget(6000), { ...budget(900), areaName: "Vendite" }], 2026, "COST", june30);
    expect(o.areas.map((a) => [a.areaName, a.toDate, a.budget])).toEqual([
      ["IT", 1000, 6000],
      ["Senza reparto", 500, null],
      ["Vendite", 0, 900],
    ]);
  });
});

describe("costsCsv: order", () => {
  it("lists month by month, then by counterparty, those without one first", () => {
    const csv = costsCsv(
      [value(2, 1, { customerName: "Rossi" }), value(1, 1), value(2, 1, { customerName: undefined }), value(2, 1, { customerName: "Bianchi" })],
      2026,
      "COST",
    );
    expect(csv.split("\r\n").slice(1).map((l) => l.split(";").slice(0, 2).join(" "))).toEqual([
      '01/2026 "Ferri"', '02/2026 ""', '02/2026 "Bianchi"', '02/2026 "Rossi"',
    ]);
  });
});

describe("budgetHeadline: the remaining cases", () => {
  const e = (n: number) => `${n} €`;
  const now = new Date(2026, 10, 30);

  it("costs: a closed year over the budget", () => {
    expect(budgetHeadline({ toDate: 21000, yearForecast: 21000, budget: 20000 }, "COST", 2025, now, e)).toEqual({
      tone: "warn", lead: "Nel 2025 i contratti prevedevano 21000 € di costi: 1000 € oltre il budget.", detail: null,
    });
  });

  it("costs: over the budget with nothing more foreseen, and within it with nothing more foreseen", () => {
    expect(budgetHeadline({ toDate: 21000, yearForecast: 21000, budget: 20000 }, "COST", 2026, now, e)?.detail).toBeNull();
    expect(budgetHeadline({ toDate: 15000, yearForecast: 15000, budget: 20000 }, "COST", 2026, now, e)).toEqual({
      tone: "ok", lead: "Ti restano 5000 € di budget per il 2026.", detail: null,
    });
  });

  it("revenues: a closed year above or below the target", () => {
    expect(budgetHeadline({ toDate: 52000, yearForecast: 52000, budget: 50000 }, "REVENUE", 2025, now, e)?.lead)
      .toBe("Nel 2025 i contratti prevedevano 52000 € di ricavi: 2000 € oltre l'obiettivo.");
    expect(budgetHeadline({ toDate: 47000, yearForecast: 47000, budget: 50000 }, "REVENUE", 2025, now, e)).toEqual({
      tone: "warn", lead: "Nel 2025 i contratti prevedevano 47000 € di ricavi: 3000 € sotto l'obiettivo.", detail: null,
    });
  });

  it("revenues: short of the target with no contract foreseeing more", () => {
    expect(budgetHeadline({ toDate: 30000, yearForecast: 30000, budget: 50000 }, "REVENUE", 2026, now, e)?.detail)
      .toBe("Nessun contratto ne prevede altri: vanno trovati con nuovi clienti.");
  });
});

describe("costsCsv: what is missing", () => {
  it("leaves an empty cell for a value without area or category", () => {
    const csv = costsCsv([value(3, 10, { areaName: undefined, typeName: undefined })], 2026, "COST");
    expect(csv.split("\r\n")[1]).toBe('03/2026;"Ferri";"";"";10,00');
  });
});

describe("costsCsv: the category column", () => {
  it("writes the category when the value has one", () => {
    expect(costsCsv([value(4, 10, { typeName: "Affitto" })], 2026, "COST").split("\r\n")[1]).toBe('04/2026;"Ferri";"IT";"Affitto";10,00');
  });
});

// Found by mutation testing (StrykerJS): numbers the page shows that no test checked yet.
describe("buildCostsOverview: what each table really adds up", () => {
  it("leaves out the values and budgets of another year or the other category", () => {
    const o = buildCostsOverview(
      [value(1, 1000), value(1, 7777, { year: 2025 })],
      [budget(12000), { ...budget(5000), year: 2025 }, { ...budget(3000), category: "REVENUE" }],
      2026,
      "COST",
      june30,
    );
    expect(o.toDate).toBe(1000);
    expect(o.budget).toBe(12000);
    expect(o.areas).toEqual([{ areaName: "IT", toDate: 1000, yearForecast: 1000, budget: 12000 }]);
  });

  it("per area: up to today (this month included) and the whole year, most spent so far first", () => {
    const o = buildCostsOverview(
      [
        value(6, 1000), value(9, 2000),
        value(2, 3000, { areaName: "Vendite" }), value(10, 500, { areaName: "Vendite" }),
        value(1, 100, { areaName: undefined }), value(12, 50, { areaName: undefined }),
      ],
      [],
      2026,
      "COST",
      june30,
    );
    expect(o.areas.map((a) => [a.areaName, a.toDate, a.yearForecast])).toEqual([
      ["Vendite", 3000, 3500],
      ["IT", 1000, 3000],
      ["Senza reparto", 100, 150],
    ]);
  });

  it("the costliest contracts: each one's months added up, the five highest, unnamed ones as 'Contratto'", () => {
    const o = buildCostsOverview(
      [
        value(1, 100), value(2, 250),
        value(1, 300, { contractId: "c2", customerName: "B" }),
        value(1, 200, { contractId: "c3", customerName: "C" }),
        value(1, 150, { contractId: "c4", customerName: "D" }),
        value(1, 400, { contractId: "c5", customerName: undefined, areaName: undefined }),
        value(1, 50, { contractId: "c6", customerName: "F" }),
      ],
      [],
      2026,
      "COST",
      june30,
    );
    expect(o.topContracts).toEqual([
      { contractId: "c5", name: "Contratto", areaName: "", yearTotal: 400 },
      { contractId: "c1", name: "Ferri", areaName: "IT", yearTotal: 350 },
      { contractId: "c2", name: "B", areaName: "IT", yearTotal: 300 },
      { contractId: "c3", name: "C", areaName: "IT", yearTotal: 200 },
      { contractId: "c4", name: "D", areaName: "IT", yearTotal: 150 },
    ]);
  });

  it("labels the months in Italian, January to December", () => {
    const o = buildCostsOverview([], [], 2026, "COST", june30);
    expect(o.months.map((m) => m.label)).toEqual(["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"]);
  });
});

describe("budgetHeadline: exactly on the budget", () => {
  const e = (n: number) => `${n} €`;
  const now = new Date(2026, 10, 30);

  it("costs: a closed year that used the whole budget is in line", () => {
    expect(budgetHeadline({ toDate: 20000, yearForecast: 20000, budget: 20000 }, "COST", 2025, now, e)).toEqual({
      tone: "ok", lead: "Nel 2025 i contratti prevedevano 20000 € di costi: 0 € meno del budget.", detail: null,
    });
  });

  it("costs: the budget used up today is not over it", () => {
    expect(budgetHeadline({ toDate: 20000, yearForecast: 20000, budget: 20000 }, "COST", 2026, now, e)).toEqual({
      tone: "ok", lead: "Ti restano 0 € di budget per il 2026.", detail: null,
    });
  });

  it("costs: contracts that will use exactly what is left leave 0 free, still in line", () => {
    expect(budgetHeadline({ toDate: 8000, yearForecast: 20000, budget: 20000 }, "COST", 2026, now, e)).toEqual({
      tone: "ok",
      lead: "Ti restano 12000 € di budget per il 2026.",
      detail: "I contratti ne useranno altri 12000 € entro dicembre: 0 € sono liberi.",
    });
  });

  it("revenues: a closed year exactly on the target", () => {
    expect(budgetHeadline({ toDate: 50000, yearForecast: 50000, budget: 50000 }, "REVENUE", 2025, now, e)).toEqual({
      tone: "ok", lead: "Nel 2025 i contratti prevedevano 50000 € di ricavi: 0 € oltre l'obiettivo.", detail: null,
    });
  });

  it("revenues: the target reached today, to the euro", () => {
    expect(budgetHeadline({ toDate: 50000, yearForecast: 50000, budget: 50000 }, "REVENUE", 2026, now, e)).toEqual({
      tone: "ok", lead: "Le rate dei contratti fino a oggi raggiungono già l'obiettivo del 2026, con 0 € in più.", detail: null,
    });
  });

  it("revenues: contracts that cover the target exactly", () => {
    expect(budgetHeadline({ toDate: 30000, yearForecast: 50000, budget: 50000 }, "REVENUE", 2026, now, e)).toEqual({
      tone: "ok",
      lead: "Mancano 20000 € all'obiettivo del 2026.",
      detail: "I contratti con i clienti ne porteranno 20000 € entro dicembre: l'obiettivo è coperto.",
    });
  });
});

describe("costsCsv: the header", () => {
  it("names the columns on the first line", () => {
    expect(costsCsv([], 2026, "COST")).toBe("Mese;Controparte;Reparto;Categoria;Importo (IVA esclusa)");
  });
});

describe("costsCsv: only this year's rows of this category, and quotes inside a name", () => {
  it("leaves out another year and the other category", () => {
    const csv = costsCsv(
      [value(1, 10), value(1, 20, { year: 2025 }), value(1, 30, { category: "REVENUE" })],
      2026,
      "COST",
    );
    expect(csv.split("\r\n").slice(1)).toEqual(['01/2026;"Ferri";"IT";"";10,00']);
  });

  it("doubles a quote inside a cell, as Excel expects", () => {
    const csv = costsCsv([value(1, 10, { customerName: 'Bar "Da Mario"' })], 2026, "COST");
    expect(csv.split("\r\n")[1]).toBe('01/2026;"Bar ""Da Mario""";"IT";"";10,00');
  });
});
