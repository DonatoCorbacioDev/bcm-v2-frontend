"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { isDemoAdmin, isDemoUser } from "@/lib/demo";

const LINK = "font-semibold text-[var(--status-blue-fg)] underline-offset-4 hover:underline";

/**
 * Inside the public demo only: says the data is an example, shared with
 * other visitors and reset every night, as whom one is looking (the
 * responsabile, or the administrator who only looks), the switch to the
 * other, and how BCM is built. No sign-up link: BCM is a portfolio project
 * (2027-01-02).
 */
export function DemoBanner() {
  const username = useAuthStore((state) => state.user?.username);
  if (!isDemoUser(username)) return null;
  const admin = isDemoAdmin(username);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border bg-[var(--status-blue-bg)] px-4 py-2 text-center text-sm text-foreground">
      <span>
        {admin
          ? "Stai guardando la demo come amministratore: vedi tutto, ma non puoi modificare nulla."
          : "Stai usando la demo come responsabile di un'azienda di esempio. È condivisa: usa solo dati di fantasia, le modifiche le vedono anche gli altri visitatori fino al ripristino di ogni notte."}
      </span>
      <Link href={admin ? "/demo" : "/demo?as=admin"} className={LINK}>
        {admin ? "Torna al responsabile" : "Guarda come amministratore, con costi e budget dell'anno"}
      </Link>
      <Link href="/come-e-fatto" className={LINK}>
        Come è fatto BCM
      </Link>
    </div>
  );
}
