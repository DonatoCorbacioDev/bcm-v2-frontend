"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { vatRateFromInvoices, withVat } from "@/lib/vatRate";
import { useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useContract } from "@/hooks/useContract";
import { isUuid } from "@/lib/ids";
import { useAuthStore } from "@/store/authStore";
import { contractsService } from "@/services/contracts.service";
import { contractWorkflowService } from "@/services/contractWorkflow.service";
import { contractsQueryKeys } from "@/hooks/queries/contracts.queryKeys";
import Link from "next/link";
import { Loader2, ArrowLeft, Pencil, Trash2, DollarSign, History, FileText, Receipt, Send, CheckCircle2, XCircle, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  keepOpenOnOutsideClick,
} from "@/components/ui/dialog";
import ContractForm from "@/components/contracts/ContractForm";
import DocumentsTab from "@/components/contracts/DocumentsTab";
import InvoicesTab from "@/components/contracts/InvoicesTab";
import api from "@/lib/api";
import { BILLING_FREQUENCY_LABELS, CONTRACT_STATUS_LABELS, getContractStatusVariant, WORKFLOW_STAGE_CONFIG } from "@/lib/statusConfig";
import { ExpiringSoonBadge } from "@/components/contracts/ExpiringSoonBadge";
import { NextActionCard } from "@/components/contracts/NextActionCard";
import { SHOW_APPROVAL_WORKFLOW, SHOW_TERMS_READING } from "@/lib/featureFlags";
import { IbanCheckDialog, type IbanCheckSupplier } from "@/components/contracts/IbanCheckDialog";
import { ContractTimeline } from "@/components/contracts/ContractTimeline";
import { AddToCalendarMenu } from "@/components/calendar/AddToCalendarMenu";
import { CancellationLetterDialog, MarkCancellationSentDialog } from "@/components/contracts/CancellationDialogs";
import { apiErrorMessage } from "@/lib/apiError";
import { homeQueryKeys } from "@/hooks/useHomeAttention";
import type { Contract, FinancialValue, ContractHistory, ContractWorkflowEvent, ElectronicInvoice } from "@/types";
import { formatMoney } from "@/lib/formatMoney";

/** The contract's supplier as the changed-IBAN check needs it (verified IBAN masked by the API). */
function supplierForIbanCheck(contract: Contract): IbanCheckSupplier | null {
  if (!contract.counterparty) return null;
  return { id: contract.counterpartyId, name: contract.counterparty.name, verifiedIban: contract.counterparty.verifiedIban };
}

const FINANCIAL_VALUE_SOURCE_LABELS: Record<string, string> = {
  MANUAL: "Manuale",
  GENERATED: "Generato",
};

const WORKFLOW_ACTION_LABELS: Record<string, string> = {
  SUBMIT: "Inviato in revisione",
  APPROVE: "Approvato",
  REJECT: "Rifiutato",
};

type Tab = "documents" | "financials" | "history" | "invoices";
const TABS: ReadonlySet<string> = new Set<Tab>(["documents", "financials", "history", "invoices"]);

/** "17 marzo 2026", from the API's ISO date, without a time-zone shift. */
function longDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

function renewalLabel(months: number | null | undefined): string {
  if (!months) return "Tacito, durata non indicata";
  const unit = months === 1 ? "mese" : "mesi";
  return `Tacito, per ${months} ${unit}`;
}

/** The renewal as written in the contract's details: tacit (and for how long), none, or not given. */
function autoRenewLabel(contract: Contract): string {
  if (contract.autoRenew === true) return renewalLabel(contract.renewalMonths);
  return contract.autoRenew === false ? "Non si rinnova" : "Non indicato";
}

/** "Rigenera importi previsti", for an admin, on a contract that has what the amounts are generated from. */
function RegenerateButton({ shown, pending, onClick }: Readonly<{ shown: boolean; pending: boolean; onClick: () => void }>) {
  if (!shown) return null;
  return (
    <div className="flex justify-end mb-4">
      <Button variant="outline" size="sm" onClick={onClick} disabled={pending}>
        {pending ? "Rigenerazione..." : "Rigenera importi previsti"}
      </Button>
    </div>
  );
}

/** Whether the approval stage is shown: past the draft, and only "in review" while the workflow is switched off. */
function showsStageBadge(stage: Contract["workflowStage"]): stage is NonNullable<Contract["workflowStage"]> {
  if (!stage || stage === "DRAFT") return false;
  return SHOW_APPROVAL_WORKFLOW || stage === "IN_REVIEW";
}

