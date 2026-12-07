"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { PageHeader } from "@/components/layout/PageHeader";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { useAuthStore } from "@/store/authStore";
import { organizationService } from "@/services/organization.service";
import { tierLabel } from "@/lib/tierLabels";
import { redirectToExternal } from "@/lib/externalRedirect";
import { downloadBlob } from "@/lib/download";
import {
  organizationBankDetailsSchema,
  type OrganizationBankDetailsFormData,
} from "@/lib/validations/organization.schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DeleteOrganizationCard } from "@/components/organization/DeleteOrganizationCard";

const PRO_INFO_HREF = `mailto:donatocorbacio92@gmail.com?subject=${encodeURIComponent("Informazioni sul piano Pro di BCM")}`;

/** Back from Stripe's checkout (?checkout=success|cancel): says how it went. */
function announceCheckout(checkout: string, refetch: () => void) {
  if (checkout === "success") {
    toast.success("Pagamento completato: il piano PRO si attiva entro pochi secondi");
    refetch();
  } else if (checkout === "cancel") {
    toast("Pagamento annullato, nessun addebito effettuato");
  }
}

function exportErrorMessage(error: unknown): string {
  return isAxiosError(error) && error.response?.status === 429
    ? "Troppe esportazioni ravvicinate, riprova tra un minuto"
    : "Esportazione non riuscita, riprova più tardi";
}

/**
 * A blank field means "leave it as is": only non-empty inputs are sent, so
 * the backend's own null-means-unchanged rule for this endpoint holds.
 */
function changedBankDetails(data: OrganizationBankDetailsFormData): { iban?: string; bic?: string } {
  const payload: { iban?: string; bic?: string } = {};
  if (data.iban !== "") payload.iban = data.iban;
  if (data.bic !== "") payload.bic = data.bic;
  return payload;
}

type Organization = Awaited<ReturnType<typeof organizationService.getMine>>;
type Usage = Awaited<ReturnType<typeof organizationService.getUsage>>;

/** The name, the plan (with the way to ask about Pro, or to manage a subscription) and how many contracts are used. */
function OrganizationFacts({
  organization,
  usage,
  canManageSubscription,
  portalBusy,
  onManageSubscription,
}: Readonly<{
  organization: Organization | undefined;
  usage: Usage | undefined;
  canManageSubscription: boolean;
  portalBusy: boolean;
  onManageSubscription: () => void;
}>) {
  return (
    <>
      <div className="grid gap-1 py-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center border-b border-border">
        <span className="text-sm text-muted-foreground">Nome</span>
        <span className="text-sm font-medium">{organization?.name}</span>
      </div>
      <div className="grid gap-1 py-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center border-b border-border">
        <span className="text-sm text-muted-foreground">Piano</span>
        <span className="flex items-center gap-3">
          <Badge variant="secondary">{organization?.subscriptionTier ? tierLabel(organization.subscriptionTier) : ""}</Badge>
          {/* The Pro plan is not for sale yet (the backend refuses the
              checkout, billing.checkout-enabled): ask instead of buy. */}
          {organization?.subscriptionTier === "FREE" && (
            <Button size="sm" variant="outline" asChild>
              <a href={PRO_INFO_HREF}>Richiedi informazioni sul Pro</a>
            </Button>
          )}
          {canManageSubscription && (
            <Button size="sm" variant="outline" onClick={onManageSubscription} disabled={portalBusy}>
              {portalBusy ? "Reindirizzamento..." : "Gestisci abbonamento"}
            </Button>
          )}
        </span>
      </div>
      {usage && (
        <div className="grid gap-1 py-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
          <span className="text-sm text-muted-foreground">Contratti</span>
          <span className="text-sm font-medium">
            {usage.contractsLimit === null
              ? `${usage.contractsUsed} (illimitati)`
              : `${usage.contractsUsed} / ${usage.contractsLimit}`}
          </span>
        </div>
      )}
    </>
  );
}

/** "Nuovo IBAN" when one is saved already: the field replaces it, it never edits the masked value. */
function replacementLabel(name: string, saved: string | null | undefined): string {
  return saved ? `Nuovo ${name}` : name;
}

