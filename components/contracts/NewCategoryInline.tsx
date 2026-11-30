"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { useUpsertFinancialType } from "@/hooks/useUpsertFinancialType";
import { referenceQueryKeys } from "@/hooks/queries/reference.queryKeys";
import type { FinancialCategory } from "@/types";

interface NewCategoryInlineProps {
  /** Cost for a supplier's contract, revenue for a customer's. */
  readonly defaultKind: FinancialCategory;
  readonly onCreated: (id: string) => void;
}

/**
 * "+ Nuova categoria" right under the category field of the contract form,
 * so a missing category does not mean leaving the contract half written.
 * Not a form element of its own: it lives inside the contract form, so Enter adds the
 * category instead of submitting the contract.
 */
export function NewCategoryInline({ defaultKind, onCreated }: NewCategoryInlineProps) {
  const upsert = useUpsertFinancialType();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<FinancialCategory>(defaultKind);
  const inputId = useId();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => { setKind(defaultKind); setOpen(true); }}
        className="mt-1.5 inline-flex items-center gap-1 rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Nuova categoria
      </button>
    );
  }

  const trimmed = name.trim();
  const add = async () => {
    if (trimmed.length < 2 || upsert.isPending) return;
    try {
      const created = await upsert.mutateAsync({ payload: { name: trimmed, description: "", category: kind } });
      // The list first, then the choice: a select cannot show a value it has no option for.
      await queryClient.refetchQueries({ queryKey: referenceQueryKeys.financialTypes });
      toast.success(`Categoria "${trimmed}" creata`);
      onCreated(String(created.id));
      setName("");
      setOpen(false);
    } catch {
      toast.error("Creazione della categoria non riuscita: forse esiste già con questo nome");
    }
  };

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-border bg-muted/30 p-3">
      <label htmlFor={inputId} className="block text-sm font-medium text-foreground">Nome della nuova categoria</label>
      <Input
        id={inputId}
        value={name}
        autoFocus
        placeholder="Es. Software e licenze"
        maxLength={100}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); void add(); }
          if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        }}
      />
      <div role="radiogroup" aria-label="Tipo" className="inline-flex rounded-md border border-border bg-card p-0.5">
        {(["COST", "REVENUE"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`rounded px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {k === "COST" ? "Costo" : "Ricavo"}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={trimmed.length < 2 || upsert.isPending} onClick={() => void add()}>
          Aggiungi
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Annulla
        </Button>
      </div>
    </div>
  );
}
