"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useFinancialTypes } from "@/hooks/useFinancialTypes";
import { useUpsertFinancialType } from "@/hooks/useUpsertFinancialType";
import type { FinancialCategory } from "@/types";

/** The categories most small Italian companies use, ready in one click. */
export const SUGGESTED_CATEGORIES: readonly { name: string; category: FinancialCategory }[] = [
  { name: "Affitto", category: "COST" },
  { name: "Utenze", category: "COST" },
  { name: "Software e licenze", category: "COST" },
  { name: "Consulenze", category: "COST" },
  { name: "Manutenzione", category: "COST" },
  { name: "Assicurazioni", category: "COST" },
  { name: "Noleggi", category: "COST" },
  { name: "Telefonia e internet", category: "COST" },
  { name: "Canoni clienti", category: "REVENUE" },
  { name: "Servizi", category: "REVENUE" },
  { name: "Vendite", category: "REVENUE" },
];

/** Shown while the list is short: a new company should not have to invent its categories. */
const SHOW_BELOW = 8;

export function SuggestedCategories() {
  const { data: existing = [], isLoading } = useFinancialTypes();
  const upsert = useUpsertFinancialType();
  const [busy, setBusy] = useState(false);

  const taken = new Set(existing.map((ft) => ft.name.trim().toLocaleLowerCase("it")));
  const missing = SUGGESTED_CATEGORIES.filter((s) => !taken.has(s.name.toLocaleLowerCase("it")));
  if (isLoading || existing.length >= SHOW_BELOW || missing.length === 0) return null;

  const add = async (items: typeof missing) => {
    setBusy(true);
    let added = 0;
    try {
      // One at a time on purpose: the count of those added stays right when one fails, and the write budget is spared.
      for (const s of items) {
        await upsert.mutateAsync({ payload: { name: s.name, description: "", category: s.category } }); // NOSONAR
        added++;
      }
      toast.success(added === 1 ? `Categoria "${items[0].name}" aggiunta` : `${added} categorie aggiunte`);
    } catch {
      toast.error(added > 0 ? `${added} categorie aggiunte, le altre no: riprova` : "Aggiunta della categoria non riuscita");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="suggested-categories" className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="suggested-categories" className="text-base font-semibold text-foreground">Le categorie più usate</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Aggiungi quelle che ti servono con un clic, poi le scegli nei contratti. Puoi rinominarle o toglierle quando vuoi.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void add(missing)}>
          Aggiungile tutte
        </Button>
      </div>
      {(["COST", "REVENUE"] as const).map((kind) => {
        const items = missing.filter((s) => s.category === kind);
        if (items.length === 0) return null;
        return (
          <div key={kind} className="mt-4">
            <p className="mb-2 text-sm font-medium text-foreground">{kind === "COST" ? "Costi" : "Ricavi"}</p>
            <ul className="flex flex-wrap gap-2">
              {items.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void add([s])}
                    aria-label={`Aggiungi la categoria ${s.name}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
