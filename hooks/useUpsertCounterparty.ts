/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { counterpartiesService, type CounterpartyUpsertPayload } from "@/services/counterparties.service";
import { referenceQueryKeys } from "@/hooks/queries/reference.queryKeys";

type UpsertCounterpartyParams = {
  id?: string;
  payload: CounterpartyUpsertPayload;
};

export function useUpsertCounterparty() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: UpsertCounterpartyParams) => {
      return id
        ? counterpartiesService.update(id, payload)
        : counterpartiesService.create(payload);
    },
    onSuccess: (_saved, { id }) => {
      void queryClient.invalidateQueries({ queryKey: referenceQueryKeys.counterparties });
      // The detail page reads its own copy: an edit made there shows at once.
      if (id) void queryClient.invalidateQueries({ queryKey: ["counterparty", id] });
    },
  });
}
