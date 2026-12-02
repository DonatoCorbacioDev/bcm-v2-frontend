"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MailQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usersService, type PendingInvite } from "@/services/users.service";
import { usersQueryKeys } from "@/hooks/useUsers";
import { apiErrorMessage } from "@/lib/apiError";

/** Under ["users", ...]: an invitation sent from the form refreshes this list too. */
export const pendingInvitesKey = [...usersQueryKeys.all, "invites"] as const;

/** "scade domani alle 11:02", "scade il 3 dicembre alle 9:15". */
export function expiresLabel(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(at) - startOf(now)) / 86_400_000);
  if (days <= 0) return `scade oggi alle ${time}`;
  if (days === 1) return `scade domani alle ${time}`;
  return `scade il ${at.toLocaleDateString("it-IT", { day: "numeric", month: "long" })} alle ${time}`;
}

/**
 * Invitations sent and not accepted yet, each with "Annulla invito": an
 * invitation sent by mistake (or by someone who should not have) stops
 * working at once. Shown only while there is one.
 */
export function PendingInvites() {
  const queryClient = useQueryClient();
  const { data: invites = [] } = useQuery({ queryKey: pendingInvitesKey, queryFn: usersService.pendingInvites });
  const [toCancel, setToCancel] = useState<PendingInvite | null>(null);

  const cancel = useMutation({
    mutationFn: (id: string) => usersService.cancelInvite(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: pendingInvitesKey });
      toast.success("Invito annullato: il link non funziona più");
      setToCancel(null);
    },
    onError: async (error) => toast.error(await apiErrorMessage(error, "Annullamento dell'invito non riuscito")),
  });

  if (invites.length === 0) return null;

  return (
    <section aria-labelledby="pending-invites" className="rounded-xl border border-border bg-card p-5">
      <h2 id="pending-invites" className="flex items-center gap-2 text-base font-semibold text-foreground">
        <MailQuestion className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        Inviti in attesa
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Persone invitate che non hanno ancora scelto la password. Se un invito non doveva partire, annullalo.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {invites.map((invite) => (
          <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{invite.email}</p>
              <p className="text-sm text-muted-foreground">
                {invite.managerName ? `Responsabile: ${invite.managerName}, ` : ""}
                {expiresLabel(invite.expiresAt)}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setToCancel(invite)}>
              Annulla invito
            </Button>
          </li>
        ))}
      </ul>

      {/* No DialogTrigger: Radix calls this only to close the dialog (Escape, the X). Not while cancelling. */}
      <Dialog open={toCancel != null} onOpenChange={() => { if (!cancel.isPending) setToCancel(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annullare l&apos;invito?</DialogTitle>
            <DialogDescription>
              Il link mandato a <span className="font-semibold">{toCancel?.email}</span> smetterà subito di funzionare.
              Potrai sempre invitare di nuovo questa persona.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setToCancel(null)} disabled={cancel.isPending}>
              Lascia l&apos;invito
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => toCancel && cancel.mutate(toCancel.id)}
              disabled={cancel.isPending}
            >
              Annulla invito
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
