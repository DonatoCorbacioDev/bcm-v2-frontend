/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { DoorOpen, Download, MapPin, ShieldCheck } from "lucide-react";
import { TRUST_COPY, type Locale } from "@/components/landing/copy";

// The answer to the first doubt of a small company ("built by one person:
// what if it closes?"). Every line restates what the Terms already promise
// (sections 12 and 13) or what the privacy notice states (section 4): change
// them together, never here alone. Words in copy.ts.
const ICONS = [MapPin, Download, DoorOpen, ShieldCheck];

export function TrustSection({ locale = "it" }: { readonly locale?: Locale }) {
  const t = TRUST_COPY[locale];
  return (
    <section id="dati" className="scroll-mt-16 border-t border-border bg-muted/40 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-4">
            <h2 className="font-display text-balance text-4xl font-medium tracking-[-0.01em] text-foreground md:text-5xl">
              {t.title}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {t.before}
              <Link href="/termini" hrefLang="it" className="font-medium text-primary underline-offset-4 hover:underline">
                {t.terms}
              </Link>
              {t.middle}
              <Link href="/privacy" hrefLang="it" className="font-medium text-primary underline-offset-4 hover:underline">
                {t.privacy}
              </Link>
              {t.after}
            </p>
          </div>

          <ul className="grid gap-x-10 sm:grid-cols-2 md:col-span-8">
            {t.promises.map(({ title, text }, i) => {
              const Icon = ICONS[i];
              return (
              <li key={title} className="flex gap-4 border-t border-border py-6">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-foreground">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
