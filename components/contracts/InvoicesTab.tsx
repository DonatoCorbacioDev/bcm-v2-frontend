"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { AxiosError } from "axios";
import {
  Upload,
  Download,
  Trash2,
  Receipt,
  Loader2,
  Landmark,
  Pencil,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  keepOpenOnOutsideClick,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiError";
import { sepaPaymentsService, type SepaPaymentBatch } from "@/services/sepaPayments.service";
import { organizationService } from "@/services/organization.service";
import { organizationBankDetailsSchema } from "@/lib/validations/organization.schema";
import { paymentKind, paymentMethodLabel } from "@/lib/paymentMethod";
import { invoiceMatchingService } from "@/services/invoiceMatching.service";
import { MATCH_STATUS_CONFIG, PAYMENT_STATUS_CONFIG } from "@/lib/statusConfig";
import type { ElectronicInvoice } from "@/types";
import { IbanCheckDialog, type IbanCheckSupplier } from "@/components/contracts/IbanCheckDialog";
import { formatMoney, formatNumber } from "@/lib/formatMoney";

interface InvoicesTabProps {
  readonly contractId: string;
  readonly isAdmin: boolean;
  /** The contract's supplier, for the changed-IBAN check (its verified IBAN, masked). */
  readonly supplier?: IbanCheckSupplier | null;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatAmount(amount: number, currency: string) {
  return formatMoney(amount, { currency });
}

/** TipoDocumento of a credit note. */
const CREDIT_NOTE = "TD04";

/**
 * How the invoice compares with the instalment it is matched to, in words.
 * A difference is "da verificare", never an error: it can be an agreed
 * change, a variable fee or a mistake, and only a person can tell.
 */
function AmountDifferenceNote({ invoice }: { readonly invoice: ElectronicInvoice }) {
  const diff = invoice.amountDifference;
  if (diff == null || invoice.expectedAmount == null) return null;
  if (Math.abs(diff) < 0.005) {
    return <p className="text-xs text-muted-foreground">In linea con il previsto</p>;
  }
  const sign = diff > 0 ? "+" : "−";
  return (
    <p className="text-xs font-medium text-[var(--status-amber-fg)]" title={`Previsto ${formatAmount(invoice.expectedAmount, invoice.currency)}`}>
      Differenza {sign}{formatAmount(Math.abs(diff), invoice.currency)} da verificare
    </p>
  );
}

/** The amounts in the detail dialog: taxable and VAT when the XML has them, the total, what the contract expects. */
function amountFacts(invoice: ElectronicInvoice): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  if (invoice.taxableAmount != null) {
    facts.push({ label: "Imponibile", value: formatAmount(invoice.taxableAmount, invoice.currency) });
    if (invoice.vatAmount != null) {
      facts.push({ label: "IVA", value: formatAmount(invoice.vatAmount, invoice.currency) });
    }
  }
  facts.push({ label: "Importo totale", value: formatAmount(invoice.totalAmount, invoice.currency) });
  if (invoice.expectedAmount != null) {
    facts.push({ label: "Previsto dal contratto", value: formatAmount(invoice.expectedAmount, invoice.currency) });
  }
  return facts;
}

/**
 * The supplier column only on very wide screens: on a contract's page it is the
 * contract's own supplier, already in the title, and on a laptop the column
 * pushed the actions out of sight (sideways scrolling).
 */
const SUPPLIER_COLUMN = "hidden 2xl:table-cell";

export default function InvoicesTab({ contractId, isAdmin, supplier }: InvoicesTabProps) {
  const queryClient = useQueryClient();
  const [ibanCheckInvoice, setIbanCheckInvoice] = useState<ElectronicInvoice | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<ElectronicInvoice | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [paymentDetailsInvoice, setPaymentDetailsInvoice] = useState<ElectronicInvoice | null>(null);
  const [ibanInput, setIbanInput] = useState("");
  const [bicInput, setBicInput] = useState("");
  const [dueDateInput, setDueDateInput] = useState("");
  const [executionDateInput, setExecutionDateInput] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  // The account the organization pays from goes in every SEPA file. It is
  // asked here, the first time it is needed, not up front in Organizzazione.
  const [payerIbanInput, setPayerIbanInput] = useState("");
  const [payerIbanError, setPayerIbanError] = useState<string | null>(null);
  const { data: organization } = useQuery({
    queryKey: ["organization", "me"],
    queryFn: organizationService.getMine,
    enabled: isAdmin && selectedIds.length > 0,
  });
  const needsPayerIban = isAdmin && organization != null && !organization.iban;

  const { data: invoices, isLoading } = useQuery<ElectronicInvoice[]>({
    queryKey: ["invoices", contractId],
    queryFn: async () => {
      const res = await api.get(`/contracts/${contractId}/invoices`);
      return res.data;
    },
  });

  const { data: sepaPayments } = useQuery<SepaPaymentBatch[]>({
    queryKey: ["sepa-payments", contractId],
    queryFn: () => sepaPaymentsService.list(contractId),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post(`/contracts/${contractId}/invoices`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      toast.success("Fattura caricata");
    },
    onError: async (error: AxiosError<{ message?: string }>) => {
      if (error.response?.status === 409) {
        toast.error("Questa fattura è già stata caricata");
        return;
      }
      toast.error(await apiErrorMessage(error, "Caricamento della fattura non riuscito"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (invoiceId: string) => {
      await api.delete(`/contracts/${contractId}/invoices/${invoiceId}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      toast.success("Fattura eliminata");
    },
    onError: () => toast.error("Eliminazione della fattura non riuscita"),
  });

  const paymentDetailsMutation = useMutation({
    mutationFn: async (params: { invoiceId: string; supplierIban?: string; supplierBic?: string; paymentDueDate: string | null }) => {
      await api.patch(`/contracts/${contractId}/invoices/${params.invoiceId}/payment-details`, {
        supplierIban: params.supplierIban,
        supplierBic: params.supplierBic,
        paymentDueDate: params.paymentDueDate || null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      toast.success("Dati di pagamento aggiornati");
      setPaymentDetailsInvoice(null);
    },
    onError: async (error) => toast.error(await apiErrorMessage(error, "Aggiornamento dei dati di pagamento non riuscito")),
  });

  const confirmMatchMutation = useMutation({
    mutationFn: (invoiceId: string) => invoiceMatchingService.confirm(contractId, invoiceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      toast.success("Abbinamento confermato");
    },
    onError: () => toast.error("Conferma dell'abbinamento non riuscita"),
  });

  const rejectMatchMutation = useMutation({
    mutationFn: (invoiceId: string) => invoiceMatchingService.reject(contractId, invoiceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      toast.success("Abbinamento rifiutato");
    },
    onError: () => toast.error("Rifiuto dell'abbinamento non riuscito"),
  });

  const generateSepaMutation = useMutation({
    mutationFn: async (invoiceIds: string[]) => {
      if (needsPayerIban) {
        const parsed = organizationBankDetailsSchema.shape.iban.safeParse(payerIbanInput);
        if (!parsed.success || parsed.data === "") throw new Error("PAYER_IBAN_INVALID");
        const updated = await organizationService.update({ iban: parsed.data });
        queryClient.setQueryData(["organization", "me"], updated);
        setPayerIbanInput("");
      }
      return sepaPaymentsService.create(contractId, { invoiceIds, executionDate: executionDateInput });
    },
    onSuccess: ({ blob, fileName }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      void queryClient.invalidateQueries({ queryKey: ["invoices", contractId] });
      void queryClient.invalidateQueries({ queryKey: ["sepa-payments", contractId] });
      setSelectedIds([]);
      toast.success("Pagamento SEPA generato");
    },
    onError: async (error) => {
      if (error instanceof Error && error.message === "PAYER_IBAN_INVALID") {
        setPayerIbanError("Scrivi un IBAN valido, es. IT60X0542811101000000123456");
        return;
      }
      const message = await apiErrorMessage(error, "Generazione del pagamento SEPA non riuscita");
      // A responsabile cannot see or set the organization's account: say who can.
      toast.error(/IBAN configurato/.test(message)
        ? "Manca il conto da cui pagate: chiedi a un amministratore di prepararne uno, ti verrà chiesto al primo bonifico."
        : message);
    },
  });

  const handleDownloadSepaPayment = async (batch: SepaPaymentBatch) => {
    try {
      const blob = await sepaPaymentsService.download(contractId, batch.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = batch.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download del pagamento SEPA non riuscito");
    }
  };

  const toggleSelected = (invoice: ElectronicInvoice) => {
    setSelectedIds((prev) =>
      prev.includes(invoice.id) ? prev.filter((id) => id !== invoice.id) : [...prev, invoice.id]
    );
  };

  // The API returns supplierIban/supplierBic masked (e.g. "IT...3456"), never
  // the full value -- these inputs are "set a NEW value" fields, always
  // blank, not an editable copy of the current one (pre-filling with the
  // masked string would let someone save it back as if it were real).
  const openPaymentDetailsDialog = (invoice: ElectronicInvoice) => {
    setPaymentDetailsInvoice(invoice);
    setIbanInput("");
    setBicInput("");
    setDueDateInput(invoice.paymentDueDate ? invoice.paymentDueDate.slice(0, 10) : "");
  };

  const handleSavePaymentDetails = () => {
    /* istanbul ignore next -- Save button only renders while paymentDetailsInvoice is set */
    if (!paymentDetailsInvoice) return;
    // A blank IBAN is only an error the first time (nothing on record yet);
    // once one exists, leaving it blank just means "keep the current one".
    if (!ibanInput.trim() && !paymentDetailsInvoice.supplierIban) {
      toast.error("L'IBAN è obbligatorio");
      return;
    }
    paymentDetailsMutation.mutate({
      invoiceId: paymentDetailsInvoice.id,
      supplierIban: ibanInput.trim() || undefined,
      supplierBic: bicInput.trim() || undefined,
      paymentDueDate: dueDateInput || null,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared at once: choosing the same file again after a failure must upload it again.
    e.target.value = "";
    if (!file) return;
    // The XML, or the same XML signed (.xml.p7m, as it comes from the SdI or an accountant); any case.
    if (!/\.(xml|p7m)$/i.test(file.name)) {
      toast.error("Sono ammessi solo file XML FatturaPA, anche firmati (.p7m)");
      return;
    }
    uploadMutation.mutate(file);
  };

  const handleDownload = async (invoice: ElectronicInvoice) => {
    try {
      const res = await api.get(`/contracts/${contractId}/invoices/${invoice.id}/download`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = invoice.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download della fattura non riuscito");
    }
  };

  const handleRowClick = async (invoice: ElectronicInvoice) => {
    try {
      const res = await api.get<ElectronicInvoice>(`/contracts/${contractId}/invoices/${invoice.id}`);
      setSelectedInvoice(res.data);
      setDetailDialogOpen(true);
    } catch {
      toast.error("Caricamento dei dettagli della fattura non riuscito");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 bg-muted rounded animate-pulse" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 bg-muted rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xml,.p7m"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          variant="outline"
          onClick={/* istanbul ignore next */ () => fileInputRef.current?.click()}
          disabled={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Upload className="h-4 w-4 mr-2" />
          )}
          {uploadMutation.isPending ? "Caricamento..." : "Carica fattura"}
        </Button>
        <span className="text-xs text-muted-foreground">XML FatturaPA, anche firmato (.p7m)</span>
        {selectedIds.length > 0 && (
          // The transfer gets its own panel: date, paying account and button, together.
          <div className="mt-1 flex basis-full flex-wrap items-start gap-4 rounded-lg border border-border bg-muted/30 p-4">
            <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
              Data esecuzione
              <Input
                type="date"
                value={executionDateInput}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setExecutionDateInput(e.target.value)}
                className="w-auto"
              />
            </label>
            {needsPayerIban ? (
              <div className="w-full space-y-1 sm:w-auto">
                <label htmlFor="payer-iban" className="block text-sm font-medium text-foreground">
                  Da quale conto paghi?
                </label>
                <Input
                  id="payer-iban"
                  value={payerIbanInput}
                  placeholder="es. IT60 X054 2811 1010 0000 0123 456"
                  autoComplete="off"
                  aria-invalid={payerIbanError != null}
                  aria-describedby={payerIbanError ? "payer-iban-error" : undefined}
                  onChange={(e) => { setPayerIbanInput(e.target.value); setPayerIbanError(null); }}
                  className="font-mono sm:w-[26rem]"
                />
                {payerIbanError
                  ? <p id="payer-iban-error" className="text-sm text-destructive">{payerIbanError}</p>
                  : <p className="text-xs text-muted-foreground">Il tuo IBAN: lo ricordiamo per le prossime volte.</p>}
              </div>
            ) : (
              isAdmin && organization?.iban && (
                <span className="text-sm text-muted-foreground">
                  Dal conto <span className="font-mono">{organization.iban}</span>{" "}
                  <Link href="/organization#conto-bonifici" className="font-medium text-primary underline-offset-4 hover:underline">Cambia</Link>
                </span>
              )
            )}
            <Button
              onClick={() => generateSepaMutation.mutate(selectedIds)}
              disabled={generateSepaMutation.isPending || !executionDateInput || (needsPayerIban && payerIbanInput.trim() === "")}
              className="sm:mt-6"
            >
              {generateSepaMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Landmark className="h-4 w-4 mr-2" />
              )}
              Genera pagamento SEPA ({selectedIds.length})
            </Button>
          </div>
        )}
      </div>

      {/* Invoice list */}
      {!invoices || invoices.length === 0 ? (
        <div className="text-center py-12">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-muted">
              <Receipt className="h-8 w-8 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Nessuna fattura
          </h2>
          <p className="text-sm text-muted-foreground">
            Carica un XML FatturaPA per allegarlo a questo contratto.
          </p>
        </div>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-3 w-10">
                  <span className="sr-only">Seleziona</span>
                </th>
                {["Fattura", "Fornitore", "Imponibile", "Abbinamento", "Pagamento", "Azioni"].map((h) => (
                  <th
                    key={h}
                    className={`px-3 py-3 text-left text-[13px] font-medium text-muted-foreground${
                      h === "Fornitore" ? ` ${SUPPLIER_COLUMN}` : ""
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-card divide-y divide-border">
              {invoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="hover:bg-accent cursor-pointer"
                  onClick={() => handleRowClick(invoice)}
                >
                  <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.includes(invoice.id)}
                      disabled={!invoice.supplierIban || invoice.sepaBatchId != null || invoice.ibanChanged === true
                        || paymentKind(invoice.paymentMethod) !== "TRANSFER"}
                      onCheckedChange={() => toggleSelected(invoice)}
                      aria-label={`Seleziona fattura ${invoice.fileName}`}
                    />
                  </td>
                  {/* Number, date and file in one cell: nine separate columns
                      made the table scroll sideways even on a laptop. */}
                  <td className="px-3 py-3 text-sm text-foreground">
                    <div className="flex items-start gap-2">
                      <Receipt className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleRowClick(invoice);
                          }}
                          className="font-medium text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          {invoice.invoiceNumber || invoice.fileName}
                        </button>
                        {invoice.documentType === CREDIT_NOTE && (
                          <Badge variant="secondary" className="ml-2 align-middle">Nota di credito</Badge>
                        )}
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(invoice.invoiceDate).toLocaleDateString("it-IT", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground flex gap-1">
                          <span className="truncate max-w-[160px]" title={invoice.fileName}>
                            {invoice.fileName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">{formatBytes(invoice.fileSize)}</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`px-3 py-3 text-sm text-foreground min-w-[140px] ${SUPPLIER_COLUMN}`}>
                    {invoice.supplierName}
                  </td>
                  {/* Contract amounts are IVA esclusa, so the taxable amount is
                      the one that means something here; the total is the
                      amount actually paid. */}
                  <td className="px-3 py-3 text-sm whitespace-nowrap">
                    <p className="font-bold text-foreground">
                      {formatAmount(invoice.taxableAmount ?? invoice.totalAmount, invoice.currency)}
                    </p>
                    {invoice.taxableAmount != null && (
                      <p className="text-xs text-muted-foreground">
                        Totale {formatAmount(invoice.totalAmount, invoice.currency)} IVA inclusa
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="space-y-1"><div className="flex items-center gap-1.5">
                      <Badge variant={(MATCH_STATUS_CONFIG[invoice.matchStatus] ?? MATCH_STATUS_CONFIG.UNMATCHED).variant}>
                        {(MATCH_STATUS_CONFIG[invoice.matchStatus] ?? MATCH_STATUS_CONFIG.UNMATCHED).label}
                        {invoice.matchStatus === "SUGGESTED" && invoice.matchConfidence != null
                          ? ` · ${Math.round(invoice.matchConfidence * 100)}%`
                          : null}
                      </Badge>
                      {/* Admin or the responsabile of this contract: only they reach it. */}
                      {invoice.matchStatus === "SUGGESTED" && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => confirmMatchMutation.mutate(invoice.id)}
                            disabled={confirmMatchMutation.isPending}
                            title="Conferma abbinamento"
                            aria-label="Conferma abbinamento"
                            className="text-[var(--status-green-fg)] hover:text-[var(--status-green-fg)]"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => rejectMatchMutation.mutate(invoice.id)}
                            disabled={rejectMatchMutation.isPending}
                            title="Rifiuta abbinamento"
                            aria-label="Rifiuta abbinamento"
                            className="text-destructive hover:text-destructive"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                    <AmountDifferenceNote invoice={invoice} />
                    </div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    {(() => {
                      if (invoice.sepaBatchId != null) {
                        return <Badge variant={PAYMENT_STATUS_CONFIG.PAID.variant}>{PAYMENT_STATUS_CONFIG.PAID.label}</Badge>;
                      }
                      // Not a transfer: BCM doesn't pay it. With RiBa or a direct
                      // debit the supplier collects it, and a SEPA transfer on
                      // top would pay it twice; card, cash and the like are paid
                      // outside BCM.
                      const kind = paymentKind(invoice.paymentMethod);
                      if (kind !== "TRANSFER") {
                        const due = invoice.paymentDueDate
                          ? ` · scadenza ${new Date(invoice.paymentDueDate).toLocaleDateString("it-IT")}`
                          : "";
                        return (
                          <div>
                            <Badge variant="outline">
                              {kind === "COLLECTED_BY_SUPPLIER"
                                ? `${capitalize(paymentMethodLabel(invoice.paymentMethod))}: incassa il fornitore`
                                : `Si paga fuori da BCM (${paymentMethodLabel(invoice.paymentMethod)})`}
                            </Badge>
                            <p className="mt-1 text-xs text-muted-foreground whitespace-normal max-w-48">
                              {kind === "COLLECTED_BY_SUPPLIER" ? `Nessun bonifico da fare${due}.` : `Non va nel pagamento SEPA${due}.`}
                            </p>
                          </div>
                        );
                      }
                      // Before "ready": an invoice asking for a new bank account is
                      // the classic supplier-fraud scenario, never ready to pay.
                      if (invoice.ibanChanged) {
                        // No verified IBAN yet: the alert is that this supplier's invoices disagree.
                        const alert = supplier?.verifiedIban ? PAYMENT_STATUS_CONFIG.IBAN_CHANGED : PAYMENT_STATUS_CONFIG.IBAN_CONFLICT;
                        return (
                          <div>
                            <Badge variant={alert.variant}>{alert.label}</Badge>
                            <p className="mt-1 text-xs text-muted-foreground whitespace-normal max-w-52">
                              In fattura <span className="font-mono">{invoice.supplierIban ?? "—"}</span>, verificato{" "}
                              <span className="font-mono">{supplier?.verifiedIban ?? "nessuno"}</span>.
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="mt-1.5 border-[var(--status-red-fg)]/40 text-[var(--status-red-fg)] hover:bg-[var(--status-red-bg)]"
                              onClick={() => setIbanCheckInvoice(invoice)}
                            >
                              Verifica IBAN
                            </Button>
                          </div>
                        );
                      }
                      if (invoice.supplierIban) {
                        return <Badge variant={PAYMENT_STATUS_CONFIG.READY.variant}>{PAYMENT_STATUS_CONFIG.READY.label}</Badge>;
                      }
                      return (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-[var(--status-amber-fg)]/40 text-[var(--status-amber-fg)] hover:bg-[var(--status-amber-bg)]"
                          onClick={() => openPaymentDetailsDialog(invoice)}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1.5" />
                          IBAN mancante
                        </Button>
                      );
                    })()}
                  </td>
                  <td
                    className="px-3 py-3 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownload(invoice)}
                        title="Scarica fattura"
                        aria-label="Scarica fattura"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      {invoice.sepaBatchId == null && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openPaymentDetailsDialog(invoice)}
                          title="Modifica dati di pagamento"
                          aria-label="Modifica dati di pagamento"
                        >
                          <Landmark className="h-4 w-4" />
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteMutation.mutate(invoice.id)}
                          disabled={deleteMutation.isPending}
                          title="Elimina fattura"
                          aria-label="Elimina fattura"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SEPA payments history */}
      {sepaPayments && sepaPayments.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">
            Pagamenti SEPA generati
          </h3>
          <div className="relative overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-muted">
                <tr>
                  {["File", "Data esecuzione", "Importo", "N. fatture", "Generato il", "Azioni"].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-2 text-left text-[13px] font-medium text-muted-foreground"
                    >
                      {h === "Azioni" ? <span className="sr-only">{h}</span> : h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-card divide-y divide-border">
                {sepaPayments.map((batch) => (
                  <tr key={batch.id} className="hover:bg-accent">
                    <td className="px-4 py-2 text-foreground whitespace-nowrap">{batch.fileName}</td>
                    <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                      {new Date(batch.executionDate).toLocaleDateString("it-IT")}
                    </td>
                    <td className="px-4 py-2 font-medium text-foreground whitespace-nowrap">
                      {formatAmount(batch.totalAmount, batch.currency)}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                      {batch.numberOfTransactions}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                      {new Date(batch.createdAt).toLocaleDateString("it-IT")}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadSepaPayment(batch)}
                        title="Scarica di nuovo"
                        aria-label="Scarica di nuovo"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dettaglio fattura</DialogTitle>
            <DialogDescription>
              {selectedInvoice?.fileName}
            </DialogDescription>
          </DialogHeader>

          {selectedInvoice && (
            <div className="space-y-6">
              {/* Supplier info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: "Fornitore", value: selectedInvoice.supplierName },
                  { label: "Partita IVA", value: selectedInvoice.supplierVatNumber },
                  { label: "Tipo documento", value: selectedInvoice.documentType },
                  { label: "Numero fattura", value: selectedInvoice.invoiceNumber },
                  {
                    label: "Data fattura",
                    value: new Date(selectedInvoice.invoiceDate).toLocaleDateString("it-IT", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    }),
                  },
                  ...amountFacts(selectedInvoice),
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="text-xs text-muted-foreground font-medium">
                      {label}
                    </p>
                    <p className="text-sm font-medium text-foreground mt-0.5">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Line items */}
              {selectedInvoice.lineItems && selectedInvoice.lineItems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">
                    Voci di dettaglio
                  </h3>
                  <div className="relative overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-sm">
                      <thead className="bg-muted">
                        <tr>
                          {["#", "Descrizione", "Qtà", "UM", "Prezzo unitario", "Totale", "IVA %"].map((h) => (
                            <th
                              key={h}
                              className="px-3 py-2 text-left text-[13px] font-medium text-muted-foreground"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-card divide-y divide-border">
                        {selectedInvoice.lineItems.map((item) => (
                          <tr key={item.lineNumber} className="hover:bg-accent">
                            <td className="px-3 py-2 text-muted-foreground">
                              {item.lineNumber}
                            </td>
                            <td className="px-3 py-2 text-foreground max-w-[200px]">
                              {item.description}
                            </td>
                            <td className="px-3 py-2 text-foreground whitespace-nowrap">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                              {item.unitOfMeasure}
                            </td>
                            <td className="px-3 py-2 text-foreground whitespace-nowrap">
                              {formatNumber(item.unitPrice)}
                            </td>
                            <td className="px-3 py-2 font-medium text-foreground whitespace-nowrap">
                              {formatNumber(item.totalPrice)}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                              {item.vatRate}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment details edit Dialog */}
      <Dialog
        open={paymentDetailsInvoice !== null}
        // No DialogTrigger: Radix calls this only to close the dialog (Escape, the X).
        onOpenChange={() => setPaymentDetailsInvoice(null)}
      >
        <DialogContent onInteractOutside={keepOpenOnOutsideClick}>
          <DialogHeader>
            <DialogTitle>Dati di pagamento fornitore</DialogTitle>
            <DialogDescription>
              IBAN, BIC e scadenza da usare per generare un pagamento SEPA per questa fattura.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">IBAN attuale</span>
                <span className="font-mono">{paymentDetailsInvoice?.supplierIban ?? "Nessuno"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">BIC attuale</span>
                <span className="font-mono">{paymentDetailsInvoice?.supplierBic ?? "Nessuno"}</span>
              </div>
            </div>
            <div>
              <label htmlFor="supplier-iban" className="block text-sm font-medium mb-2">
                Nuovo IBAN{!paymentDetailsInvoice?.supplierIban && " *"}
              </label>
              <Input
                id="supplier-iban"
                value={ibanInput}
                onChange={(e) => setIbanInput(e.target.value)}
                placeholder="es. IT60X0542811101000000123456"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Lascia vuoto per non modificare quello attuale.
              </p>
            </div>
            <div>
              <label htmlFor="supplier-bic" className="block text-sm font-medium mb-2">
                Nuovo BIC / SWIFT
              </label>
              <Input
                id="supplier-bic"
                value={bicInput}
                onChange={(e) => setBicInput(e.target.value)}
                placeholder="es. UNCRITMMXXX"
              />
            </div>
            <div>
              <label htmlFor="payment-due-date" className="block text-sm font-medium mb-2">
                Scadenza pagamento
              </label>
              <Input
                id="payment-due-date"
                type="date"
                value={dueDateInput}
                onChange={(e) => setDueDateInput(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDetailsInvoice(null)}>
              Annulla
            </Button>
            <Button onClick={handleSavePaymentDetails} disabled={paymentDetailsMutation.isPending}>
              {paymentDetailsMutation.isPending ? "Salvataggio..." : "Salva"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <IbanCheckDialog
        open={ibanCheckInvoice != null}
        onOpenChange={() => setIbanCheckInvoice(null)}
        invoiceNumber={ibanCheckInvoice?.invoiceNumber}
        invoiceIban={ibanCheckInvoice?.supplierIban}
        supplier={supplier}
        isAdmin={isAdmin}
      />
    </div>
  );
}
