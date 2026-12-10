"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { CalendarClock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Contract, ContractTerm, ContractTerms } from "@/types";

/** The AI reading is still going: queued or reading (about a minute on the server). */
export function isAiReading(result: ContractTerms): boolean {
  return result.aiStatus === "NOT_REQUESTED" || result.aiStatus === "PENDING" || result.aiStatus === "RUNNING";
}

const FIELD_LABELS: Record<ContractTerm["field"], string> = {
  AUTO_RENEW: "Rinnovo tacito",
  NOTICE_DAYS: "Preavviso per la disdetta",
  RENEWAL_MONTHS: "Durata del rinnovo",
  START_DATE: "Data inizio",
  END_DATE: "Data fine",
};

function formatDate(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

function formatValue(term: ContractTerm): string {
  switch (term.field) {
    case "AUTO_RENEW":
      return term.value === "true" ? "Sì" : "No";
    case "NOTICE_DAYS":
      // Months are shown as written, with the days BCM would use.
      return term.asWritten.endsWith("giorni") ? term.asWritten : `${term.asWritten} (circa ${term.value} giorni)`;
    case "RENEWAL_MONTHS":
      return `${term.value} ${term.value === "1" ? "mese" : "mesi"}`;
    default:
      return formatDate(term.value);
  }
}

/** What the contract holds for a term's field, in the term's own form ("true", "30", "2026-01-21"); null when empty. */
function storedValue(field: ContractTerm["field"], contract: Partial<Contract>): string | null {
  const value = {
    AUTO_RENEW: contract.autoRenew,
    NOTICE_DAYS: contract.noticeDays,
    RENEWAL_MONTHS: contract.renewalMonths,
    START_DATE: contract.startDate,
    END_DATE: contract.endDate,
  }[field];
  return value === null || value === undefined || value === "" ? null : String(value);
}

function formatStored(field: ContractTerm["field"], value: string): string {
  switch (field) {
    case "AUTO_RENEW":
      return value === "true" ? "Sì" : "No";
    case "NOTICE_DAYS":
      return `${value} giorni`;
    case "RENEWAL_MONTHS":
      return `${value} ${value === "1" ? "mese" : "mesi"}`;
    default:
      return formatDate(value);
  }
}

/**
 * "Nella scheda: 30 giorni" under a proposed value the contract holds differently:
 * accepting it changes what BCM counts on, so the difference is said before, not
 * found in the form after.
 */
function StoredDifference({ term, contract }: { readonly term: ContractTerm; readonly contract?: Partial<Contract> }) {
  if (!contract) return null;
  const stored = storedValue(term.field, contract);
  if (stored === term.value) return null;
  return (
    <p className="mt-1 text-xs font-medium text-[var(--status-amber-fg)]">
      Nella scheda: {stored === null ? "non indicato" : formatStored(term.field, stored)}
    </p>
  );
}

/** The contract fields the terms fill, for "Usa questi valori" (opens the edit form, never saves). */
export function termsToContract(terms: ContractTerm[]): Partial<Contract> {
  const detected: Partial<Contract> = {};
  for (const term of terms) {
    if (term.field === "AUTO_RENEW") detected.autoRenew = term.value === "true";
    if (term.field === "NOTICE_DAYS") detected.noticeDays = Number(term.value);
    if (term.field === "RENEWAL_MONTHS") detected.renewalMonths = Number(term.value);
    if (term.field === "START_DATE") detected.startDate = term.value;
    if (term.field === "END_DATE") detected.endDate = term.value;
  }
  return detected;
}

interface ContractTermsPanelProps {
  readonly result: ContractTerms;
  readonly isAdmin: boolean;
  readonly onApply: (detected: Partial<Contract>) => void;
  /** The contract as saved, to show where a proposed value differs from it. */
  readonly contract?: Partial<Contract>;
  /** Asks the AI to read the document again, after it could not. */
  readonly onRetry?: () => void;
  readonly isRetrying?: boolean;
}

export default function ContractTermsPanel({ result, isAdmin, onApply, contract, onRetry, isRetrying }: ContractTermsPanelProps) {
  if (result.aiStatus && result.aiStatus !== "DISABLED") {
    return (
      <AiTermsPanel
        result={result}
        isAdmin={isAdmin}
        onApply={onApply}
        contract={contract}
        onRetry={onRetry}
        isRetrying={isRetrying}
      />
    );
  }
  return (
    <div className="border-t border-border p-4 bg-primary/5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <CalendarClock className="h-4 w-4" />
            Rinnovo e scadenze nel documento
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Letti con regole fisse dal testo, senza intelligenza artificiale. Controlla sempre la frase di origine.
          </p>
        </div>
        {isAdmin && result.terms.length > 0 && (
          <Button size="sm" onClick={() => onApply(termsToContract(result.terms))}>
            Usa questi valori
          </Button>
        )}
      </div>

      {result.terms.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nel testo non ci sono indicazioni chiare su rinnovo, preavviso o date: meglio nessun valore che uno sbagliato.
        </p>
      ) : (
        <ul className="space-y-3">
          {result.terms.map((term) => (
            <li key={term.field} className="rounded-lg border border-border bg-card p-3">
              <p className="text-xs font-medium text-muted-foreground">{FIELD_LABELS[term.field]}</p>
              <p className="text-sm font-semibold text-foreground">{formatValue(term)}</p>
              <StoredDifference term={term} contract={contract} />
              <blockquote className="mt-1.5 border-l-2 border-primary/40 pl-2 text-xs italic text-muted-foreground">
                &ldquo;{term.sentence}&rdquo;
              </blockquote>
            </li>
          ))}
        </ul>
      )}

      {!isAdmin && result.terms.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Solo un amministratore può riportare questi valori nel contratto.
        </p>
      )}
    </div>
  );
}

