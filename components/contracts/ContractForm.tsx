"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import type { Contract } from "@/types";
import { useUpsertContract } from "@/hooks/useUpsertContract";
import { useBusinessAreas } from "@/hooks/useBusinessAreas";
import { useManagers } from "@/hooks/useManagers";
import { useCounterparties } from "@/hooks/useCounterparties";
import { useFinancialTypes } from "@/hooks/useFinancialTypes";
import { useAuthStore } from "@/store/authStore";
import { conflictMessage } from "@/lib/conflictMessage";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BILLING_FREQUENCY_LABELS, computeNoticeDeadline, contractStatusOptions } from "@/lib/statusConfig";
import { SelectField } from "@/components/shared/SelectField";
import { NewCategoryInline } from "@/components/contracts/NewCategoryInline";

import { contractSchema, type ContractFormData } from "@/lib/validations/contract.schema";
import { logError } from "@/lib/logError";
import { SHOW_TERMS_READING } from "@/lib/featureFlags";

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** The responsabile a new contract starts with: whoever is creating it, when they are one, else the only one there is. */
function defaultManagerId(managers: readonly { id: string }[], ownManagerId: string | null | undefined): string | undefined {
  if (ownManagerId && managers.some((m) => m.id === ownManagerId)) return ownManagerId;
  return managers.length === 1 ? managers[0].id : undefined;
}

/** Costs before revenues, then by name, as the categories are listed in the form. */
function costsFirstThenByName(a: { name: string; category?: string }, b: { name: string; category?: string }): number {
  if (a.category === b.category) return a.name.localeCompare(b.name, "it");
  return a.category === "COST" ? -1 : 1;
}

interface ContractFormProps {
  readonly onClose: () => void;
  readonly onSuccess?: () => void;
  readonly contract?: Contract | null;
}

/**
 * Loads the reference data, then mounts the form: only once it is here can the
 * form's starting values include the single area or responsabile there is.
 */
export default function ContractForm(props: ContractFormProps) {
  // Reference data via React Query
  const businessAreasQuery = useBusinessAreas();
  const managersQuery = useManagers();
  const counterpartiesQuery = useCounterparties();
  const financialTypesQuery = useFinancialTypes();

  /* istanbul ignore next */
  const businessAreas = businessAreasQuery.data ?? [];
  /* istanbul ignore next */
  const managers = managersQuery.data ?? [];
  /* istanbul ignore next */
  const counterparties = counterpartiesQuery.data ?? [];
  /* istanbul ignore next */
  const financialTypes = financialTypesQuery.data ?? [];

  const isReferenceLoading =
    businessAreasQuery.isLoading || managersQuery.isLoading || counterpartiesQuery.isLoading
    || financialTypesQuery.isLoading;
  const isReferenceError =
    businessAreasQuery.isError || managersQuery.isError || counterpartiesQuery.isError
    || financialTypesQuery.isError;

  if (isReferenceLoading) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        Caricamento dati del form...
      </div>
    );
  }

  if (isReferenceError) {
    return (
      <div className="py-8 text-center text-sm text-destructive">
        Impossibile caricare reparti/responsabili/controparti.
      </div>
    );
  }

  return (
    <ContractFormFields
      {...props}
      businessAreas={businessAreas}
      managers={managers}
      counterparties={counterparties}
      financialTypes={financialTypes}
    />
  );
}

interface ContractFormFieldsProps extends ContractFormProps {
  readonly businessAreas: { id: string; name: string }[];
  readonly managers: { id: string; firstName: string; lastName: string }[];
  readonly counterparties: { id: string; name: string; type?: string }[];
  readonly financialTypes: { id: string; name: string; category?: string }[];
}

