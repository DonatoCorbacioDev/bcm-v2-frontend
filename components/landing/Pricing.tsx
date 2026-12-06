/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRICING_COPY, type Locale } from "@/components/landing/copy";

const CONTACT_EMAIL = "donatocorbacio92@gmail.com";
const mailto = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

// Every claim here must match what the product does and what the backend
// enforces (TierLimitService: 15 / 200 contracts; checkout switched off by
// billing.checkout-enabled). The price list is a promise to customers, not
// marketing copy: no feature that is hidden or not reliable, no price that
// hasn't been decided, no absolute guarantee. Change both together (copy.ts).
function plans(locale: Locale) {
  const t = PRICING_COPY[locale];
  return [
    {
      name: "Free",
      ...t.free,
      ctaHref: "/register-org",
      ctaVariant: "default" as const,
      highlighted: true,
    },
    {
      name: "Pro",
      ...t.pro,
      ctaHref: mailto(t.proSubject),
      ctaVariant: "outline" as const,
      // No online checkout yet: Pro is granted by hand on request (the
      // first 5 companies free for 12 months), so Free stays the plan to pick.
      highlighted: false,
    },
  ];
}

export function Pricing({ locale = "it" }: { readonly locale?: Locale }) {
  const t = PRICING_COPY[locale];
  return (
    <section id="pricing" className="scroll-mt-16 border-t border-border py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        <div className="mb-12 max-w-2xl">
          <h2 className="font-display text-balance text-4xl font-medium tracking-[-0.01em] text-foreground md:text-5xl">{t.title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t.lead}</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 items-stretch max-w-4xl">
          {plans(locale).map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-2xl border p-8 flex flex-col gap-6 ${
                plan.highlighted
                  ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                  : "border-border bg-card"
              }`}
            >
              <div>
                <h3 className="font-semibold text-foreground text-lg">{plan.name}</h3>
                <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                <p className="font-display text-3xl font-medium text-foreground mt-2">{plan.price}</p>
                <p className="text-sm text-muted-foreground mt-1">{plan.status}</p>
              </div>

              <ul className="flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>

              <Button asChild variant={plan.ctaVariant} className="w-full">
                <Link href={plan.ctaHref}>{plan.cta}</Link>
              </Button>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-muted-foreground">
          {t.customBefore}
          <a href={mailto(t.customSubject)} className="font-medium text-primary underline-offset-4 hover:underline">
            {t.customLink}
          </a>
          .
        </p>
      </div>
    </section>
  );
}
