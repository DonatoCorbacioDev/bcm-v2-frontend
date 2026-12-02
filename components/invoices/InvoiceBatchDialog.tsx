"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileWarning, Loader2, SkipForward, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, keepOpenOnOutsideClick } from "@/components/ui/dialog";
import { invoiceBatchService, type InvoiceBatchItem } from "@/services/invoiceBatch.service";
import { apiErrorMessage } from "@/lib/apiError";
import { formatMoney } from "@/lib/formatMoney";
import { homeQueryKeys } from "@/hooks/useHomeAttention";
import { contractsQueryKeys } from "@/hooks/queries/contracts.queryKeys";

const ACCEPTED = /\.(zip|xml|p7m)$/i;

/** The report, grouped by what the user has to do next: the IBAN warnings first. */
export function groupReport(items: readonly InvoiceBatchItem[]) {
  return {
    ibanChanged: items.filter((i) => i.status === "ASSIGNED" && i.ibanChanged),
    assigned: items.filter((i) => i.status === "ASSIGNED" && !i.ibanChanged),
    duplicates: items.filter((i) => i.status === "DUPLICATE"),
    toFix: items.filter((i) => i.status !== "ASSIGNED" && i.status !== "DUPLICATE"),
  };
}

interface InvoiceBatchDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/**
 * "Carica fatture": the month's supplier invoices at once (the Cassetto
 * fiscale's ZIP, or .xml / .p7m files), each put in its contract by BCM, then
 * a report of what went where and what is left to do by hand.
 */
