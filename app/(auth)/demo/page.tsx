"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/layout/Logo";
import { useAuth } from "@/hooks/useAuth";
import { demoCredentials, demoRoleFrom } from "@/lib/demo";
import { refreshAccessToken } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

/**
 * The landing's "Prova la demo" lands here and goes straight in: no form,
 * the demo's credentials are public. As the responsabile, or as the
 * administrator who only looks when the link says so (/demo?as=admin, the
 * switch in the demo's banner): whoever is signed in is signed out first,
 * so the two demo sessions never mix. If signing in fails (the nightly reset
 * running, the rate limit), it says so and offers to retry or to use the
 * login page.
 */
export default function DemoPage() {
  const router = useRouter();
  const { login, logout, isAuthenticated } = useAuth();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const enter = async () => {
    setFailed(false);
    const session = useAuthStore.getState();
    if (isAuthenticated || session.isAuthenticated) {
      // Loaded from scratch over a session from before (the other demo
      // account), which SessionGuard is restoring with the refresh cookie:
      // join that refresh (refreshAccessToken shares the one in flight) and
      // end it before this login, or its answer, arriving after the login,
      // brings the previous account back.
      if (!session.accessToken) {
        await refreshAccessToken().then(session.setAccessToken).catch(() => undefined);
      }
      await logout();
    }
    const result = await login(demoCredentials(demoRoleFrom(window.location.search)));
    if (result.success) router.replace("/dashboard");
    else setFailed(true);
  };

  useEffect(() => {
    // Once, even when React runs effects twice in development.
    if (started.current) return;
    started.current = true;
    void enter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main id="main-content" className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <LogoMark size={40} className="mx-auto" />
        {failed ? (
          <>
            <h1 className="mt-5 text-xl font-semibold text-foreground">La demo non si è aperta</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Può succedere mentre i dati di esempio si azzerano, di notte, o dopo molti tentativi ravvicinati.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button type="button" onClick={() => void enter()}>Riprova</Button>
              <Button asChild variant="outline">
                <Link href="/login?demo=1">Vai all&apos;accesso</Link>
              </Button>
            </div>
          </>
        ) : (
          <output className="mt-5 block text-sm text-muted-foreground">Apro la demo…</output>
        )}
      </div>
    </main>
  );
}
