/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import api from "@/lib/api";
import { filenameFromContentDisposition } from "@/lib/download";

export interface SepaPaymentBatch {
  id: string;
  contractId: string;
  executionDate: string;
  totalAmount: number;
  currency: string;
  numberOfTransactions: number;
  fileName: string;
  createdAt: string;
}

export interface CreateSepaPaymentPayload {
  invoiceIds: string[];
  executionDate?: string;
}

export const sepaPaymentsService = {
  list: async (contractId: string): Promise<SepaPaymentBatch[]> => {
    const res = await api.get<SepaPaymentBatch[]>(`/contracts/${contractId}/sepa-payments`);
    return res.data;
  },

  /** The bank file, with the name the server gave it (sepa-<contract number>-<date>.xml). */
  create: async (contractId: string, payload: CreateSepaPaymentPayload): Promise<{ blob: Blob; fileName: string }> => {
    const res = await api.post(`/contracts/${contractId}/sepa-payments`, payload, {
      responseType: "blob",
    });
    const fileName = filenameFromContentDisposition(res.headers?.["content-disposition"]) ?? `sepa-${contractId}.xml`;
    return { blob: res.data as Blob, fileName };
  },

  download: async (contractId: string, batchId: string): Promise<Blob> => {
    const res = await api.get(`/contracts/${contractId}/sepa-payments/${batchId}/download`, {
      responseType: "blob",
    });
    return res.data as Blob;
  },
};
