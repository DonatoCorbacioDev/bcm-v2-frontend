/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { counterpartySchema, type CounterpartyFormData } from "@/lib/validations/counterparty.schema";
import { useUpsertCounterparty } from "@/hooks/useUpsertCounterparty";
import { useCounterparties } from "@/hooks/useCounterparties";
import { nameKey, vatKey } from "@/lib/vatNumber";
import type { Counterparty } from "@/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { logError } from "@/lib/logError";
import { conflictMessage } from "@/lib/conflictMessage";

const TYPE_LABELS: Record<CounterpartyFormData["type"], string> = {
  CUSTOMER: "Cliente",
  SUPPLIER: "Fornitore",
  BOTH: "Entrambi",
};

interface CounterpartyFormProps {
  readonly onClose: () => void;
  readonly onSuccess: () => void;
  readonly counterparty?: Counterparty | null;
}

export default function CounterpartyForm({ onClose, onSuccess, counterparty }: CounterpartyFormProps) {
  const isEditing = Boolean(counterparty);
  const upsertMutation = useUpsertCounterparty();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CounterpartyFormData>({
    resolver: zodResolver(counterpartySchema),
    defaultValues: counterparty
      ? {
          name: counterparty.name,
          type: counterparty.type,
          vatNumber: counterparty.vatNumber ?? "",
          taxCode: counterparty.taxCode ?? "",
          address: counterparty.address ?? "",
          postalCode: counterparty.postalCode ?? "",
          city: counterparty.city ?? "",
          province: counterparty.province ?? "",
          country: counterparty.country ?? "",
          contactName: counterparty.contactName ?? "",
          contactEmail: counterparty.contactEmail ?? "",
          contactPhone: counterparty.contactPhone ?? "",
          notes: counterparty.notes ?? "",
        }
      : {
          name: "",
          type: "CUSTOMER",
        },
  });

  // One company, one card. The same VAT number as another counterparty is
  // refused (the backend refuses it too: invoices are matched by VAT
  // number); the same name only warns, two companies can be called alike.
  const { data: others = [] } = useCounterparties();
  const watchedName = useWatch({ control, name: "name" });
  const watchedVat = useWatch({ control, name: "vatNumber" });
  const otherCards = others.filter((c) => c.id !== counterparty?.id);
  const ownVat = vatKey(watchedVat);
  const sameVat = ownVat ? otherCards.find((c) => vatKey(c.vatNumber) === ownVat) : undefined;
  const ownName = nameKey(watchedName);
  const sameName = !sameVat && ownName.length >= 3 ? otherCards.find((c) => nameKey(c.name) === ownName) : undefined;

  const onSubmit = async (data: CounterpartyFormData) => {
    try {
      await upsertMutation.mutateAsync({
        id: counterparty?.id,
        // On an update, the version the form was opened with: refused if someone saved meanwhile.
        payload: counterparty ? { ...data, version: counterparty.version } : data,
      });

      toast.success(isEditing ? "Controparte aggiornata" : "Controparte creata");
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(
        conflictMessage(error) ??
          (isEditing ? "Aggiornamento della controparte non riuscito" : "Creazione della controparte non riuscita")
      );
      logError("Upsert error:", error);
    }
  };

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">
          Nome <span className="text-destructive">*</span>
        </Label>
        <Input id="name" {...register("name")} placeholder="Es. Alfa Srl" aria-describedby={sameName ? "same-name" : undefined} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
        {sameName && (
          <p id="same-name" className="text-sm text-[var(--status-amber-fg)]">
            Esiste già una controparte con questo nome.{" "}
            <Link href={`/counterparties/${sameName.id}`} className="font-medium underline underline-offset-4">Apri la scheda</Link>
            {" "}oppure salva se è un&apos;altra azienda.
          </p>
        )}
      </div>

      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <div className="space-y-2">
            <Label htmlFor="type">
              Tipo <span className="text-destructive">*</span>
            </Label>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="type">
                <SelectValue placeholder="Seleziona il tipo" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* istanbul ignore next: type always has a value from the Select (defaults to CUSTOMER), so this can't actually trigger */errors.type && <p className="text-sm text-destructive">{errors.type.message}</p>}
          </div>
        )}
      />

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="vatNumber">Partita IVA</Label>
          <Input
            id="vatNumber"
            {...register("vatNumber")}
            placeholder="es. IT01234567890"
            aria-invalid={sameVat ? true : undefined}
            aria-describedby={sameVat ? "same-vat" : undefined}
          />
          {errors.vatNumber && <p className="text-sm text-destructive">{errors.vatNumber.message}</p>}
          {sameVat && (
            <p id="same-vat" className="text-sm text-destructive">
              Esiste già «{sameVat.name}» con questa partita IVA.{" "}
              <Link href={`/counterparties/${sameVat.id}`} className="font-medium underline underline-offset-4">Apri la scheda</Link>
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="taxCode">Codice fiscale</Label>
          <Input id="taxCode" {...register("taxCode")} />
          {errors.taxCode && <p className="text-sm text-destructive">{errors.taxCode.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Indirizzo</Label>
        <Input id="address" {...register("address")} placeholder="es. Via Roma 12" />
        {errors.address && <p className="text-sm text-destructive">{errors.address.message}</p>}
      </div>

      {/* Filled in from the supplier's first electronic invoice when empty. */}
      <div className="grid grid-cols-2 sm:grid-cols-[7rem_1fr_5rem_5rem] gap-4">
        <div className="space-y-2">
          <Label htmlFor="postalCode">CAP</Label>
          <Input id="postalCode" inputMode="numeric" {...register("postalCode")} placeholder="20121" />
          {errors.postalCode && <p className="text-sm text-destructive">{errors.postalCode.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">Comune</Label>
          <Input id="city" {...register("city")} placeholder="Milano" />
          {errors.city && <p className="text-sm text-destructive">{errors.city.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="province">Provincia</Label>
          <Input id="province" maxLength={2} {...register("province")} placeholder="MI" />
          {errors.province && <p className="text-sm text-destructive">{errors.province.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="country">Nazione</Label>
          <Input id="country" maxLength={2} {...register("country")} placeholder="IT" />
          {errors.country && <p className="text-sm text-destructive">{errors.country.message}</p>}
        </div>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        Per i fornitori, se vuoti, si compilano dalla prima fattura elettronica.
      </p>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="contactName">Referente</Label>
          <Input id="contactName" {...register("contactName")} />
          {errors.contactName && <p className="text-sm text-destructive">{errors.contactName.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contactEmail">Email referente</Label>
          <Input id="contactEmail" type="email" {...register("contactEmail")} />
          {errors.contactEmail && <p className="text-sm text-destructive">{errors.contactEmail.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contactPhone">Telefono referente</Label>
          <Input id="contactPhone" {...register("contactPhone")} />
          {errors.contactPhone && <p className="text-sm text-destructive">{errors.contactPhone.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Note</Label>
        <Textarea id="notes" {...register("notes")} rows={3} />
        {errors.notes && <p className="text-sm text-destructive">{errors.notes.message}</p>}
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" disabled={isSubmitting || Boolean(sameVat)}>
          {(() => {
            /* istanbul ignore next */
            if (isSubmitting) return "Salvataggio...";
            if (isEditing) return "Aggiorna";
            return "Crea";
          })()}
        </Button>
      </div>
    </form>
  );
}
