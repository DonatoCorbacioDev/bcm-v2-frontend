"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "bcm-cookie-notice-dismissed";

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function isDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    // Storage unavailable (private mode, blocked) — treat as dismissed rather
    // than show a notice whose "Capito" button can't actually persist anything.
    return true;
  }
}

// Never show the notice on the server-rendered/first-hydration pass (no
// localStorage there) — same "render nothing until we truly know" approach
// as useDarkMode's getServerSnapshot. It then updates to the real value on
// the client via useSyncExternalStore, no setState-in-effect needed.
function getServerSnapshot(): boolean {
  return true;
}

function dismiss() {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Best effort only — the notice will simply reappear next visit.
  }
  listeners.forEach((callback) => callback());
}

/**
 * BCM uses only a strictly-necessary session cookie (see /cookie-policy) —
 * there is nothing here to opt in or out of, so this is a one-time
 * informational notice, not a consent gate.
 */
const WORDS = {
  it: {
    label: "Informativa sui cookie",
    text: "Usiamo solo un cookie tecnico essenziale per mantenere la sessione, nessun cookie di profilazione o di terze parti. Dettagli nella ",
    policy: "Cookie Policy",
    ok: "Capito",
  },
  en: {
    label: "Cookie notice",
    text: "We use only one essential technical cookie to keep you signed in: no profiling or third-party cookies. Details in the ",
    policy: "Cookie Policy (in Italian)",
    ok: "Got it",
  },
};

export function CookieNotice() {
  const dismissed = useSyncExternalStore(subscribe, isDismissed, getServerSnapshot);
  // The English public pages (/en, /en/...) get it in English; everywhere else in Italian.
  const pathname = usePathname() ?? "";
  const locale = pathname === "/en" || pathname.startsWith("/en/") ? "en" : "it";
  const t = WORDS[locale];

  if (dismissed) return null;

  return (
    <section
      lang={locale}
      aria-label={t.label}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-md px-4 py-2.5 sm:py-4 md:px-8"
    >
      {/* One row on a phone too: a stacked notice covered a sixth of the first screen. */}
      <div className="max-w-6xl mx-auto flex flex-row items-center gap-3 sm:gap-6">
        <p className="text-xs sm:text-sm text-muted-foreground flex-1">
          {t.text}
          <Link
            href="/cookie-policy"
            className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]"
          >
            {t.policy}
          </Link>.
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 rounded-lg bg-primary px-3 py-1.5 sm:px-4 sm:py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
        >
          {t.ok}
        </button>
      </div>
    </section>
  );
}