export function InvoiceBatchDialog({ open, onOpenChange }: InvoiceBatchDialogProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: () => invoiceBatchService.upload(files),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: homeQueryKeys.attention });
      void queryClient.invalidateQueries({ queryKey: contractsQueryKeys.all });
    },
    onError: async (e) => setError(await apiErrorMessage(e, "Caricamento non riuscito, riprova")),
  });

  const choose = (list: FileList | null) => {
    if (!list) return;
    const chosen = Array.from(list);
    const wrong = chosen.filter((f) => !ACCEPTED.test(f.name));
    setError(wrong.length > 0 ? `Non sono fatture: ${wrong.map((f) => f.name).join(", ")}` : null);
    setFiles(chosen.filter((f) => ACCEPTED.test(f.name)));
  };

  const reset = () => {
    setFiles([]);
    setError(null);
    upload.reset();
    if (inputRef.current) inputRef.current.value = "";
  };

  // No DialogTrigger: Radix calls this only to close the dialog (Escape, the X). Never while the invoices are being sent.
  const close = () => {
    if (upload.isPending) return;
    reset();
    onOpenChange(false);
  };

  const report = upload.data ? groupReport(upload.data) : null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto" onInteractOutside={keepOpenOnOutsideClick}>
        <DialogHeader>
          <DialogTitle>Carica fatture</DialogTitle>
          <DialogDescription>
            Le fatture dei fornitori, anche tutte insieme: BCM mette ognuna nel contratto giusto.
          </DialogDescription>
        </DialogHeader>

        {report ? (
          <BatchReport report={report} total={upload.data?.length ?? 0} onMore={reset} onClose={close} />
        ) : (
          <div className="space-y-4">
            <label
              htmlFor={inputId}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files); }}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors focus-within:ring-2 focus-within:ring-ring ${
                dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
            >
              <Upload className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <span className="font-medium text-foreground">Trascina qui le fatture, o scegli i file</span>
              <span className="text-sm text-muted-foreground">
                Lo ZIP del cassetto fiscale, oppure file .xml o .p7m. Fino a 100 fatture alla volta.
              </span>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                multiple
                accept=".zip,.xml,.p7m"
                className="sr-only"
                onChange={(e) => choose(e.target.files)}
              />
            </label>

            {files.length > 0 && (
              <p className="text-sm text-foreground">
                {files.length === 1 ? `1 file scelto: ${files[0].name}` : `${files.length} file scelti`}
              </p>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={close} disabled={upload.isPending}>
                Annulla
              </Button>
              <Button type="button" onClick={() => { setError(null); upload.mutate(); }} disabled={files.length === 0 || upload.isPending}>
                {upload.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Carico e abbino…</>
                ) : (
                  "Carica"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function BatchReport({ report, total, onMore, onClose }: {
  readonly report: ReturnType<typeof groupReport>;
  readonly total: number;
  readonly onMore: () => void;
  readonly onClose: () => void;
}) {
  return (
    <div className="space-y-5" aria-live="polite">
      <p className="text-base font-medium text-foreground">{summaryLine(report, total)}</p>

      <Group title="IBAN cambiato: verifica prima di pagare" items={report.ibanChanged} tone="red" icon={AlertTriangle} />
      <Group title="Da sistemare" items={report.toFix} tone="amber" icon={FileWarning} />
      <Group title="Caricate e abbinate" items={report.assigned} tone="green" icon={CheckCircle2} />
      <Group title="Già caricate, saltate" items={report.duplicates} tone="muted" icon={SkipForward} />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onMore}>Carica altre</Button>
        <Button type="button" onClick={onClose}>Fatto</Button>
      </div>
    </div>
  );
}

/** "Tutte le 4 fatture sono nel loro contratto." or "3 caricate, 1 era già presente, 2 da sistemare." */
export function summaryLine(report: ReturnType<typeof groupReport>, total: number): string {
  const placed = report.assigned.length + report.ibanChanged.length;
  if (placed === total) {
    return placed === 1 ? "La fattura è nel suo contratto." : `Tutte le ${placed} fatture sono nel loro contratto.`;
  }
  const parts = [`${placed} ${placed === 1 ? "caricata" : "caricate"}`];
  const dup = report.duplicates.length;
  if (dup > 0) parts.push(dup === 1 ? "1 era già presente" : `${dup} erano già presenti`);
  if (report.toFix.length > 0) parts.push(`${report.toFix.length} da sistemare`);
  return `${parts.join(", ")}.`;
}

const TONES = {
  red: "text-[var(--status-red-fg)]",
  amber: "text-[var(--status-amber-fg)]",
  green: "text-[var(--status-green-fg)]",
  muted: "text-muted-foreground",
} as const;

function Group({ title, items, tone, icon: Icon }: {
  readonly title: string;
  readonly items: readonly InvoiceBatchItem[];
  readonly tone: keyof typeof TONES;
  readonly icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className={`flex items-center gap-2 text-sm font-semibold ${TONES[tone]}`}>
        <Icon className="h-4 w-4" aria-hidden />
        {title} ({items.length})
      </h3>
      <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
        {items.map((item, index) => (
          <li key={`${item.fileName}-${index}`} className="px-3 py-2 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-medium text-foreground">
                {item.supplierName ?? item.fileName}
                {item.invoiceNumber && <span className="font-normal text-muted-foreground"> · {item.invoiceNumber}</span>}
              </span>
              {item.taxableAmount != null && (
                <span className="tabular-nums text-muted-foreground">{formatMoney(item.taxableAmount)} + IVA</span>
              )}
            </div>
            {item.message && <p className="text-muted-foreground">{item.message}</p>}
            <ItemLink item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where to go next: the contract it went into, or the supplier to fix it from. */
function ItemLink({ item }: { readonly item: InvoiceBatchItem }) {
  const className = "text-sm font-medium text-primary underline-offset-4 hover:underline";
  if (item.contractId && item.status === "ASSIGNED") {
    return <Link href={`/contracts/${item.contractId}?tab=invoices`} className={className}>Apri {item.contractNumber}</Link>;
  }
  if (item.counterpartyId && (item.status === "AMBIGUOUS" || item.status === "NO_CONTRACT")) {
    return <Link href={`/counterparties/${item.counterpartyId}`} className={className}>Apri il fornitore</Link>;
  }
  if (item.status === "NO_CONTRACT" && !item.counterpartyId) {
    return <Link href="/counterparties" className={className}>Aggiungi il fornitore</Link>;
  }
  return null;
}
