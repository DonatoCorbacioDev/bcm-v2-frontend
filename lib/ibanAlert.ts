/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { HomeAttentionItem } from "@/types";

/** An invoice whose IBAN must be checked before paying: changed from the verified one, or differing between invoices. */
export function isIbanAlert(item: Pick<HomeAttentionItem, "type">): boolean {
  return item.type === "IBAN_CHANGED" || item.type === "IBAN_CONFLICT";
}