/**
 * With the AI reading on: the clauses to check at once, and the values the
 * rules and the AI agree on once it has read the document. The AI runs on
 * BCM's server; nothing is saved until the user confirms in the form.
 */
function AiTermsPanel({ result, isAdmin, onApply, contract, onRetry, isRetrying }: ContractTermsPanelProps) {
  const reading = isAiReading(result);
  const clauses = result.clauses ?? [];
  return (
    <div className="border-t border-border p-4 bg-primary/5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <CalendarClock className="h-4 w-4" />
            Rinnovo e scadenze nel documento
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            I valori li propone un&apos;intelligenza artificiale che gira sul server di BCM, solo dove concorda con
            le regole fisse. Il documento non viene inviato a servizi di AI esterni. Controlla sempre la frase: decidi tu.
          </p>
        </div>
        {isAdmin && result.terms.length > 0 && (
          <Button size="sm" onClick={() => onApply(termsToContract(result.terms))}>
            Usa questi valori
          </Button>
        )}
      </div>

      <div role="status" aria-live="polite" className="text-sm">
        {reading && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Analisi in corso, circa un minuto. Puoi continuare a lavorare: i valori compaiono qui.
          </p>
        )}
        {result.aiStatus === "UNAVAILABLE" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-muted-foreground">
              L&apos;analisi con l&apos;AI non è disponibile ora: controlla le clausole qui sotto.
            </p>
            {onRetry && (
              <Button size="sm" variant="outline" onClick={onRetry} disabled={isRetrying}>
                Riprova
              </Button>
            )}
          </div>
        )}
        {result.aiStatus === "EXAMPLES_ONLY" && (
          <p className="text-muted-foreground">
            Nella demo l&apos;AI ha già letto i contratti di esempio (NRT-117, NRT-118, NRT-119): aprili per vedere
            cosa propone. Sui PDF caricati da te mostra solo le clausole da controllare.
          </p>
        )}
        {result.aiStatus === "DONE" && result.terms.length === 0 && (
          <p className="text-muted-foreground">
            Nessun valore sicuro: regole e AI non concordano o il testo non è chiaro. Compila guardando le clausole.
          </p>
        )}
      </div>

      {result.aiStatus === "DONE" && result.terms.length > 0 && (
        <ul className="space-y-3">
          {result.terms.map((term) => (
            <li key={term.field} className="rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{FIELD_LABELS[term.field]}</p>
                <span className="rounded-full bg-[var(--status-blue-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-blue-fg)]">
                  Proposto dall&apos;AI, da confermare
                </span>
              </div>
              <p className="text-sm font-semibold text-foreground">{formatValue(term)}</p>
              <StoredDifference term={term} contract={contract} />
              <blockquote className="mt-1.5 border-l-2 border-primary/40 pl-2 text-xs italic text-muted-foreground">
                &ldquo;{term.sentence}&rdquo;
              </blockquote>
            </li>
          ))}
        </ul>
      )}

      {clauses.length > 0 && (
        <section aria-labelledby={`clauses-${result.documentId}`} className="space-y-2">
          <h3 id={`clauses-${result.documentId}`} className="text-xs font-semibold text-foreground">
            Clausole da controllare
          </h3>
          <ul className="space-y-2">
            {clauses.map((clause) => (
              <li key={clause} className="border-l-2 border-border pl-2 text-xs text-muted-foreground">
                {clause}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isAdmin && result.terms.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Solo un amministratore può riportare questi valori nel contratto.
        </p>
      )}
    </div>
  );
}
