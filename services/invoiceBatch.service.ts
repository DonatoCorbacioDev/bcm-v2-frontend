/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import api from "@/lib/api";

/** What became of one invoice of a batch (InvoiceBatchStatus on the backend). */
export type InvoiceBatchStatus = "ASSIGNED" | "DUPLICATE" | "NO_CONTRACT" | "AMBIGUOUS" | "UNREADABLE" | "REFUSED";

/** One line of a batch upload's report. */
export interface InvoiceBatchItem {
  fileName: string;
  status: InvoiceBatchStatus;
  /** Why, in the user's words; null when it simply went in. */
  message: string | null;
  supplierName: string | null;
  supplierVatNumber: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  /** IVA esclusa. */
  taxableAmount: number | null;
  contractId: string | null;
  contractNumber: string | null;
  counterpartyId: string | null;
  ibanChanged: boolean;
}

/** Up to 100 invoices in one go: each is checked, read and stored, so give it time. */
const BATCH_TIMEOUT_MS = 3 * 60_000;

export const invoiceBatchService = {
  /** The month's invoices: .xml, .p7m, or the Cassetto fiscale's .zip. */
  upload: async (files: readonly File[]): Promise<InvoiceBatchItem[]> => {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    const res = await api.post<InvoiceBatchItem[]>("/invoices/batch", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: BATCH_TIMEOUT_MS,
    });
    return res.data;
  },
};
