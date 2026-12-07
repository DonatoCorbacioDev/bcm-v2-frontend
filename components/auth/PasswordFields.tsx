"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, Circle } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@/lib/validations/password";

interface PasswordFieldsProps {
  password: string;
  confirm: string;
  onPasswordChange: (value: string) => void;
  onConfirmChange: (value: string) => void;
  passwordLabel?: string;
  error?: string;
}

export function PasswordFields({
  password,
  confirm,
  onPasswordChange,
  onConfirmChange,
  passwordLabel = "Nuova password",
  error,
}: Readonly<PasswordFieldsProps>) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="password">{passwordLabel}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Conferma password</Label>
        <Input
          id="confirm"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={confirm}
          onChange={(e) => onConfirmChange(e.target.value)}
          required
        />
      </div>
      {/* The rules, ticked off while typing: no surprise only after pressing the button. */}
      <ul aria-live="polite" className="space-y-1 text-sm">
        <Rule met={[...password].length >= PASSWORD_MIN_LENGTH}>Almeno {PASSWORD_MIN_LENGTH} caratteri</Rule>
        <Rule met={confirm.length > 0 && password === confirm}>
          {confirm.length > 0 && password !== confirm ? "Le due password non coincidono" : "Le due password coincidono"}
        </Rule>
        <li className="text-muted-foreground">
          Senza il tuo nome utente, il tuo nome, il nome dell&apos;organizzazione o la parola &quot;bcm&quot;.
        </li>
        <li className="text-muted-foreground">Evita password già finite in violazioni note: BCM le controlla.</li>
      </ul>
      {error && <p className="text-sm text-destructive text-center">{error}</p>}
    </>
  );
}

function Rule({ met, children }: Readonly<{ met: boolean; children: React.ReactNode }>) {
  return (
    <li className={`flex items-center gap-2 ${met ? "text-[var(--status-green-fg)]" : "text-muted-foreground"}`}>
      {met ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>
        {children}
        <span className="sr-only">{met ? ": fatto" : ": da fare"}</span>
      </span>
    </li>
  );
}
