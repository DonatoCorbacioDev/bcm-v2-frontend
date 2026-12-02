"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { countLabel } from "@/lib/countLabel";
import { RowActions } from "@/components/shared/RowActions";
import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useFinancialTypes } from "@/hooks/useFinancialTypes";
import { financialTypesService } from "@/services/financialTypes.service";
import { referenceQueryKeys } from "@/hooks/queries/reference.queryKeys";
import type { FinancialType } from "@/types";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TableSkeleton } from "@/components/ui/table-skeleton";

interface FinancialTypeTableProps {
  readonly onEditClick: (financialType: FinancialType) => void;
}

export default function FinancialTypeTable({ onEditClick }: FinancialTypeTableProps) {
  const { data: financialTypes = [], isLoading, isError } = useFinancialTypes();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    if (!searchQuery) return financialTypes;
    const q = searchQuery.toLowerCase();
    return financialTypes.filter(
      (ft) =>
        ft.name.toLowerCase().includes(q) ||
        ft.description.toLowerCase().includes(q)
    );
  }, [financialTypes, searchQuery]);

  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    financialType: FinancialType | null;
  }>({ open: false, financialType: null });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => financialTypesService.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: referenceQueryKeys.financialTypes });
      toast.success("Categoria eliminata");
      setDeleteDialog({ open: false, financialType: null });
    },
    onError: () => {
      toast.error("Eliminazione della categoria non riuscita");
    },
  });

  if (isLoading) return <TableSkeleton rows={5} columns={4} />;

  if (isError) {
    return (
      <div className="text-center py-8 text-destructive">
        Impossibile caricare le categorie. Riprova.
      </div>
    );
  }

  if (financialTypes.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nessuna categoria trovata
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex gap-2 md:gap-4 items-center flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="Cerca categorie..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-md"
          />
        </div>
        {searchQuery && (
          <Button variant="outline" size="sm" onClick={() => setSearchQuery("")} className="hidden sm:inline-flex">
            Pulisci
          </Button>
        )}
        <div className="text-xs md:text-sm text-muted-foreground">
          {countLabel(filtered.length, financialTypes.length, "categoria", "categorie")}
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          Nessuna categoria corrisponde alla ricerca
        </div>
      )}

      {/* Two groups, so a cost category and a revenue one never mix. */}
      {(["COST", "REVENUE"] as const).map((kind) => {
        const rows = filtered.filter((ft) => ft.category === kind).sort((a, b) => a.name.localeCompare(b.name, "it"));
        if (rows.length === 0) return null;
        const title = kind === "COST" ? "Costi" : "Ricavi";
        return (
          <section key={kind} aria-label={title} className="mb-6">
            <h2 className="mb-2 text-base font-semibold text-foreground">
              {title} <span className="font-normal text-muted-foreground">({rows.length})</span>
            </h2>
            <div className="relative bg-card rounded-lg border border-border overflow-x-auto">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-2/5 md:w-1/3">Nome</TableHead>
                    <TableHead className="hidden md:table-cell">Descrizione</TableHead>
                    <TableHead className="w-32">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((ft) => (
                    <TableRow key={ft.id}>
                      <TableCell className="text-sm font-medium">{ft.name}</TableCell>
                      <TableCell className="hidden md:table-cell max-w-md truncate text-sm text-muted-foreground">{ft.description || "—"}</TableCell>
                      <TableCell>
                        <RowActions name={ft.name} onEdit={() => onEditClick(ft)} onDelete={() => setDeleteDialog({ open: true, financialType: ft })} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        );
      })}

      <Dialog
        open={deleteDialog.open}
        onOpenChange={/* istanbul ignore next */ (open) => !deleteMutation.isPending && setDeleteDialog({ open, financialType: null })}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Elimina categoria</DialogTitle>
            <DialogDescription>
              Sei sicuro di voler eliminare{" "}
              <span className="font-semibold">{deleteDialog.financialType?.name}</span>? L&apos;operazione non può essere annullata.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialog({ open: false, financialType: null })}
              disabled={deleteMutation.isPending}
            >
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={/* istanbul ignore next */ () => deleteDialog.financialType && deleteMutation.mutate(deleteDialog.financialType.id)}
              disabled={deleteMutation.isPending}
            >
              {/* istanbul ignore next */deleteMutation.isPending ? "Eliminazione..." : "Elimina"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
