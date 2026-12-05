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

const SHARE_TITLE = "BCM - Business Contracts Manager";
const SHARE_DESCRIPTION =
  "Contratti, scadenze e fatture fornitori in un unico posto. Prova la demo pubblica con dati di esempio.";
// 1200x627 is LinkedIn's recommended share image size (1.91:1). The ?v= is
// raised whenever the picture changes: LinkedIn and others cache a preview by
// its URL, so a new picture under the same address keeps showing the old one.
const SHARE_IMAGE = {
  url: "/og-image.png?v=3",
  width: 1200,
  height: 627,
  alt: "La Home di BCM: le prossime scadenze su una linea, con gli ultimi giorni per disdire, e le cose da fare",
};

// Link previews for the public homepage only; the URLs are made absolute by
// metadataBase in the root layout.
export const metadata: Metadata = {
  alternates: { canonical: "/", languages: { it: "/", en: "/en", "x-default": "/" } },
  openGraph: {
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    url: "/",
    type: "website",
    siteName: "BCM",
    locale: "it_IT",
    alternateLocale: ["en_GB"],
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    images: [SHARE_IMAGE],
  },
};

export default function LandingPage() {
  return (
    <div className={`${displayFont.variable} min-h-screen flex flex-col bg-background text-foreground`}>
      <LandingNav />
      <main>
        <Hero />
        <Features />
        <CalculatorSection />
        <HowItWorks />
        <TrustSection />
        <Pricing />
        <BuiltBy />
      </main>
      <LandingFooter />
    </div>
  );
}