function ContractFormFields({
  onClose,
  onSuccess,
  contract,
  businessAreas,
  managers,
  counterparties,
  financialTypes,
}: ContractFormFieldsProps) {
  const upsertMutation = useUpsertContract();
  const ownManagerId = useAuthStore((state) => state.user?.managerId);
  // Categories are an admin's to create (the endpoint is admin only).
  const canAddCategory = useAuthStore((state) => state.user?.role === "ADMIN");

  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
    getValues,
    setValue,
  } = useForm<ContractFormData>({
    resolver: zodResolver(contractSchema),
    defaultValues: contract
      ? {
          counterpartyId: contract.counterpartyId,
          contractNumber: contract.contractNumber,
          // Saved without them, the API sends null; the inputs hold text.
          wbsCode: contract.wbsCode ?? "",
          projectName: contract.projectName ?? "",
          startDate: contract.startDate,
          endDate: contract.endDate,
          status: contract.status,
          areaId: contract.areaId,
          managerId: contract.managerId,
          financialTypeId: contract.financialTypeId ?? undefined,
          annualValue: contract.annualValue ?? undefined,
          billingFrequency: contract.billingFrequency ?? undefined,
          autoRenew: contract.autoRenew ?? undefined,
          noticeDays: contract.noticeDays ?? undefined,
          renewalMonths: contract.renewalMonths ?? undefined,
        }
      : {
          status: "ACTIVE",
          // A single area: nothing to choose, so it's chosen already. The
          // responsabile is whoever is creating the contract (when they are
          // one), else the only one there is.
          areaId: businessAreas.length === 1 ? businessAreas[0].id : undefined,
          managerId: defaultManagerId(managers, ownManagerId),
        },
  });

  // A supplier's contract is a cost, a customer's a revenue: the category
  // follows the counterparty, unless one is chosen already (or the
  // counterparty is both, when there is nothing to infer). Only when that
  // kind has a single category: with several (Affitto, Software e
  // licenze...) picking the first would be a guess, so the user chooses.
  const kindOf = (counterpartyId: string | undefined) => {
    const type = counterparties.find((cp) => String(cp.id) === counterpartyId)?.type;
    if (type === "SUPPLIER") return "COST";
    return type === "CUSTOMER" ? "REVENUE" : null;
  };
  const preselectCategory = (counterpartyId: string) => {
    if (getValues("financialTypeId")) return;
    const category = kindOf(counterpartyId);
    const matches = category ? financialTypes.filter((ft) => ft.category === category) : [];
    if (matches.length === 1) setValue("financialTypeId", String(matches[0].id), { shouldDirty: true });
  };
  const watchedCounterpartyId = useWatch({ control, name: "counterpartyId" });

  const autoRenew = useWatch({ control, name: "autoRenew" });
  const watchedEndDate = useWatch({ control, name: "endDate" });
  const watchedNoticeDays = useWatch({ control, name: "noticeDays" });
  const noticeDeadline = autoRenew ? computeNoticeDeadline(watchedEndDate, watchedNoticeDays) : null;
  const noticeDeadlinePassed = noticeDeadline !== null && noticeDeadline < startOfToday();

  const onSubmit = async (formData: ContractFormData) => {
    // An emptied optional text field means "not set", not an empty string.
    const data = {
      ...formData,
      wbsCode: formData.wbsCode || undefined,
      projectName: formData.projectName || undefined,
    };
    try {
      /* istanbul ignore else */
      if (contract) {
        await upsertMutation.mutateAsync({
          mode: "update",
          id: contract.id,
          // The version the form was opened with: refused if someone saved meanwhile.
          payload: { ...data, version: contract.version },
        });
        toast.success("Contratto aggiornato");
      } else {
        await upsertMutation.mutateAsync({
          mode: "create",
          payload: data,
        });
        toast.success("Contratto creato");
      }

      /* istanbul ignore next */
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(
        conflictMessage(error) ??
          /* istanbul ignore next */
          (contract?.id ? "Aggiornamento del contratto non riuscito" : "Creazione del contratto non riuscita")
      );
      logError("Save error:", error);
    }
  };

  const submitLabel = useMemo(() => {
    /* istanbul ignore next */
    if (upsertMutation.isPending) return "Salvataggio...";
    return contract?.id ? "Aggiorna contratto" : "Crea contratto";
  }, [upsertMutation.isPending, contract?.id]);

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Counterparty (Controller) */}
      <Controller
        control={control}
        name="counterpartyId"
        render={({ field }) => (
          <SelectField
            id="counterpartyId"
            label={<>Controparte <span className="text-destructive">*</span></>}
            value={field.value ? String(field.value) : ""}
            onValueChange={/* istanbul ignore next */ (value) => {
              field.onChange(value);
              preselectCategory(value);
            }}
            placeholder="Seleziona la controparte"
            options={counterparties.map((cp) => ({ value: String(cp.id), label: cp.name }))}
            error={errors.counterpartyId?.message}
          />
        )}
      />

      {/* Contract Number */}
      <div className="space-y-2">
        <Label htmlFor="contractNumber">
          Numero contratto <span className="text-destructive">*</span>
        </Label>
        <Input
          id="contractNumber"
          {...register("contractNumber")}
          placeholder="es. CTR-001"
        />
        {errors.contractNumber && (
          <p className="text-sm text-destructive">
            {errors.contractNumber.message}
          </p>
        )}
      </div>

      {/* Oggetto: what the contract is about (projectName in the API) */}
      <div className="space-y-2">
        <Label htmlFor="projectName">Oggetto</Label>
        <Input
          id="projectName"
          {...register("projectName")}
          placeholder="es. Manutenzione impianti"
        />
        {errors.projectName && (
          <p className="text-sm text-destructive">{errors.projectName.message}</p>
        )}
      </div>

      {/* Dates Row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="startDate">
            Data inizio <span className="text-destructive">*</span>
          </Label>
          <Input id="startDate" type="date" {...register("startDate")} />
          {errors.startDate && (
            <p className="text-sm text-destructive">{errors.startDate.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="endDate">
            Data fine <span className="text-destructive">*</span>
          </Label>
          <Input id="endDate" type="date" {...register("endDate")} />
          {errors.endDate && (
            <p className="text-sm text-destructive">{errors.endDate.message}</p>
          )}
        </div>
      </div>

      {/* Status (Controller) */}
      <Controller
        control={control}
        name="status"
        render={({ field }) => (
          <SelectField
            id="status"
            label={<>Stato <span className="text-destructive">*</span></>}
            value={field.value}
            onValueChange={field.onChange}
            placeholder="Seleziona lo stato"
            options={contractStatusOptions(contract?.status)}
            error={/* istanbul ignore next */ errors.status?.message}
          />
        )}
      />

      {/* Business Area (Controller) */}
      <Controller
        control={control}
        name="areaId"
        render={({ field }) => (
          <SelectField
            id="areaId"
            label={<>Reparto <span className="text-destructive">*</span></>}
            value={field.value ? String(field.value) : ""}
            onValueChange={/* istanbul ignore next */ (value) => field.onChange(value)}
            placeholder="Seleziona il reparto"
            options={businessAreas.map((area) => ({ value: String(area.id), label: area.name }))}
            error={errors.areaId?.message}
          />
        )}
      />

      {/* Manager (Controller) */}
      <Controller
        control={control}
        name="managerId"
        render={({ field }) => (
          <SelectField
            id="managerId"
            label={<>Responsabile <span className="text-destructive">*</span></>}
            value={field.value ? String(field.value) : ""}
            onValueChange={/* istanbul ignore next */ (value) => field.onChange(value)}
            placeholder="Seleziona il responsabile"
            options={managers.map((m) => ({ value: String(m.id), label: `${m.firstName} ${m.lastName}` }))}
            error={errors.managerId?.message}
          />
        )}
      />

      {/* Tacit renewal (optional) — the date that matters is the last day to
          give notice, not the end date: BCM warns before it. The user states
          the terms; BCM only does the arithmetic. */}
      <div className="space-y-4 rounded-lg border border-border p-4">
        <div>
          <p className="text-sm font-medium text-foreground">Rinnovo e disdetta</p>
          <p className="text-xs text-muted-foreground mt-1">
            Spunta se alla scadenza il contratto riparte da solo: BCM calcola entro quando disdirlo e ti avvisa prima.
            Senza questa informazione BCM non può avvisarti in tempo.
            {SHOW_TERMS_READING && " Se non la sai, dopo il salvataggio carica il PDF e BCM la legge per te."}
          </p>
        </div>

        <Controller
          control={control}
          name="autoRenew"
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <Checkbox
                id="autoRenew"
                checked={field.value === true}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              <Label htmlFor="autoRenew" className="font-normal">
                Si rinnova da solo se non lo disdici (rinnovo tacito)
              </Label>
            </div>
          )}
        />

        {autoRenew && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="noticeDays">Preavviso per la disdetta (giorni)</Label>
                <Input
                  id="noticeDays"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  aria-describedby="noticeDays-hint"
                  {...register("noticeDays", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
                  placeholder="es. 90"
                />
                <p id="noticeDays-hint" className="text-xs text-muted-foreground">
                  Quelli indicati nel contratto
                </p>
                {errors.noticeDays && (
                  <p className="text-sm text-destructive">{errors.noticeDays.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="renewalMonths">Durata del rinnovo (mesi)</Label>
                <Input
                  id="renewalMonths"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  {...register("renewalMonths", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
                  placeholder="es. 12"
                />
                {errors.renewalMonths && (
                  <p className="text-sm text-destructive">{errors.renewalMonths.message}</p>
                )}
              </div>
            </div>
            {noticeDeadline && (
              <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground" aria-live="polite">
                Ultimo giorno per disdire:{" "}
                <strong>
                  {noticeDeadline.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}
                </strong>
              </p>
            )}
            {/* A warning, not an error: a deadline already gone is a real
                situation worth recording, BCM just says what it means. */}
            {noticeDeadlinePassed && (
              <output
                className="block rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
              >
                Il termine per disdire è già passato: salvo accordi con la controparte, il contratto si rinnoverà.
              </output>
            )}
          </>
        )}
      </div>

      {/* Financial terms (optional) — when all three are set, the backend
          auto-generates this contract's financial values instead of
          requiring them to be entered one row at a time. */}
      <div className="space-y-4 rounded-lg border border-border p-4">
        <div>
          <p className="text-sm font-medium text-foreground">Valori economici (opzionale)</p>
          <p className="text-xs text-muted-foreground mt-1">
            Se compilati, i valori finanziari del contratto vengono generati automaticamente.
          </p>
        </div>

        <Controller
          control={control}
          name="financialTypeId"
          render={({ field }) => (
            <SelectField
              id="financialTypeId"
              label="Categoria (costo o ricavo)"
              value={field.value ? String(field.value) : ""}
              onValueChange={/* istanbul ignore next */ (value) => field.onChange(value)}
              placeholder="Seleziona la categoria"
              options={[...financialTypes]
                .sort(costsFirstThenByName)
                .map((ft) => ({ value: String(ft.id), label: `${ft.name} (${ft.category === "REVENUE" ? "ricavo" : "costo"})` }))}
              // The schema's all-or-nothing refine always attaches its error to
              // annualValue (see contract.schema.ts) — financialTypeId has no
              // validator of its own, so this can never actually be set.
              error={/* istanbul ignore next */ errors.financialTypeId?.message}
            />
          )}
        />
        {canAddCategory && (
          <NewCategoryInline
            defaultKind={kindOf(watchedCounterpartyId ? String(watchedCounterpartyId) : undefined) ?? "COST"}
            onCreated={(id) => setValue("financialTypeId", id, { shouldDirty: true })}
          />
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="annualValue">Valore annuo (€, IVA esclusa)</Label>
            <Input
              id="annualValue"
              type="number"
              step="0.01"
              // Not valueAsNumber: an empty optional number input reads as
              // NaN through that path (even untouched), which would fail
              // Zod's z.number() check instead of being treated as unset.
              {...register("annualValue", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
              placeholder="es. 36000"
            />
            {errors.annualValue && (
              <p className="text-sm text-destructive">{errors.annualValue.message}</p>
            )}
          </div>

          <Controller
            control={control}
            name="billingFrequency"
            render={({ field }) => (
              <SelectField
                id="billingFrequency"
                label="Frequenza fatturazione"
                value={field.value ?? ""}
                onValueChange={field.onChange}
                placeholder="Seleziona la frequenza"
                options={Object.entries(BILLING_FREQUENCY_LABELS).map(([value, label]) => ({ value, label }))}
                // Same as financialTypeId above — the refine's error always
                // lands on annualValue, never on this field.
                error={/* istanbul ignore next */ errors.billingFrequency?.message}
              />
            )}
          />
        </div>
      </div>

      {/* Bookkeeping data few contracts have: out of the way, but open when
          the contract already has some. */}
      <details className="rounded-lg border border-border p-4" open={Boolean(contract?.wbsCode)}>
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Altri dati (opzionale)
        </summary>
        <div className="mt-4 space-y-2">
          <Label htmlFor="wbsCode">Codice WBS</Label>
          <Input
            id="wbsCode"
            {...register("wbsCode")}
            placeholder="es. WBS-001"
          />
          {errors.wbsCode && (
            <p className="text-sm text-destructive">{errors.wbsCode.message}</p>
          )}
        </div>
      </details>

      {/* Buttons */}
      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" disabled={upsertMutation.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
