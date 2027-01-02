/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { HowItsBuiltCode, HowItsBuiltFacts } from "@/components/landing/HowItsBuilt";
import { BUILT_COPY } from "@/components/landing/copy";
import { displayFont } from "@/components/landing/fonts";

const t = BUILT_COPY.en;
const TITLE = "How BCM is built | BCM";
const DESCRIPTION =
  "BCM's technologies, security checks, tests, local AI and infrastructure, designed and written by Donato Corbacio.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/en/how-its-built",
    languages: { it: "/come-e-fatto", en: "/en/how-its-built", "x-default": "/come-e-fatto" },
  },
  openGraph: {
    title: TITLE, description: DESCRIPTION, url: "/en/how-its-built", type: "website", siteName: "BCM",
    locale: "en_GB", alternateLocale: ["it_IT"],
  },
};

export default function HowItsBuiltPage() {
  return (
    // The root layout says lang="it"; this page is English.
    <div lang="en" className={`${displayFont.variable} flex min-h-screen flex-col bg-background text-foreground`}>
      <LandingNav locale="en" otherLanguageHref="/come-e-fatto" />
      <main className="flex-1">
        <section className="pb-16 pt-12 md:pb-20 md:pt-16">
          <div className="mx-auto max-w-6xl px-4 md:px-8">
            <div className="max-w-3xl">
              <h1 className="font-display text-balance text-[2.4rem] font-medium leading-[1.06] tracking-[-0.015em] sm:text-5xl">
                {t.pageTitle}
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t.pageLead}</p>
            </div>
            <div className="mt-10">
              <HowItsBuiltFacts locale="en" />
              <HowItsBuiltCode locale="en" />
            </div>
          </div>
        </section>
      </main>
      <LandingFooter headingLevel="h3" locale="en" otherLanguageHref="/come-e-fatto" />
    </div>
  );
}
