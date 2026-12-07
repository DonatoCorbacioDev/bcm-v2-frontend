"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Pencil, ShieldCheck, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import KPICard from "@/components/dashboard/KPICard";
import VerifyIbanDialog from "@/components/counterparties/VerifyIbanDialog";
import CounterpartyForm from "@/components/counterparties/CounterpartyForm";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  keepOpenOnOutsideClick,
} from "@/components/ui/dialog";
import { useCounterparty, useCounterpartyInvoicingSummary } from "@/hooks/useCounterparty";
import { useAuthStore } from "@/store/authStore";
import { invoicingVarianceVariant } from "@/lib/varianceTone";
import { formatMoney } from "@/lib/formatMoney";
import { formatAddress } from "@/lib/formatAddress";

const TYPE_LABELS: Record<string, string> = {
  CUSTOMER: "Cliente",
  SUPPLIER: "Fornitore",
  BOTH: "Entrambi",
};


const PERCENT_FORMATTER = new Intl.NumberFormat("it-IT", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

export default function CounterpartyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const counterpartyId = String(params.id);
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const [ibanDialogOpen, setIbanDialogOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const { data: counterparty, isLoading, isError } = useCounterparty(counterpartyId);
  const { data: summary, isLoading: isSummaryLoading, isError: isSummaryError } =
    useCounterpartyInvoicingSummary(counterpartyId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !counterparty) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => router.push("/counterparties")} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna alle controparti
        </Button>
        <div className="text-center py-12 bg-destructive/10 rounded-lg border border-destructive/30">
          <p className="text-destructive">Controparte non trovata, oppure non è stato possibile caricarla.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" onClick={() => router.push("/counterparties")} className="mb-2">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna alle controparti
        </Button>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground">{counterparty.name}</h1>
          <Badge variant="outline">{TYPE_LABELS[counterparty.type] ?? counterparty.type}</Badge>
          {/* Here too, not only in the list: the details are read on this page. */}
          {isAdmin && (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4 mr-2" aria-hidden="true" />
              Modifica
            </Button>
          )}
        </div>
        <p className="text-muted-foreground mt-1">{counterparty.vatNumber || "P.IVA non indicata"}</p>
        {formatAddress(counterparty) && (
          <p className="text-sm text-muted-foreground">{formatAddress(counterparty)}</p>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[var(--status-blue-fg)]" aria-hidden="true" />
            {summary && !summary.comparable ? "Valore dei contratti" : "Fatture ricevute vs previsto"}
          </CardTitle>
          <CardDescription>
            {summary && !summary.comparable
              ? "Le fatture emesse ai clienti non sono gestite in BCM: qui trovi il valore dei contratti"
              : "Costi previsti da inizio anno a oggi e fatture confermate dello stesso periodo, IVA esclusa"}
            {!isAdmin && " (solo dei contratti assegnati a te)"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSummaryLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}

          {isSummaryError && (
            <p className="text-sm text-destructive text-center py-8">Riepilogo non disponibile</p>
          )}

          {!isSummaryLoading && !isSummaryError && summary && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KPICard title="Contratti attivi" value={summary.activeContracts} />
                <KPICard title="Valore annuo contrattato" value={formatMoney(summary.contractedValue, { decimals: 0 })} />
                {summary.comparable && (
                  <KPICard
                    title="Scostamento"
                    value={PERCENT_FORMATTER.format(summary.variancePercent / 100)}
                    variant={invoicingVarianceVariant(summary.variancePercent)}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                {summary.comparable && (
                  <>
                    <div>
                      <p className="text-muted-foreground">Previsto da inizio anno</p>
                      <p className="text-base font-medium text-foreground">
                        {formatMoney(summary.expectedYtd, { decimals: 0 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Fatture confermate (imponibile)</p>
                      <p className="text-base font-medium text-foreground">
                        {formatMoney(summary.invoicedYtd, { decimals: 0 })}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-muted-foreground">Fatture totali</p>
                  <p className="text-base font-medium text-foreground">
                    {summary.invoiceCount}
                    {summary.lastInvoiceDate &&
                      `, l'ultima il ${new Date(summary.lastInvoiceDate).toLocaleDateString("it-IT")}`}
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--status-blue-fg)]" aria-hidden="true" />
            IBAN verificato (pagamenti SEPA)
          </CardTitle>
          <CardDescription>
            L&apos;IBAN a cui questa controparte è autorizzata a essere pagata. Un cambio non confermato qui blocca la generazione del pagamento SEPA.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-muted-foreground text-sm">IBAN verificato</p>
              <p className="text-base font-mono text-foreground">
                {counterparty.verifiedIban || "Non impostato"}
              </p>
              {counterparty.verifiedBic && (
                <p className="text-sm text-muted-foreground font-mono mt-1">{counterparty.verifiedBic}</p>
              )}
            </div>
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={() => setIbanDialogOpen(true)}>
                {counterparty.verifiedIban ? "Conferma nuovo IBAN" : "Imposta IBAN verificato"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {isAdmin && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onInteractOutside={keepOpenOnOutsideClick}>
            <DialogHeader>
              <DialogTitle>Modifica controparte</DialogTitle>
            </DialogHeader>
            <CounterpartyForm counterparty={counterparty} onClose={() => setEditOpen(false)} onSuccess={() => { }} />
          </DialogContent>
        </Dialog>
      )}

      {isAdmin && (
        <VerifyIbanDialog
          open={ibanDialogOpen}
          onOpenChange={setIbanDialogOpen}
          counterpartyId={counterpartyId}
          currentIbanMasked={counterparty.verifiedIban}
        />
      )}
    </div>
  );
}
