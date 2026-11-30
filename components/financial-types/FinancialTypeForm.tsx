/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { financialTypeSchema, type FinancialTypeFormData } from "@/lib/validations/financialType.schema";
import { useUpsertFinancialType } from "@/hooks/useUpsertFinancialType";
import type { FinancialType } from "@/types";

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

interface FinancialTypeFormProps {
  readonly onClose: () => void;
  readonly onSuccess: () => void;
  readonly financialType?: FinancialType | null;
}

/** "Costo" or "Ricavo", in the words the form and the list use. */
export const FINANCIAL_KIND_LABELS = { COST: "Costo (una spesa)", REVENUE: "Ricavo (un'entrata)" } as const;

export default function FinancialTypeForm({ onClose, onSuccess, financialType }: FinancialTypeFormProps) {
  const isEditing = Boolean(financialType);
  const upsertMutation = useUpsertFinancialType();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FinancialTypeFormData>({
    resolver: zodResolver(financialTypeSchema),
    defaultValues: financialType
      ? { name: financialType.name, description: financialType.description ?? "", category: financialType.category }
      : { name: "", description: "", category: "COST" },
  });

  const onSubmit = async (data: FinancialTypeFormData) => {
    try {
      await upsertMutation.mutateAsync({ id: financialType?.id, payload: data });
      toast.success(isEditing ? "Categoria aggiornata" : "Categoria creata");
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(isEditing ? "Aggiornamento della categoria non riuscito" : "Creazione della categoria non riuscita");
      logError("Upsert error:", error);
    }
  };

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <label htmlFor="name" className="block text-sm font-medium mb-2">
          Nome *
        </label>
        <Input
          id="name"
          {...register("name")}
          placeholder="Es. Licenze software"
          className={errors.name ? "border-destructive" : ""}
        />
        {errors.name && (
          <p className="text-destructive text-sm mt-1">{errors.name.message}</p>
        )}
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium mb-2">
          Descrizione <span className="font-normal text-muted-foreground">(facoltativa)</span>
        </label>
        <Textarea
          id="description"
          {...register("description")}
          placeholder="Solo se il nome non basta, es. Microsoft 365 e gestionale"
          rows={3}
          className={errors.description ? "border-destructive" : ""}
        />
        {errors.description && (
          <p className="text-destructive text-sm mt-1">{errors.description.message}</p>
        )}
      </div>

      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <div>
            <Label htmlFor="category" className="block text-sm font-medium mb-2">
              Tipo *
            </Label>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="category" aria-label="Tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="COST">{FINANCIAL_KIND_LABELS.COST}</SelectItem>
                <SelectItem value="REVENUE">{FINANCIAL_KIND_LABELS.REVENUE}</SelectItem>
              </SelectContent>
            </Select>
            {/* istanbul ignore next */errors.category && (
              <p className="text-destructive text-sm mt-1">{errors.category.message}</p>
            )}
          </div>
        )}
      />

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" disabled={isSubmitting}>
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
