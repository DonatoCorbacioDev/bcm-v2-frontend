/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import type { ElectronicInvoice } from "@/types";

/** The Italian VAT rates a supplier invoice can carry. */
const RATES = [22, 10, 5, 4] as const;

/**
 * A contract's VAT rate, read from its latest supplier invoice (VAT over
 * taxable amount, rounded to a real Italian rate). Null when there is no
 * invoice to read it from, a credit note only, no VAT (0%, reverse charge)
 * or a mix of rates on one invoice: then BCM does not guess, it says "+ IVA".
 * The user never types a rate.
 */
export function vatRateFromInvoices(invoices: readonly ElectronicInvoice[] | undefined): number | null {
  const latest = (invoices ?? [])
    .filter((i) => i.documentType !== "TD04" && (i.taxableAmount ?? 0) > 0 && (i.vatAmount ?? 0) > 0)
    .sort((a, b) => (b.invoiceDate ?? "").localeCompare(a.invoiceDate ?? ""))[0];
  if (!latest) return null;
  const percent = ((latest.vatAmount as number) / (latest.taxableAmount as number)) * 100;
  return RATES.find((r) => Math.abs(r - percent) <= 0.5) ?? null;
}

/** The amount with VAT added, to the cent. */
export function withVat(amount: number, rate: number): number {
  return Math.round(amount * (100 + rate)) / 100;
}
