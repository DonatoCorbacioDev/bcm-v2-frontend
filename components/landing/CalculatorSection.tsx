/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { NoticeCalculator } from "@/components/notice-calculator/NoticeCalculator";
import { CALCULATOR_COPY, type Locale } from "@/components/landing/copy";

/** The free cancellation calculator on the homepage; its own page is /calcolo-disdetta. */
export function CalculatorSection({ locale = "it" }: { readonly locale?: Locale }) {
  const t = CALCULATOR_COPY[locale];
  return (
    <section id="calcolo-disdetta" className="scroll-mt-16 border-t border-border bg-muted/40 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-balance text-4xl font-medium tracking-[-0.01em] text-foreground md:text-5xl">
            {t.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {t.before}
            <Link href="/calcolo-disdetta" hrefLang="it" className="font-medium text-primary underline-offset-4 hover:underline">
              {t.link}
            </Link>
            {t.after}
          </p>
        </div>
        {/* The calculator is in Italian on every page. */}
        <div lang="it" className="mt-10 rounded-xl border border-border bg-card p-6 md:p-8">
          <NoticeCalculator idPrefix="home" />
        </div>
      </div>
    </section>
  );
}
