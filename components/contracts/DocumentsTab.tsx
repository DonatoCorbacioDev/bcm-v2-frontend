"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/apiError";
import {
  Upload, Download, Trash2, FileText, Loader2, FileSearch, ChevronDown, ChevronUp,
  ShieldAlert, CheckCircle2, FilePlus2, History, CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import api from "@/lib/api";
import DocumentVersionsDialog from "@/components/contracts/DocumentVersionsDialog";
import ContractTermsPanel, { isAiReading } from "@/components/contracts/ContractTermsPanel";
import type { Contract, ContractDocument, ContractTerms, DocumentAnalysis, ClauseRiskAnalysis } from "@/types";
import { SHOW_EXPERIMENTAL_AI, SHOW_TERMS_READING } from "@/lib/featureFlags";

/** How often an open panel asks again while the AI reads the document (about a minute). */
const TERMS_POLL_MS = 10_000;

const RISK_LEVEL_CONFIG = {
  HIGH: { badge: "destructive" as const, label: "Alto" },
  MEDIUM: { badge: "warning" as const, label: "Medio" },
  LOW: { badge: "success" as const, label: "Basso" },
};

interface DocumentsTabProps {
  readonly contractId: string;
  readonly isAdmin: boolean;
  readonly onApply: (detected: Partial<Contract>) => void;
  /** The contract as saved: the terms panel shows where a proposal differs from it. */
  readonly contract?: Partial<Contract>;
  /** Opened from "Leggi rinnovo e scadenze" above the tabs: read the first document at once. */
  readonly readTermsOnOpen?: boolean;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ClauseRiskContent({ riskAnalysis }: { readonly riskAnalysis: ClauseRiskAnalysis }) {
  if (riskAnalysis.error) {
    return <p className="text-sm text-muted-foreground">{riskAnalysis.error}</p>;
  }

  if (riskAnalysis.clauses.length === 0) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 className="h-4 w-4 text-green-500" />
        Nessuna clausola a rischio rilevata
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {riskAnalysis.clauses.map((clause, idx) => {
        const cfg = RISK_LEVEL_CONFIG[clause.riskLevel] ?? RISK_LEVEL_CONFIG.LOW;
        return (
          <div
            key={`${clause.category}-${idx}`}
            className="rounded-lg border border-border p-3 bg-card"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-medium text-foreground">
                {clause.category}
              </span>
              <Badge variant={cfg.badge}>{cfg.label}</Badge>
            </div>
            <p className="text-xs text-muted-foreground italic mb-1.5">
              &ldquo;{clause.excerpt}&rdquo;
            </p>
            <p className="text-sm text-foreground">{clause.reasoning}</p>
          </div>
        );
      })}
    </div>
  );
}

export default function DocumentsTab({ contractId, isAdmin, onApply, contract, readTermsOnOpen = false }: DocumentsTabProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const versionInputRef = useRef<HTMLInputElement>(null);
  const [analysisMap, setAnalysisMap] = useState<Record<string, DocumentAnalysis>>({});
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [clauseRiskMap, setClauseRiskMap] = useState<Record<string, ClauseRiskAnalysis>>({});
  const [expandedRiskDoc, setExpandedRiskDoc] = useState<string | null>(null);
  const [versionUploadTarget, setVersionUploadTarget] = useState<ContractDocument | null>(null);
  const [historyDoc, setHistoryDoc] = useState<ContractDocument | null>(null);
  const [termsMap, setTermsMap] = useState<Record<string, ContractTerms>>({});
  const [expandedTermsDoc, setExpandedTermsDoc] = useState<string | null>(null);

  const { data: documents, isLoading } = useQuery<ContractDocument[]>({
    queryKey: ["documents", contractId],
    queryFn: async () => {
      const res = await api.get(`/contracts/${contractId}/documents`);
      return res.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post(`/contracts/${contractId}/documents`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["documents", contractId] });
      toast.success("Documento caricato");
    },
    onError: async (error) => toast.error(await apiErrorMessage(error, "Caricamento del documento non riuscito")),
  });

  const uploadVersionMutation = useMutation({
    mutationFn: async ({ documentId, file }: { documentId: string; file: File }) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post(`/contracts/${contractId}/documents/${documentId}/versions`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["documents", contractId] });
      void queryClient.invalidateQueries({ queryKey: ["document-versions", contractId] });
      toast.success("Nuova versione caricata");
    },
    onError: async (error) =>
      toast.error(await apiErrorMessage(error, "Caricamento della nuova versione non riuscito")),
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      await api.delete(`/contracts/${contractId}/documents/${documentId}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["documents", contractId] });
      toast.success("Documento eliminato");
    },
    onError: () => toast.error("Eliminazione del documento non riuscita"),
  });

  const analyzeMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await api.post<DocumentAnalysis>(
        `/contracts/${contractId}/documents/${documentId}/extract`
      );
      return { documentId, analysis: res.data };
    },
    onSuccess: ({ documentId, analysis }) => {
      setAnalysisMap((prev) => ({ ...prev, [documentId]: analysis }));
      setExpandedDoc(documentId);
      toast.success("Estrazione completata");
    },
    onError: () => toast.error("Estrazione non riuscita"),
  });

  // The terms button: the old experimental flag, or the AI reading. The public demo shows it too:
  // it sees the examples the AI read at night, and never starts a reading (the backend refuses it).
  const showTerms = SHOW_TERMS_READING;

  const storeTerms = (result: ContractTerms) => setTermsMap((prev) => ({ ...prev, [result.documentId]: result }));

  const requestAiMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await api.post<ContractTerms>(`/contracts/${contractId}/documents/${documentId}/terms/analysis`);
      return res.data;
    },
    onSuccess: storeTerms,
    onError: async (error) => toast.error(await apiErrorMessage(error, "Analisi con l'AI non avviata")),
  });

  const termsMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await api.get<ContractTerms>(`/contracts/${contractId}/documents/${documentId}/terms`);
      return res.data;
    },
    onSuccess: (result) => {
      storeTerms(result);
      setExpandedTermsDoc(result.documentId);
      // The user asked to read the terms: the AI reading starts with them, no second click.
      if (result.aiStatus === "NOT_REQUESTED") requestAiMutation.mutate(result.documentId);
    },
    // The server says why when it can: OCR busy (503) or over the per-minute budget (429).
    onError: async (error) => toast.error(await apiErrorMessage(error, "Lettura del documento non riuscita")),
  });

  // While the AI reads the open document, ask again every few seconds.
  const openTerms = expandedTermsDoc ? termsMap[expandedTermsDoc] : undefined;
  const openTermsReading = Boolean(openTerms && isAiReading(openTerms) && openTerms.aiStatus !== "NOT_REQUESTED");
  useEffect(() => {
    if (!expandedTermsDoc || !openTermsReading) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await api.get<ContractTerms>(`/contracts/${contractId}/documents/${expandedTermsDoc}/terms`);
        storeTerms(res.data);
      } catch {
        // A missed refresh is retried at the next tick; the panel keeps its last state.
      }
    }, TERMS_POLL_MS);
    return () => clearInterval(timer);
  }, [contractId, expandedTermsDoc, openTermsReading]);

  const toggleTerms = (documentId: string) => {
    if (termsMap[documentId]) {
      setExpandedTermsDoc(expandedTermsDoc === documentId ? null : documentId);
    } else {
      termsMutation.mutate(documentId);
    }
  };

  // Asked from the period card: read the first document once its list arrives, no second click.
  const firstDocumentId = documents?.[0]?.id;
  const readOnOpenDone = useRef(false);
  useEffect(() => {
    if (!readTermsOnOpen || !showTerms || !firstDocumentId || readOnOpenDone.current) return;
    readOnOpenDone.current = true;
    termsMutation.mutate(firstDocumentId);
    // termsMutation is a new object every render; the ref makes this run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readTermsOnOpen, showTerms, firstDocumentId]);

  const clauseRiskMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await api.post<ClauseRiskAnalysis>(
        `/contracts/${contractId}/documents/${documentId}/analyze-clause-risk`
      );
      return { documentId, analysis: res.data };
    },
    onSuccess: ({ documentId, analysis }) => {
      setClauseRiskMap((prev) => ({ ...prev, [documentId]: analysis }));
      setExpandedRiskDoc(documentId);
      if (analysis.error) {
        toast.error("Analisi delle clausole non disponibile");
      } else {
        toast.success("Analisi clausole completata");
      }
    },
    onError: () => toast.error("Analisi delle clausole non riuscita"),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared at once: choosing the same file again after a failure must upload it again.
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("Sono ammessi solo file PDF");
      return;
    }
    uploadMutation.mutate(file);
  };

  const handleVersionFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared at once: choosing the same file again after a failure must upload it again.
    e.target.value = "";
    if (!file || !versionUploadTarget) return;
    if (file.type !== "application/pdf") {
      toast.error("Sono ammessi solo file PDF");
      return;
    }
    uploadVersionMutation.mutate({ documentId: versionUploadTarget.id, file });
  };

  const handleDownload = async (doc: ContractDocument) => {
    try {
      const res = await api.get(`/contracts/${contractId}/documents/${doc.id}/download`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download del documento non riuscito");
    }
  };

  const handleApply = (analysis: DocumentAnalysis) => {
    const detected: Partial<Contract> = {};
    // No auto-apply for the detected customer name: counterparty is now a
    // Select bound to a Counterparty ID, not a free-text field, and the
    // document analysis only extracts a raw name string with no ID to match.
    if (analysis.detectedContractNumber) detected.contractNumber = analysis.detectedContractNumber;
    if (analysis.detectedStartDate) detected.startDate = analysis.detectedStartDate;
    if (analysis.detectedEndDate) detected.endDate = analysis.detectedEndDate;
    onApply(detected);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload */}
      <div className="flex items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={versionInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          data-testid="version-upload-input"
          onChange={handleVersionFileChange}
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
          {uploadMutation.isPending ? "Caricamento..." : "Carica PDF"}
        </Button>
        <span className="text-xs text-muted-foreground">Solo PDF, massimo 10 MB</span>
      </div>

      {/* Document list */}
      {!documents || documents.length === 0 ? (
        <div className="text-center py-12">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-muted">
              <FileText className="h-8 w-8 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Nessun documento
          </h2>
          <p className="text-sm text-muted-foreground">
            Carica un PDF per allegarlo a questo contratto.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => {
            const analysis = analysisMap[doc.id];
            const isExpanded = expandedDoc === doc.id;
            const isAnalyzing = analyzeMutation.isPending && analyzeMutation.variables === doc.id;
            const riskAnalysis = clauseRiskMap[doc.id];
            const isRiskExpanded = expandedRiskDoc === doc.id;
            const isAnalyzingRisk = clauseRiskMutation.isPending && clauseRiskMutation.variables === doc.id;
            const terms = termsMap[doc.id];
            const isTermsExpanded = expandedTermsDoc === doc.id;
            const isReadingTerms = termsMutation.isPending && termsMutation.variables === doc.id;

            return (
              <div
                key={doc.id}
                className="border border-border rounded-lg overflow-hidden"
              >
                {/* Document row */}
                <div className="flex items-center justify-between gap-4 p-4 bg-card">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate flex items-center gap-2">
                        {doc.fileName}
                        <Badge variant="outline" className="text-[10px] font-normal">
                          v{doc.versionNumber ?? 1}
                        </Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(doc.fileSize)} ·{" "}
                        {new Date(doc.uploadedAt).toLocaleDateString("it-IT", {
                          year: "numeric", month: "short", day: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {(doc.versionCount ?? 1) > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setHistoryDoc(doc)}
                        title="Cronologia versioni"
                        aria-label="Cronologia versioni"
                      >
                        <History className="h-4 w-4" />
                        <span className="ml-1 text-xs">{doc.versionCount}</span>
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={/* istanbul ignore next */ () => {
                        setVersionUploadTarget(doc);
                        versionInputRef.current?.click();
                      }}
                      disabled={uploadVersionMutation.isPending}
                      title="Carica nuova versione"
                      aria-label="Carica nuova versione"
                    >
                      {/* variables is always set once isPending is true — React Query updates both
                          atomically on mutate() — so this is never the nullish case the `?.` guards for. */}
                      {uploadVersionMutation.isPending && uploadVersionMutation.variables!.documentId === doc.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FilePlus2 className="h-4 w-4" />
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDownload(doc)}
                      title="Scarica documento"
                      aria-label="Scarica documento"
                    >
                      <Download className="h-4 w-4" />
                    </Button>

                    {/* Rule-based reading of renewal, notice and dates. Hidden with the
                        other document AI: on a blind test set it still misread some
                        exclusions of the renewal (see ContractTermsExtractorEvaluationTest). */}
                    {showTerms && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleTerms(doc.id)}
                        disabled={isReadingTerms}
                        title="Leggi rinnovo e scadenze"
                        aria-label="Leggi rinnovo e scadenze dal documento"
                        aria-expanded={Boolean(terms) && isTermsExpanded}
                      >
                        {isReadingTerms ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CalendarClock className="h-4 w-4 text-primary" />
                        )}
                        {/* The new feature must be found, not guessed from an icon; on a phone the icon stays. */}
                        <span className="hidden sm:inline">Leggi rinnovo e scadenze</span>
                      </Button>
                    )}

                    {/* Field extraction (keyword rules) and clause risk (a very
                        small AI model) aren't reliable yet: hidden until they are. */}
                    {SHOW_EXPERIMENTAL_AI && (
                      <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => analyzeMutation.mutate(doc.id)}
                      disabled={isAnalyzing}
                      title="Estrai campi"
                      aria-label="Estrai campi dal documento"
                    >
                      {isAnalyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FileSearch className="h-4 w-4 text-primary" />
                      )}
                    </Button>

                    {analysis && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedDoc(isExpanded ? null : doc.id)}
                        title={isExpanded ? "Comprimi analisi" : "Espandi analisi"}
                        aria-label={isExpanded ? "Comprimi analisi" : "Espandi analisi"}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => clauseRiskMutation.mutate(doc.id)}
                      disabled={isAnalyzingRisk}
                      title="Rileva clausole a rischio"
                      aria-label="Rileva clausole a rischio nel documento"
                    >
                      {isAnalyzingRisk ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-amber-500" />
                      )}
                    </Button>

                    {riskAnalysis && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedRiskDoc(isRiskExpanded ? null : doc.id)}
                        title={isRiskExpanded ? "Comprimi clausole a rischio" : "Espandi clausole a rischio"}
                        aria-label={isRiskExpanded ? "Comprimi clausole a rischio" : "Espandi clausole a rischio"}
                        aria-expanded={isRiskExpanded}
                      >
                        {isRiskExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                      </>
                    )}

                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteMutation.mutate(doc.id)}
                        disabled={deleteMutation.isPending}
                        title="Elimina documento"
                        aria-label="Elimina documento"
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {terms && isTermsExpanded && (
                  <ContractTermsPanel
                    result={terms}
                    isAdmin={isAdmin}
                    onApply={onApply}
                    contract={contract}
                    onRetry={() => requestAiMutation.mutate(doc.id)}
                    isRetrying={requestAiMutation.isPending && requestAiMutation.variables === doc.id}
                  />
                )}

                {/* Analysis panel */}
                {analysis && isExpanded && (
                  <div className="border-t border-border p-4 bg-primary/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                        <FileSearch className="h-4 w-4" />
                        Campi estratti
                      </h2>
                      <Button size="sm" onClick={() => handleApply(analysis)}>
                        Applica al contratto
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { label: "Nome cliente", value: analysis.detectedCustomerName },
                        { label: "Numero contratto", value: analysis.detectedContractNumber },
                        { label: "Data inizio", value: analysis.detectedStartDate },
                        { label: "Data fine", value: analysis.detectedEndDate },
                        { label: "Importo", value: analysis.detectedAmount },
                      ].map(({ label, value }) => (
                        <div key={label}>
                          <p className="text-xs text-primary font-medium">{label}</p>
                          <p className="text-sm text-foreground">
                            {value ?? <span className="text-muted-foreground italic">Non rilevato</span>}
                          </p>
                        </div>
                      ))}
                    </div>

                    {analysis.rawText && (
                      <details className="mt-2">
                        <summary className="text-xs text-primary cursor-pointer hover:underline">
                          Mostra testo estratto
                        </summary>
                        <pre className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap bg-card rounded p-3 max-h-40 overflow-y-auto">
                          {analysis.rawText}
                        </pre>
                      </details>
                    )}
                  </div>
                )}

                {/* Clause risk panel */}
                {riskAnalysis && isRiskExpanded && (
                  <div className="border-t border-border p-4 bg-amber-500/10 space-y-3">
                    <div>
                      <h2 className="text-sm font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4" />
                        Clausole a rischio
                      </h2>
                      <p className="text-xs text-muted-foreground mt-1">
                        Analisi generata da un modello linguistico locale. Non è un parere
                        legale: verificalo sempre con un professionista.
                      </p>
                    </div>

                    <ClauseRiskContent riskAnalysis={riskAnalysis} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <DocumentVersionsDialog
        contractId={contractId}
        documentId={historyDoc?.id ?? null}
        fileName={historyDoc?.fileName ?? ""}
        open={historyDoc !== null}
        onOpenChange={() => setHistoryDoc(null)}
        onDownload={handleDownload}
      />
    </div>
  );
}
