"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { isoInDays, useToday } from "@/components/landing/useToday";
import { ArrowRight, FileText, Handshake, Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";
import { LogoMark } from "@/components/layout/Logo";
import { HomeAttentionList } from "@/components/dashboard/HomeAttentionList";
import { DeadlineRunway } from "@/components/dashboard/DeadlineRunway";
import type { HomeAttentionItem } from "@/types";
import { BUILT_HREF, HERO_COPY, type Locale } from "@/components/landing/copy";

/**
 * The demo organization's real to-do list (Nortiva Solutions), with dates
 * counted from today. Before the browser fills them in, the rows read
 * "tra 6 giorni" without the date, which is still true.
 */
function demoItems(today: Date | null): HomeAttentionItem[] {
  const due = (days: number) => (today ? isoInDays(today, days) : null);
  const base = { managerName: "Marco Bellini", invoiceId: null, invoiceNumber: null, invoiceAmount: null, renewalMonths: null };
  return [
    { ...base, type: "IBAN_CHANGED", contractId: "demo-118", contractNumber: "NRT-118", counterpartyName: "Ferri & Associati S.r.l.",
      projectName: null, dueDate: null, daysLeft: null, invoiceId: "demo-fa-4t", invoiceNumber: "FA-2026-4T" },
    { ...base, type: "NOTICE_DEADLINE", contractId: "demo-123", contractNumber: "NRT-123", counterpartyName: "Gestio Software S.r.l.",
      projectName: "Licenza software gestionale", dueDate: due(6), daysLeft: 6, renewalMonths: 12 },
    { ...base, type: "EXPIRY", contractId: "demo-104", contractNumber: "NRT-104", counterpartyName: "Vertice Legal S.r.l.",
      projectName: "Audit di conformità", dueDate: due(12), daysLeft: 12 },
    { ...base, type: "NOTICE_DEADLINE", contractId: "demo-119", contractNumber: "NRT-119", counterpartyName: "Rossi Impianti S.r.l.",
      projectName: "Manutenzione impianti", dueDate: due(20), daysLeft: 20, renewalMonths: 12 },
  ];
}

const NAV = [
  { icon: Home, label: "Home", active: true },
  { icon: FileText, label: "Contratti", active: false },
  { icon: Handshake, label: "Controparti", active: false },
];

/**
 * BCM's real home page, built from the app's own components (KPICard,
 * HomeAttentionList) so the landing shows the product as it is. It is a
 * picture for the visitor: `inert` keeps its links out of the keyboard and
 * screen reader order, and the wrapper describes it in one sentence.
 */
function ProductFrame({ label }: { readonly label: string }) {
  const today = useToday();

  return (
    <div
      role="img"
      aria-label={label}
      className="overflow-hidden rounded-xl border border-border bg-background shadow-[0_1px_0_var(--border),0_30px_60px_-30px_rgb(15_23_42/0.35)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-6 motion-safe:duration-700"
    >
      {/* The real app, in Italian whatever the page's language; its label above is in the page's. */}
      <div inert lang="it" className="grid select-none md:grid-cols-[13.5rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-border bg-card md:block">
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
            <LogoMark size={26} />
            <div className="leading-tight">
              <p className="text-sm font-semibold text-foreground">BCM</p>
              <p className="text-xs text-muted-foreground">Gestione contratti</p>
            </div>
          </div>
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">NS</span>
            <span className="truncate text-sm font-medium text-foreground">Nortiva Solutions S.r.l.</span>
          </div>
          <nav className="space-y-1 p-2">
            {NAV.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm ${
                  active ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </span>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4 border-b border-border bg-card px-5 py-3">
            <span className="text-sm font-medium text-foreground">Home</span>
            <span className="hidden items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground sm:flex">
              <Search className="h-4 w-4" aria-hidden="true" />
              Cerca contratti, controparti…
            </span>
          </div>
          <div className="space-y-5 p-5 md:p-7">
            <div>
              <p className="text-2xl font-bold text-foreground">Ciao, Marco</p>
              <p className="mt-1 text-muted-foreground">Cosa richiede attenzione nei prossimi 30 giorni</p>
            </div>
            {/* The frame shows what is BCM's own: the deadline runway, then the
                to-do list (the counters are on the real Home, not needed here). */}
            <div className="hidden sm:block">
              <DeadlineRunway items={demoItems(today)} windowDays={30} today={today} />
            </div>
            <div className="space-y-3">
              <p className="text-lg font-semibold text-foreground">Da fare</p>
              <HomeAttentionList items={demoItems(today)} windowDays={30} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero({ locale = "it" }: { readonly locale?: Locale }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const t = HERO_COPY[locale];

  return (
    <section className="pt-12 md:pt-16">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="grid items-end gap-8 md:grid-cols-12 md:gap-12">
          <h1 className="font-display text-balance text-[2.6rem] font-medium leading-[1.04] tracking-[-0.015em] text-foreground sm:text-5xl md:col-span-7 lg:text-[4.5rem]">
            {t.title}
          </h1>

          <div className="space-y-6 md:col-span-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
            <p className="text-lg leading-relaxed text-muted-foreground">{t.lead}</p>

            {isAuthenticated ? (
              <Button asChild size="lg">
                <Link href="/dashboard">
                  {t.open}
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <div className="space-y-4">
                {/* BCM is a portfolio project (2027-01-02): who built it and what one is
                    about to try come before the click, as readable as the lead.
                    The demo is the way in, how it is built the second step. */}
                <p className="text-lg leading-relaxed text-foreground">{t.intro}</p>
                <div className="flex flex-wrap gap-3">
                  <Button asChild size="lg">
                    <Link href="/demo">{t.demo}</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href={BUILT_HREF[locale]}>{t.built}</Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* The product on its own ground, cut at the bottom edge of the section. */}
      <div className="mt-12 border-t border-border bg-muted/50 pt-8 md:mt-14 md:pt-10">
        <div className="mx-auto max-w-6xl px-4 md:px-8">
          <div className="max-h-[34rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_78%,transparent)] md:max-h-[40rem]">
            <ProductFrame label={t.frameLabel} />
          </div>
          {t.frameNote && <p className="mt-3 text-sm text-muted-foreground">{t.frameNote}</p>}
        </div>
      </div>
    </section>
  );
}
