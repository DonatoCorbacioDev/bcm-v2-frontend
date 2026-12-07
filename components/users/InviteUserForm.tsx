"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { useManagers } from "@/hooks/useManagers";
import { useRoles } from "@/hooks/useRoles";
import { usersService, type InviteResult, type InviteUserPayload } from "@/services/users.service";
import { apiErrorMessage } from "@/lib/apiError";
import { usersQueryKeys } from "@/hooks/useUsers";
import { roleLabel } from "@/lib/roleLabels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface InviteUserFormProps {
  readonly onClose: () => void;
}

export default function InviteUserForm({ onClose }: InviteUserFormProps) {
  const { data: managers = [] } = useManagers();
  const { data: roles = [] } = useRoles();
  // The invite endpoint only ever accepts MANAGER (UserService.inviteUser
  // rejects anything else) — offering ADMIN here would always fail on submit.
  const inviteableRoles = roles.filter((r) => r.role === "MANAGER");
  const queryClient = useQueryClient();

  const [form, setForm] = useState<InviteUserPayload>({
    username: "",
    // The only role an invitation can give: chosen already.
    role: "MANAGER",
    managerId: "",
  });
  // After sending: who was invited and the link, kept on screen to copy.
  const [sent, setSent] = useState<(InviteResult & { to: string }) | null>(null);

  const mutation = useMutation({
    mutationFn: () => usersService.invite(form),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      setSent({ ...result, to: form.username });
    },
    onError: async (error) => {
      toast.error(await apiErrorMessage(error, "Invio dell'invito non riuscito."));
    },
  });

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiato");
    } catch {
      toast.error("Copia non riuscita: seleziona il link e copialo a mano");
    }
  };

  if (sent) {
    return (
      <div className="space-y-4 pt-2">
        <p className={sent.emailSent ? "text-sm text-foreground" : "text-sm text-[var(--status-amber-fg)]"}>
          {sent.emailSent ? (
            <>Invito inviato a <strong>{sent.to}</strong>. Il link per entrare vale 24 ore e si usa una volta sola.</>
          ) : (
            <>L&apos;email a <strong>{sent.to}</strong> non è partita. L&apos;invito però è pronto: copia il link e mandalo tu.</>
          )}
        </p>
        <div className="space-y-2">
          <Label htmlFor="invite-link">
            {sent.emailSent ? "Se l'email non arriva, manda questo link" : "Link di invito"}
          </Label>
          <div className="flex gap-2">
            <Input id="invite-link" readOnly value={sent.inviteLink} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
            <Button type="button" variant="outline" onClick={() => void copyLink(sent.inviteLink)}>
              Copia link
            </Button>
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button type="button" onClick={onClose}>
            Fatto
          </Button>
        </div>
      </div>
    );
  }

  // The colleague is usually the manager chosen: their email goes in the email
  // field, unless someone has typed a different address there.
  const chooseManager = (managerId: string) => {
    const previousEmail = managers.find((m) => m.id === form.managerId)?.email ?? "";
    const email = managers.find((m) => m.id === managerId)?.email ?? "";
    const keepTyped = form.username !== "" && form.username !== previousEmail;
    setForm({ ...form, managerId, username: keepTyped ? form.username : email });
  };

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.username || !form.role || !form.managerId) {
      toast.error("Compila tutti i campi.");
      return;
    }
    mutation.mutate();
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="invite-username">Email</Label>
        <Input
          id="invite-username"
          type="email"
          placeholder="user@example.com"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="invite-role">Ruolo</Label>
        <select
          id="invite-role"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="w-full px-3 py-2 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          required
        >
          <option value="">Seleziona un ruolo</option>
          {inviteableRoles.map((r) => (
            <option key={r.id} value={r.role}>
              {roleLabel(r.role)}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="invite-manager">Responsabile</Label>
        <select
          id="invite-manager"
          value={form.managerId || ""}
          onChange={(e) => chooseManager(e.target.value)}
          className="w-full px-3 py-2 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          required
        >
          <option value="">Seleziona un responsabile</option>
          {managers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.firstName} {m.lastName}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Non è nell&apos;elenco?{" "}
          <Link href="/managers" className="font-medium text-primary underline-offset-4 hover:underline">
            Aggiungilo prima tra i responsabili
          </Link>
          .
        </p>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {/* istanbul ignore next */mutation.isPending ? "Invio in corso..." : "Invia invito"}
        </Button>
      </div>
    </form>
  );
}
