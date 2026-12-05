/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Pricing } from "@/components/landing/Pricing";
import { BuiltBy } from "@/components/landing/HowItsBuilt";
import { CalculatorSection } from "@/components/landing/CalculatorSection";
import { TrustSection } from "@/components/landing/TrustSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { displayFont } from "@/components/landing/fonts";

const TITLE = "BCM - Business Contracts Manager";
const DESCRIPTION =
  "Contracts, cancellation deadlines and supplier invoices in one place, for Italian small businesses. Try the public demo with sample data.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/en", languages: { it: "/", en: "/en", "x-default": "/" } },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/en",
    type: "website",
    siteName: "BCM",
    locale: "en_GB",
    alternateLocale: ["it_IT"],
    images: [{ url: "/og-image.png?v=2", width: 1200, height: 627, alt: "BCM's home page: the next deadlines on one line, and what to do" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-image.png?v=2"] },
};

/** The homepage in English, for readers outside Italy (the app itself stays in Italian). */
export default function EnglishLandingPage() {
  return (
    // The root layout says lang="it"; this page is English.
    <div lang="en" className={`${displayFont.variable} min-h-screen flex flex-col bg-background text-foreground`}>
      <LandingNav locale="en" otherLanguageHref="/" />
      <main>
        <Hero locale="en" />
        <Features locale="en" />
        <CalculatorSection locale="en" />
        <HowItWorks locale="en" />
        <TrustSection locale="en" />
        <Pricing locale="en" />
        <BuiltBy locale="en" />
      </main>
      <LandingFooter locale="en" otherLanguageHref="/" />
    </div>
  );
}