/** The tab an arrow, Home or End key moves to (the WAI-ARIA tabs pattern), or null for any other key. */
function tabAfterKey(ids: readonly Tab[], active: Tab, key: string): Tab | null {
  const current = ids.indexOf(active);
  const targets: Record<string, number> = {
    ArrowRight: (current + 1) % ids.length,
    ArrowLeft: (current - 1 + ids.length) % ids.length,
    Home: 0,
    End: ids.length - 1,
  };
  return key in targets ? ids[targets[key]] : null;
}

/** Whether the contract has what the expected amounts are generated from: a category, a yearly value and a frequency. */
function hasAmountTerms(contract: Contract | undefined): boolean {
  return Boolean(contract?.financialTypeId && contract?.annualValue && contract?.billingFrequency);
}

/** The tab the page opens on: the one a link asks for (?tab=invoices), else the invoices. */
function initialTab(requested: string | null): Tab {
  return requested && TABS.has(requested) ? (requested as Tab) : "invoices";
}

/**
 * Four eyes (backend ContractWorkflowService): an approver who is not an
 * admin can't decide on a contract assigned to them or submitted by them.
 */
function leftToAnotherApprover(
  isAdmin: boolean,
  user: { managerId?: string | null; username?: string } | null | undefined,
  contract: Contract | undefined,
  lastSubmitter: string | undefined,
): boolean {
  if (isAdmin || !contract) return false;
  const assignedToThem = Boolean(user?.managerId) && user?.managerId === contract.managerId;
  const submittedByThem = lastSubmitter !== undefined && lastSubmitter === user?.username;
  return assignedToThem || submittedByThem;
}

/**
 * The totals of the expected amounts, only for what the contract has: a
 * supplier contract has no revenue, and a "margin" of minus its costs said
 * nothing true.
 */
function amountTotals(rows: readonly FinancialValue[]): { label: string; value: number }[] {
  const sum = (category: string) =>
    rows.filter((fv) => fv.category === category).reduce((total, fv) => total + (fv.financialAmount || 0), 0);
  const revenue = sum("REVENUE");
  const cost = sum("COST");
  const totals: { label: string; value: number }[] = [];
  if (revenue > 0) totals.push({ label: "Totale ricavi", value: revenue });
  if (cost > 0) totals.push({ label: "Totale costi", value: cost });
  if (revenue > 0 && cost > 0) totals.push({ label: "Margine netto", value: revenue - cost });
  return totals;
}

/** The supplier invoice matched (or suggested) for a month's instalment, or why there is none. */
function InstalmentInvoice({ invoice, missing }: Readonly<{ invoice: ElectronicInvoice | undefined; missing: boolean }>) {
  if (invoice) {
    const confirmed = invoice.matchStatus === "CONFIRMED";
    return (
      <span className="inline-flex items-center gap-2">
        <span className="font-medium text-foreground">{invoice.invoiceNumber ?? "Fattura"}</span>
        <Badge variant={confirmed ? "success" : "warning"} className="text-xs">
          {confirmed ? "Abbinata" : "Da confermare"}
        </Badge>
      </span>
    );
  }
  return <span className="text-muted-foreground">{missing ? "Nessuna fattura" : "—"}</span>;
}

function documentHint(hasDocuments: boolean, canReadTerms: boolean): string {
  if (!hasDocuments) return " Indicalo modificando il contratto.";
  return canReadTerms
    ? " Il contratto ha un documento: BCM può leggere rinnovo e preavviso dal PDF e proporteli da confermare."
    : " Il contratto ha un documento: aprilo per controllare rinnovo e preavviso.";
}

/**
 * Under the period, when there is no notice deadline to show: why not, and
 * what to do about it (nothing, set the notice, or check the document).
 */