/** The saved IBAN or BIC, masked by the API, with the way to remove it. */
function CurrentBankValue({ label, value, onRemove }: Readonly<{ label: string; value: string | null | undefined; onRemove: () => void }>) {
  return (
    <div className="grid gap-1 py-1 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-2">
        {value ? <span className="font-mono">{value}</span> : <span className="text-muted-foreground">Non impostato</span>}
        {value && (
          <button type="button" onClick={onRemove} className="text-xs text-muted-foreground underline hover:text-destructive">
            Rimuovi
          </button>
        )}
      </span>
    </div>
  );
}

export default function OrganizationPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAdmin) router.replace("/dashboard");
  }, [isAdmin, router]);

  const { data: organization, isLoading } = useQuery({
    queryKey: ["organization", "me"],
    queryFn: organizationService.getMine,
    enabled: isAdmin,
  });

  const { data: usage } = useQuery({
    queryKey: ["organization", "me", "usage"],
    queryFn: organizationService.getUsage,
    enabled: isAdmin,
  });

  // Stripe redirects back here with ?checkout=success|cancel. The tier itself
  // only changes when Stripe's webhook reaches the backend, which can land a
  // moment after this redirect -- so refetch rather than assume it's done.
  useEffect(() => {
    if (!isAdmin) return;
    const checkout = new URLSearchParams(window.location.search).get("checkout");
    if (!checkout) return;
    announceCheckout(checkout, () => void queryClient.invalidateQueries({ queryKey: ["organization", "me"] }));
    router.replace("/organization");
  }, [isAdmin, queryClient, router]);

  const portalMutation = useMutation({
    mutationFn: organizationService.openBillingPortal,
    onSuccess: (url) => {
      try {
        redirectToExternal(url);
      } catch {
        // Not a Stripe page: never followed.
        toast.error("Impossibile aprire la gestione dell'abbonamento, riprova più tardi");
      }
    },
    onError: () => toast.error("Impossibile aprire la gestione dell'abbonamento, riprova più tardi"),
  });

  // Only orgs that subscribed through Stripe have something to manage there:
  // a plan granted by hand (internal tier endpoint) has no Stripe customer.
  const canManageSubscription = organization?.subscriptionTier !== "FREE" && organization?.billingPortalAvailable === true;

  // The bank form stays closed until asked for: the account is optional, and
  // it is asked anyway the first time a SEPA payment is prepared.
  const [showBankForm, setShowBankForm] = useState(false);

  // The API returns iban/bic masked (e.g. "IT...3456"), never the full
  // value -- so these inputs are "set a NEW value" fields, not an editable
  // copy of the current one. They always start blank: pre-filling with the
  // masked string would let someone accidentally save "IT...3456" back as
  // if it were a real IBAN.
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationBankDetailsFormData>({
    resolver: zodResolver(organizationBankDetailsSchema),
    defaultValues: { iban: "", bic: "" },
  });

  const updateMutation = useMutation({
    mutationFn: organizationService.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(["organization", "me"], updated);
      toast.success("Dati bancari aggiornati");
      reset({ iban: "", bic: "" });
    },
    onError: () => toast.error("Aggiornamento dei dati bancari non riuscito"),
  });

  const removeMutation = useMutation({
    mutationFn: organizationService.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(["organization", "me"], updated);
      toast.success("Rimosso");
    },
    onError: () => toast.error("Rimozione non riuscita"),
  });

  const exportMutation = useMutation({
    mutationFn: organizationService.exportAll,
    onSuccess: ({ blob, filename }) => {
      downloadBlob(blob, filename);
      toast.success("Archivio scaricato");
    },
    onError: (error) => toast.error(exportErrorMessage(error)),
  });

  const onSubmit = (data: OrganizationBankDetailsFormData) => updateMutation.mutate(changedBankDetails(data));

  const handleRemove = (field: "iban" | "bic") => {
    const label = field === "iban" ? "l'IBAN" : "il BIC";
    if (!window.confirm(`Rimuovere ${label} salvato per questa organizzazione?`)) return;
    removeMutation.mutate({ [field]: "" });
  };

  if (!isAdmin) return null;

  const hasBankDetails = Boolean(organization?.iban || organization?.bic);

  return (
    <div className="max-w-5xl space-y-6 lg:[&_[data-slot=card]]:grid lg:[&_[data-slot=card]]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:[&_[data-slot=card]]:gap-x-8 lg:[&_[data-slot=card]]:items-start lg:[&_[data-slot=card-header]]:pr-0 lg:[&_[data-slot=card-content]]:col-start-2 lg:[&_[data-slot=card-content]]:row-start-1 lg:[&_[data-slot=card-content]]:row-span-2 lg:[&_[data-slot=card-content]]:pl-0 lg:[&_[data-slot=card-footer]]:col-start-2">
      <PageHeader
        title="Organizzazione"
        description="I dati della tua azienda, il piano, il conto da cui paghi i fornitori e i tuoi dati."
        back={{ href: "/settings", label: "Impostazioni" }}
      />

      <Card>
        <CardHeader>
          <CardTitle>Dettagli organizzazione</CardTitle>
          <CardDescription>Informazioni generali dell&apos;account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Caricamento...</p>
          ) : (
            <OrganizationFacts
              organization={organization}
              usage={usage}
              canManageSubscription={canManageSubscription}
              portalBusy={portalMutation.isPending || portalMutation.isSuccess}
              onManageSubscription={() => portalMutation.mutate()}
            />
          )}
        </CardContent>
      </Card>

      <Card id="conto-bonifici" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>Conto per i bonifici ai fornitori</CardTitle>
          <CardDescription>
            Facoltativo. Serve solo se prepari il file del bonifico SEPA da una fattura, nella scheda Fatture di un
            contratto: te lo chiediamo lì la prima volta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!hasBankDetails && !showBankForm ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Nessun conto impostato</span>
              <Button type="button" variant="outline" onClick={() => setShowBankForm(true)}>
                Imposta ora
              </Button>
            </div>
          ) : (
          <>
          <div className="space-y-2 text-sm">
            <CurrentBankValue label="IBAN attuale" value={organization?.iban} onRemove={() => handleRemove("iban")} />
            <CurrentBankValue label="BIC attuale" value={organization?.bic} onRemove={() => handleRemove("bic")} />
            {hasBankDetails && (
              <p className="text-xs text-muted-foreground pt-1">
                Per sicurezza l&apos;IBAN e il BIC completi non vengono mostrati: scrivi un valore nuovo qui sotto
                solo se vuoi sostituirlo.
              </p>
            )}
          </div>

          <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label htmlFor="iban" className="block text-sm font-medium mb-2">
                {replacementLabel("IBAN", organization?.iban)}
              </label>
              <Input
                id="iban"
                {...register("iban")}
                placeholder="es. IT60X0542811101000000123456"
                className={errors.iban ? "border-destructive" : ""}
              />
              {errors.iban && (
                <p className="text-destructive text-sm mt-1">{errors.iban.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="bic" className="block text-sm font-medium mb-2">
                {replacementLabel("BIC / SWIFT", organization?.bic)}{" "}
                <span className="font-normal text-muted-foreground">(facoltativo)</span>
              </label>
              <Input
                id="bic"
                {...register("bic")}
                placeholder="es. UNCRITMMXXX"
                className={errors.bic ? "border-destructive" : ""}
              />
              {errors.bic && (
                <p className="text-destructive text-sm mt-1">{errors.bic.message}</p>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? "Salvataggio..." : "Salva"}
              </Button>
            </div>
          </form>
          </>
          )}
        </CardContent>
      </Card>

      <Card id="esportazione" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>I tuoi dati</CardTitle>
          <CardDescription>
            Scarica in un unico archivio ZIP tutti i dati dell&apos;organizzazione, per conservarli o
            portarli a un altro fornitore.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            L&apos;archivio contiene contratti e loro storico, controparti, valori finanziari e budget,
            utenti e responsabili, fatture, pagamenti SEPA, analisi, notifiche e registro attività in
            formato JSON, insieme ai documenti e alle fatture caricati nei file originali. Le password e
            gli altri dati di accesso non sono inclusi. Vedi la{" "}
            <Link href="/termini" target="_blank" className="underline hover:text-foreground">
              sezione 13 dei Termini
            </Link>
            .
          </p>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => exportMutation.mutate()}
              disabled={exportMutation.isPending}
            >
              {exportMutation.isPending ? "Preparazione dell'archivio..." : "Esporta tutti i dati"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {organization && (
        <DeleteOrganizationCard
          organizationName={organization.name}
          deletionScheduledFor={organization.deletionScheduledFor}
        />
      )}
    </div>
  );
}
