/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import dynamic from "next/dynamic";
import { Archive, CalendarDays, FileSpreadsheet, Landmark } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { NoticeTimeline } from "@/components/landing/NoticeTimeline";
import { IbanAlertPreview } from "@/components/landing/IbanAlertPreview";
import { FEATURES_COPY, type Locale } from "@/components/landing/copy";

// Recharts is the heaviest part of the page: loaded only for this tile.
const BudgetChart = dynamic(() => import("@/components/landing/BudgetChart").then((m) => m.BudgetChart), {
  loading: () => <div className="h-44 rounded-md bg-muted/50 md:h-64" />,
});

// Every claim matches the product and the demo organization's data: no
// feature that is hidden or not reliable. Words in copy.ts, both languages.
const MORE_ICONS = [CalendarDays, FileSpreadsheet, Archive, Landmark];

// Every tile sets its own width in the grid, so className is required.
function Tile({ title, children, visual, className }: {
  readonly title: string;
  readonly children: React.ReactNode;
  readonly visual: React.ReactNode;
  readonly className: string;
}) {
  return (
    <div className={`flex flex-col rounded-xl border border-border bg-card p-6 md:p-8 ${className}`}>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-prose leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex-1">{visual}</div>
    </div>
  );
}

export function Features({ locale = "it" }: { readonly locale?: Locale }) {
  const t = FEATURES_COPY[locale];
  return (
    <section id="features" className="scroll-mt-16 border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-balance text-4xl font-medium tracking-[-0.01em] text-foreground md:text-5xl">
            {t.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t.lead}</p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-6">
          <Tile className="md:col-span-6" title={t.noticeTitle} visual={<NoticeTimeline locale={locale} />}>
            {t.noticeText}
          </Tile>

          <Tile className="md:col-span-3" title={t.ibanTitle} visual={<IbanAlertPreview locale={locale} />}>
            {t.ibanText}
          </Tile>

          <Tile
            className="md:col-span-3"
            title={t.invoiceTitle}
            visual={
              <div className="rounded-lg border border-border bg-background p-4" aria-hidden="true">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{t.invoiceNumber}</p>
                    <p className="text-sm text-muted-foreground">Nuvola Cloud Servizi S.r.l.</p>
                  </div>
                  <Badge variant="success">{t.invoiceMatched}</Badge>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">{t.invoiceAmountLabel}</dt>
                    <dd className="font-medium tabular-nums text-foreground">{t.invoiceAmount}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t.invoiceContractLabel}</dt>
                    <dd className="font-medium text-foreground">{t.invoiceContract}</dd>
                  </div>
                </dl>
              </div>
            }
          >
            {t.invoiceText}
          </Tile>

          <Tile className="md:col-span-4" title={t.budgetTitle} visual={<BudgetChart locale={locale} />}>
            {t.budgetText}
          </Tile>

          <div className="rounded-xl border border-border bg-card p-6 md:col-span-2 md:p-8">
            <h3 className="text-lg font-semibold text-foreground">{t.moreTitle}</h3>
            <ul className="mt-4 space-y-4">
              {t.more.map((text, i) => {
                const Icon = MORE_ICONS[i];
                return (
                <li key={text} className="flex gap-3 leading-relaxed text-muted-foreground">
                  <Icon className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {text}
                </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