function RenewalNote({ autoRenew, hasNoticeDeadline, hasDocuments, canReadTerms, onOpenDocuments }: Readonly<{
  autoRenew: boolean | null | undefined;
  hasNoticeDeadline: boolean;
  hasDocuments: boolean;
  /** BCM can read renewal and notice from the PDF (the terms reading is switched on). */
  canReadTerms: boolean;
  onOpenDocuments: () => void;
}>) {
  if (autoRenew === true) {
    return hasNoticeDeadline ? null : (
      <p className="text-sm text-muted-foreground">
        Si rinnova da solo: indica il preavviso nel contratto e BCM calcola l&apos;ultimo giorno per disdire.
      </p>
    );
  }
  if (autoRenew === false) {
    return (
      <p className="text-sm text-muted-foreground">
        Non si rinnova da solo: alla scadenza finisce, non c&apos;è niente da disdire.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Non è indicato se si rinnova da solo, quindi BCM non può calcolare l&apos;ultimo giorno per disdire.
        {documentHint(hasDocuments, canReadTerms)}
      </p>
      {hasDocuments && (
        <Button variant="outline" size="sm" onClick={onOpenDocuments}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          {canReadTerms ? "Leggi rinnovo e scadenze dal PDF" : "Apri i documenti"}
        </Button>
      )}
    </div>
  );
}

export default function ContractDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const contractId = String(params.id);
  // An address that isn't a contract id can't be found: ask the server nothing.
  const validId = isUuid(contractId);

  const { user } = useAuthStore();
  const isAdmin = user?.role === "ADMIN";

  const { data: contract, isLoading, isError } = useContract(validId ? contractId : "");
  // Deep link from the home page (?tab=invoices) opens that tab first.
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>(() => initialTab(searchParams.get("tab")));
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [ibanCheckInvoice, setIbanCheckInvoice] = useState<ElectronicInvoice | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [prefilledContract, setPrefilledContract] = useState<Contract | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectComment, setRejectComment] = useState("");
  // Set by the period card's "Leggi rinnovo e scadenze dal PDF": the documents tab starts the reading.
  const [readTermsOnOpen, setReadTermsOnOpen] = useState(false);

  const canApprove = isAdmin || Boolean(user?.canApproveContracts);
  const isOwnContract = isAdmin || (contract && user?.managerId === contract.managerId);

  const { data: workflowEvents } = useQuery<ContractWorkflowEvent[]>({
    queryKey: ["contract-workflow-events", contractId],
    queryFn: () => contractWorkflowService.getEvents(contractId),
    enabled: validId,
  });

  const lastSubmitter = workflowEvents?.findLast((e) => e.action === "SUBMIT")?.actorUsername;
  const needsAnotherApprover = leftToAnotherApprover(isAdmin, user, contract, lastSubmitter);

  const invalidateWorkflow = () => {
    void queryClient.invalidateQueries({ queryKey: contractsQueryKeys.detail(contractId) });
    void queryClient.invalidateQueries({ queryKey: ["contract-workflow-events", contractId] });
  };

  // From the home page's "Prepara la disdetta" (?action=disdetta): the letter opens at once.
  const [letterOpen, setLetterOpen] = useState(() => searchParams.get("action") === "disdetta");
  const [markSentOpen, setMarkSentOpen] = useState(false);

  // "Segna disdetta inviata": the tacit renewal off, through the ordinary
  // contract update (same version check, same history entry). The notice
  // alerts stop; the end-date alert stays.
  const markCancellationSentMutation = useMutation({
    mutationFn: (c: Contract) => contractsService.update(c.id, {
      counterpartyId: c.counterpartyId,
      contractNumber: c.contractNumber,
      wbsCode: c.wbsCode ?? undefined,
      projectName: c.projectName ?? undefined,
      startDate: c.startDate,
      endDate: c.endDate,
      status: c.status,
      areaId: c.areaId,
      managerId: c.managerId,
      financialTypeId: c.financialTypeId,
      annualValue: c.annualValue,
      billingFrequency: c.billingFrequency,
      autoRenew: false,
      noticeDays: c.noticeDays,
      renewalMonths: c.renewalMonths,
      version: c.version,
    }),
    onSuccess: () => {
      setMarkSentOpen(false);
      toast.success("Disdetta segnata: il contratto non si rinnoverà. Resta l'avviso di scadenza.");
      void queryClient.invalidateQueries({ queryKey: contractsQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["contract-history", "by-contract", contractId] });
      void queryClient.invalidateQueries({ queryKey: homeQueryKeys.attention });
    },
    onError: async (error) => toast.error(await apiErrorMessage(error, "Salvataggio non riuscito: riprova")),
  });

  const submitMutation = useMutation({
    mutationFn: () => contractWorkflowService.submit(contractId),
    onSuccess: () => {
      toast.success("Contratto inviato in revisione");
      invalidateWorkflow();
    },
    onError: () => toast.error("Invio in revisione non riuscito"),
  });

  const approveMutation = useMutation({
    mutationFn: () => contractWorkflowService.approve(contractId),
    onSuccess: () => {
      toast.success("Contratto approvato e attivato");
      invalidateWorkflow();
    },
    onError: () => toast.error("Approvazione non riuscita"),
  });

  const rejectMutation = useMutation({
    mutationFn: (comment: string) => contractWorkflowService.reject(contractId, comment),
    onSuccess: () => {
      toast.success("Contratto rifiutato e rimandato in bozza");
      setRejectDialogOpen(false);
      setRejectComment("");
      invalidateWorkflow();
    },
    onError: () => toast.error("Rifiuto non riuscito"),
  });

  const handleRejectConfirm = () => {
    if (rejectComment.trim()) rejectMutation.mutate(rejectComment.trim());
  };

  const { data: financialValues, isLoading: isLoadingFinancials } = useQuery<FinancialValue[]>({
    queryKey: ["financial-values", "by-contract", contractId],
    queryFn: async () => {
      const response = await api.get(`/financial-values/by-contract/${contractId}`);
      return response.data;
    },
    enabled: validId,
  });

  const regenerateFinancialValuesMutation = useMutation({
    mutationFn: () => contractsService.generateFinancialValues(contractId),
    onSuccess: (result) => {
      toast.success(
        `${result.created} creati, ${result.regenerated} rigenerati, ${result.skippedManual} saltati (manuali)`
      );
      void queryClient.invalidateQueries({ queryKey: ["financial-values", "by-contract", contractId] });
    },
    onError: () => toast.error("Rigenerazione degli importi previsti non riuscita"),
  });

  // Same query as the invoices tab (shared cache): the next-action card must
  // see a changed IBAN or an invoice to match, as the home page does.
  const { data: invoices } = useQuery<ElectronicInvoice[]>({
    queryKey: ["invoices", contractId],
    queryFn: async () => {
      const res = await api.get(`/contracts/${contractId}/invoices`);
      return res.data;
    },
    enabled: validId,
  });
  // The rate the supplier really charges, read from its invoices: never typed.
  const vatRate = vatRateFromInvoices(invoices);

  // Same query as the documents tab (shared cache), for the count on its tab.
  const { data: documents } = useQuery<{ id: string }[]>({
    queryKey: ["documents", contractId],
    queryFn: async () => {
      const res = await api.get(`/contracts/${contractId}/documents`);
      return res.data;
    },
    enabled: validId,
  });

  const { data: contractHistory, isLoading: isLoadingHistory } = useQuery<ContractHistory[]>({
    queryKey: ["contract-history", "by-contract", contractId],
    queryFn: async () => {
      const response = await api.get(`/contract-history/contract/${contractId}`);
      return response.data;
    },
    enabled: validId,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await contractsService.delete(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: contractsQueryKeys.all });
      toast.success("Contratto eliminato");
      router.push("/contracts");
    },
    onError: () => {
      toast.error("Eliminazione del contratto non riuscita");
      setDeleteDialogOpen(false);
    },
  });

  const handleDeleteConfirm = () => {
    if (contractId) deleteMutation.mutate(contractId);
  };

  const handleEditSuccess = () => {
    setEditDialogOpen(false);
    setPrefilledContract(null);
    void queryClient.invalidateQueries({ queryKey: ["contracts", contractId] });
    void queryClient.invalidateQueries({ queryKey: ["contract-history", "by-contract", contractId] });
  };

  const handleApplyAnalysis = (detected: Partial<Contract>) => {
    if (!contract) return;
    setPrefilledContract({ ...contract, ...detected });
    setEditDialogOpen(true);
  };

  // In order of use: the invoices first (checked every month, and what the
  // contract is checked against), then the documents, the expected amounts
  // and the history. Each says how many it holds, so none is opened in vain.
  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "invoices", label: "Fatture", icon: <Receipt className="h-4 w-4" />, count: invoices?.length },
    { id: "documents", label: "Documenti", icon: <FileText className="h-4 w-4" />, count: documents?.length },
    { id: "financials", label: "Importi previsti", icon: <DollarSign className="h-4 w-4" />, count: financialValues?.length },
    { id: "history", label: "Cronologia", icon: <History className="h-4 w-4" />, count: contractHistory?.length },
  ];

  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const next = tabAfterKey(tabs.map((tab) => tab.id), activeTab, event.key);
    if (!next) return;
    event.preventDefault();
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  };

  // A link to a tab from the page above: open it, bring it into view, move the focus there.
  const openTab = (tab: Tab) => {
    setActiveTab(tab);
    tabRefs.current[tab]?.scrollIntoView({ behavior: "smooth", block: "start" });
    tabRefs.current[tab]?.focus({ preventScroll: true });
  };

  const hasFinancialTerms = hasAmountTerms(contract);

  const renderRegenerateButton = () => (
    <RegenerateButton
      shown={isAdmin && hasFinancialTerms}
      pending={regenerateFinancialValuesMutation.isPending}
      onClick={() => regenerateFinancialValuesMutation.mutate()}
    />
  );

  const renderFinancialValues = () => {
    if (isLoadingFinancials) {
      return (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      );
    }
    if (!financialValues || financialValues.length === 0) {
      return (
        <div className="text-center py-12">
          {renderRegenerateButton()}
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-muted">
              <DollarSign className="h-8 w-8 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Nessun importo previsto
          </h2>
          <p className="text-sm text-muted-foreground">
            Compila valore annuo e frequenza di fatturazione nel contratto: gli importi previsti appariranno qui.
          </p>
        </div>
      );
    }
    // In calendar order: the rows came in the order they were stored, so
    // December 2025 could follow November 2026.
    const rows = [...financialValues].sort((a, b) => a.year - b.year || a.month - b.month);
    const totals = amountTotals(rows);
    const now = new Date();
    const thisMonth = now.getFullYear() * 12 + now.getMonth();
    const th = "px-4 py-3 text-left text-xs font-medium text-muted-foreground";
    return (
      <div>
        {renderRegenerateButton()}
        <div className="relative overflow-x-auto">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-muted/60">
            <tr>
              <th className={th}>Mese</th>
              <th className={th}>Tipo</th>
              <th className={`${th} hidden md:table-cell`}>Reparto</th>
              <th className={`${th} text-right`}>Importo</th>
              <th className={th}>Fattura</th>
              <th className={`${th} hidden md:table-cell`}>Fonte</th>
            </tr>
          </thead>
          <tbody className="bg-card divide-y divide-border">
            {rows.map((fv: FinancialValue) => {
              // The supplier invoice matched (or suggested) for this month's instalment.
              const invoice = invoices?.find((i) => i.matchedFinancialValueId === fv.id && (i.matchStatus === "CONFIRMED" || i.matchStatus === "SUGGESTED"));
              const past = fv.year * 12 + (fv.month - 1) < thisMonth;
              return (
                <tr key={fv.id} className="hover:bg-accent">
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-foreground capitalize">
                    {new Date(fv.year, fv.month - 1, 1).toLocaleDateString("it-IT", { month: "short", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-foreground">{fv.typeName || "N/D"}</td>
                  <td className="hidden md:table-cell px-4 py-3 whitespace-nowrap text-sm text-muted-foreground">{fv.areaName || "N/D"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-semibold tabular-nums text-foreground">
                    {formatMoney(fv.financialAmount ?? 0)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm">
                    <InstalmentInvoice invoice={invoice} missing={fv.category === "COST" && past} />
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 whitespace-nowrap text-sm text-muted-foreground">
                    {fv.source ? FINANCIAL_VALUE_SOURCE_LABELS[fv.source] : FINANCIAL_VALUE_SOURCE_LABELS.MANUAL}
                  </td>
                </tr>
              );
            })}
            {totals.map(({ label, value }) => (
              <tr key={label} className="bg-muted/60 font-semibold">
                <td colSpan={2} className="px-4 py-3 text-sm text-foreground">{label}</td>
                <td className="hidden md:table-cell" />
                <td className="px-4 py-3 text-right text-sm tabular-nums text-foreground">{formatMoney(value)}</td>
                <td colSpan={2} />
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    );
  };

  const renderWorkflowEvents = () => {
    if (!workflowEvents || workflowEvents.length === 0) return null;
    return (
      <div className="mt-8 border-t border-border pt-6">
        <h3 className="text-sm font-semibold text-foreground mb-3">Workflow di approvazione</h3>
        <div className="space-y-4">
          {workflowEvents.map((event, index) => (
            <div key={event.id} className="flex gap-4 pb-4 border-b border-border last:border-0">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-primary mt-1.5" />
                {index < workflowEvents.length - 1 && (
                  <div className="w-0.5 flex-1 bg-border mt-2" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-start justify-between gap-4 mb-1">
                  <span className="text-sm font-medium text-foreground">
                    {WORKFLOW_ACTION_LABELS[event.action] ?? event.action}
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(event.createdAt).toLocaleDateString("it-IT", {
                      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Da: {event.actorUsername}</p>
                {event.comment && (
                  <p className="text-xs text-muted-foreground mt-1 italic">&quot;{event.comment}&quot;</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderHistory = () => {
    if (isLoadingHistory) {
      return (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      );
    }
    if (!contractHistory || contractHistory.length === 0) {
      return (
        <div>
          <div className="text-center py-12">
            <div className="flex justify-center mb-4">
              <div className="p-4 rounded-full bg-muted">
                <History className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">Nessuna modifica registrata</h2>
            <p className="text-sm text-muted-foreground">Le modifiche di stato verranno tracciate qui.</p>
          </div>
          {renderWorkflowEvents()}
        </div>
      );
    }
    return (
      // Status changes first: they are what one looks for here. The approval
      // workflow, which few contracts go through, follows below.
      <div>
        <div className="space-y-4">
          {contractHistory.map((history, index) => (
            <div key={history.id} className="flex gap-4 pb-4 border-b border-border last:border-0">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-primary mt-1.5" />
                {index < contractHistory.length - 1 && (
                  <div className="w-0.5 flex-1 bg-border mt-2" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-start justify-between gap-4 mb-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground flex-wrap">
                    <span>Stato modificato:</span>
                    <Badge variant={getContractStatusVariant(history.previousStatus)}>{CONTRACT_STATUS_LABELS[history.previousStatus] ?? history.previousStatus}</Badge>
                    <span>→</span>
                    <Badge variant={getContractStatusVariant(history.newStatus)}>{CONTRACT_STATUS_LABELS[history.newStatus] ?? history.newStatus}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(history.modificationDate).toLocaleDateString("it-IT", {
                      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Da: {history.modifiedByName ?? "Sistema"}
                </p>
              </div>
            </div>
          ))}
        </div>
        {renderWorkflowEvents()}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !contract) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => router.push("/contracts")} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna ai contratti
        </Button>
        <div className="text-center py-12 bg-destructive/10 rounded-lg border border-destructive/30">
          <p className="text-destructive">Contratto non trovato, oppure non è stato possibile caricarlo.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Button variant="ghost" onClick={() => router.push("/contracts")} className="mb-2">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Torna ai contratti
          </Button>
          {/* Says which contract this is: number and project, then the counterparty. */}
          <h1 className="text-3xl font-bold text-foreground">
            {contract.contractNumber}
            {contract.projectName && <span className="font-normal text-muted-foreground"> · {contract.projectName}</span>}
          </h1>
          {/* Who and in what state, on one line: the counterparty opens its page. */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {contract.counterparty ? (
              <Link
                href={`/counterparties/${contract.counterpartyId}`}
                className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {contract.counterparty.name}
              </Link>
            ) : (
              <span className="text-muted-foreground">N/D</span>
            )}
            <Badge variant={getContractStatusVariant(contract.status)}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</Badge>
            <ExpiringSoonBadge contract={contract} showDays />
            {showsStageBadge(contract.workflowStage) && (
              <Badge variant={(WORKFLOW_STAGE_CONFIG[contract.workflowStage] ?? WORKFLOW_STAGE_CONFIG.DRAFT).variant}>
                {(WORKFLOW_STAGE_CONFIG[contract.workflowStage] ?? WORKFLOW_STAGE_CONFIG.DRAFT).label}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {SHOW_APPROVAL_WORKFLOW && contract.workflowStage === "DRAFT" && isOwnContract && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending}
            >
              <Send className="h-4 w-4 mr-2" />
              {submitMutation.isPending ? "Invio..." : "Invia in revisione"}
            </Button>
          )}
          {contract.workflowStage === "IN_REVIEW" && canApprove && needsAnotherApprover && (
            <span className="text-sm text-muted-foreground self-center">
              In attesa dell&apos;approvazione di un collega
            </span>
          )}
          {contract.workflowStage === "IN_REVIEW" && canApprove && !needsAnotherApprover && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-green-800 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                {approveMutation.isPending ? "Approvazione..." : "Approva"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setRejectDialogOpen(true)}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Rifiuta
              </Button>
            </>
          )}
          {isAdmin && (
            <Button variant="outline" size="sm" onClick={() => { setPrefilledContract(null); setEditDialogOpen(true); }}>
              <Pencil className="h-4 w-4 mr-2" />
              Modifica
            </Button>
          )}
          {/* Delete is one step away, as on every table row; it still asks to confirm. */}
          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Altre azioni sul contratto">
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => setDeleteDialogOpen(true)}
                  disabled={deleteMutation.isPending}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  Elimina contratto
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <NextActionCard
        contract={contract}
        invoices={invoices}
        onIbanCheck={setIbanCheckInvoice}
        onPrepareCancellation={() => setLetterOpen(true)}
        onMarkCancellationSent={isAdmin ? () => setMarkSentOpen(true) : undefined}
        onOpenInvoices={() => openTab("invoices")}
      />
      <CancellationLetterDialog open={letterOpen} onOpenChange={setLetterOpen} contract={contract} senderName={user?.organizationName}
        signerName={[user?.firstName, user?.lastName].filter(Boolean).join(" ")} />
      <MarkCancellationSentDialog
        open={markSentOpen}
        onOpenChange={setMarkSentOpen}
        contract={contract}
        onConfirm={() => markCancellationSentMutation.mutate(contract)}
        isPending={markCancellationSentMutation.isPending}
      />
      <IbanCheckDialog
        open={ibanCheckInvoice != null}
        onOpenChange={(open) => { if (!open) setIbanCheckInvoice(null); }}
        invoiceNumber={ibanCheckInvoice?.invoiceNumber}
        invoiceIban={ibanCheckInvoice?.supplierIban}
        supplier={supplierForIbanCheck(contract)}
        isAdmin={isAdmin}
      />

      {/* The contract at a glance: its timeline (what BCM is for) next to the
          few facts one looks for. Dates are said once, on the timeline. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-labelledby="contract-period" className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
          <h2 id="contract-period" className="text-base font-semibold text-foreground">Periodo e disdetta</h2>
          <div className="mt-4">
            {contract.autoRenew === true && contract.noticeDeadline && contract.status === "ACTIVE" ? (
              <>
                <ContractTimeline
                  startDate={contract.startDate}
                  endDate={contract.endDate}
                  noticeDeadline={contract.noticeDeadline}
                  renewalMonths={contract.renewalMonths}
                />
                <div className="mt-4">
                  <AddToCalendarMenu
                    uid={`notice-${contract.id}-${contract.noticeDeadline.slice(0, 10)}`}
                    event={{
                      title: `Disdici ${contract.contractNumber} - ${contract.counterparty?.name ?? contract.projectName}`,
                      date: contract.noticeDeadline.slice(0, 10),
                      details: `Ultimo giorno per disdire il contratto ${contract.contractNumber}: dopo si rinnova da solo.`,
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Dal</dt>
                    <dd className="text-base font-medium text-foreground">{longDay(contract.startDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Al</dt>
                    <dd className="text-base font-medium text-foreground">{longDay(contract.endDate)}</dd>
                  </div>
                </dl>
                <RenewalNote
                  autoRenew={contract.autoRenew}
                  hasNoticeDeadline={Boolean(contract.noticeDeadline)}
                  hasDocuments={Boolean(documents?.length)}
                  canReadTerms={SHOW_TERMS_READING}
                  onOpenDocuments={() => {
                    setReadTermsOnOpen(SHOW_TERMS_READING);
                    openTab("documents");
                  }}
                />
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="contract-facts" className="rounded-xl border border-border bg-card p-5">
          <h2 id="contract-facts" className="text-base font-semibold text-foreground">Dati del contratto</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {contract.annualValue ? (
              <div>
                <dt className="text-muted-foreground">Valore annuo (IVA esclusa)</dt>
                <dd className="text-base font-semibold tabular-nums text-foreground">{formatMoney(contract.annualValue)}</dd>
                {contract.billingFrequency && (
                  <dd className="text-muted-foreground">Fatturazione {(BILLING_FREQUENCY_LABELS[contract.billingFrequency] ?? "").toLowerCase()}</dd>
                )}
                {vatRate && (
                  <dd className="text-muted-foreground">
                    {formatMoney(withVat(contract.annualValue, vatRate))} con IVA al {vatRate}%, come nelle fatture
                  </dd>
                )}
              </div>
            ) : null}
            <div>
              <dt className="text-muted-foreground">Responsabile</dt>
              <dd className="font-medium text-foreground">
                {contract.manager ? `${contract.manager.firstName} ${contract.manager.lastName}` : "Non assegnato"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reparto</dt>
              <dd className="font-medium text-foreground">{contract.area?.name || "Non assegnato"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Rinnovo</dt>
              <dd className="font-medium text-foreground">
                {autoRenewLabel(contract)}
              </dd>
              {contract.autoRenew === true && (
                <dd className="text-muted-foreground">
                  Preavviso: {contract.noticeDays != null ? `${contract.noticeDays} giorni` : "non indicato"}
                </dd>
              )}
            </div>
          </dl>
        </section>
      </div>

      {/* Tabs (WAI-ARIA tabs pattern: arrow keys move between tabs, only the
          active one is in the Tab order, the panel is labelled by its tab). */}
      <div className="bg-card rounded-lg border border-border">
        <div
          role="tablist"
          aria-label="Sezioni del contratto"
          className="relative flex overflow-x-auto border-b border-border"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[tab.id] = el; }}
                type="button"
                role="tab"
                id={`contract-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`contract-tabpanel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={handleTabKeyDown}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-5 py-3 text-sm font-medium border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  selected
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <span aria-hidden="true">{tab.icon}</span>
                {tab.label}
                {tab.count != null && (
                  <span
                    className={`rounded-full px-1.5 text-xs tabular-nums ${selected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`contract-tabpanel-${activeTab}`}
          aria-labelledby={`contract-tab-${activeTab}`}
          tabIndex={0}
          className="p-4 sm:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring rounded-b-lg"
        >
          {activeTab === "documents" && (
            <DocumentsTab
              contractId={contractId}
              isAdmin={isAdmin}
              onApply={handleApplyAnalysis}
              contract={contract}
              readTermsOnOpen={readTermsOnOpen}
            />
          )}
          {activeTab === "financials" && renderFinancialValues()}
          {activeTab === "history" && renderHistory()}
          {activeTab === "invoices" && (
            <InvoicesTab contractId={contractId} isAdmin={isAdmin} supplier={supplierForIbanCheck(contract)} />
          )}
        </div>
      </div>

      {/* Edit Dialog */}
      {isAdmin && (
        <Dialog open={editDialogOpen} onOpenChange={(open) => { if (!open) { setPrefilledContract(null); } setEditDialogOpen(open); }}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" onInteractOutside={keepOpenOnOutsideClick}>
            <DialogHeader>
              <DialogTitle>Modifica contratto</DialogTitle>
              <DialogDescription>Aggiorna le informazioni del contratto qui sotto.</DialogDescription>
            </DialogHeader>
            <ContractForm
              contract={prefilledContract ?? contract}
              onClose={() => { setPrefilledContract(null); setEditDialogOpen(false); }}
              onSuccess={handleEditSuccess}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Reject Dialog */}
      <Dialog
        open={rejectDialogOpen}
        onOpenChange={(open) => !rejectMutation.isPending && setRejectDialogOpen(open)}
      >
        <DialogContent onInteractOutside={keepOpenOnOutsideClick}>
          <DialogHeader>
            <DialogTitle>Rifiuta contratto</DialogTitle>
            <DialogDescription>
              Il contratto tornerà in bozza. Spiega il motivo del rifiuto: il commento sarà visibile
              a chi lo ha inviato in revisione.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Motivo del rifiuto"
            placeholder="Es. Manca l'allegato firmato dal cliente"
            value={rejectComment}
            onChange={(e) => setRejectComment(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectDialogOpen(false)}
              disabled={rejectMutation.isPending}
            >
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectConfirm}
              disabled={!rejectComment.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending ? "Rifiuto..." : "Rifiuta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      {isAdmin && (
        <Dialog
          open={deleteDialogOpen}
          onOpenChange={(open) => !deleteMutation.isPending && setDeleteDialogOpen(open)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Elimina contratto</DialogTitle>
              <DialogDescription>
                Sei sicuro di voler eliminare il contratto{" "}
                <span className="font-semibold">{contract.contractNumber}</span>{" "}
                ({contract.counterparty?.name ?? "N/D"})? L&apos;operazione non può essere annullata.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={deleteMutation.isPending}>
                Annulla
              </Button>
              <Button variant="destructive" onClick={handleDeleteConfirm} disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Eliminazione..." : "Elimina"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
