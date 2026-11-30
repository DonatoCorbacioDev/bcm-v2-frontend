"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { LogoMark } from "@/components/layout/Logo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      await api.post("/auth/forgot-password", { email });
      setSubmitted(true);
    } catch {
      setError("Si è verificato un errore. Riprova.");
    } finally {
      setIsLoading(false);
    }
  };

  const inner = submitted ? (
    <Card>
      <CardHeader className="space-y-1">
        <LogoMark className="h-12 w-12 mx-auto mb-2" />
        <h1 className="text-2xl font-bold text-center">Controlla la tua email</h1>
        <CardDescription className="text-center">
          Se esiste un account per <span className="font-medium">{email}</span>, abbiamo inviato un link per reimpostare la password.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center">
        <Link href="/login" className="text-sm text-primary hover:underline dark:text-[var(--accent-foreground)]">
          Torna al login
        </Link>
      </CardContent>
    </Card>
  ) : (
    <Card>
      <CardHeader className="space-y-1">
        <h1 className="text-2xl font-bold text-center">Password dimenticata</h1>
        <CardDescription className="text-center">
          Inserisci la tua email e ti invieremo un link per reimpostare la password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="nome@ente.it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Invio in corso…" : "Invia link di reset"}
          </Button>
          <div className="text-center">
            <Link href="/login" className="text-sm text-primary hover:underline dark:text-[var(--accent-foreground)]">
              Torna al login
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );

  return (
    <main id="main-content" className="flex-1 flex items-center justify-center p-8">
      <div className="w-full max-w-md">{inner}</div>
    </main>
  );
}
