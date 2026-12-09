/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { displayFont } from "@/components/landing/fonts";
import { NoticeCalculator } from "@/components/notice-calculator/NoticeCalculator";

const TITLE = "Contract cancellation deadline calculator | BCM";
const DESCRIPTION =
  "Work out for free the last day to cancel a contract that renews automatically: enter the end date and the notice period, in days or months. The calculation runs in your browser.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/en/notice-calculator",
    languages: { it: "/calcolo-disdetta", en: "/en/notice-calculator", "x-default": "/calcolo-disdetta" },
  },
  openGraph: {
    title: TITLE, description: DESCRIPTION, url: "/en/notice-calculator", type: "website", siteName: "BCM",
    locale: "en_GB", alternateLocale: ["it_IT"],
  },
};

/** The English twin of /calcolo-disdetta. */
export default function NoticeCalculatorPage() {
  return (
    // The root layout says lang="it"; this page is English.
    <div lang="en" className={`${displayFont.variable} flex min-h-screen flex-col bg-background text-foreground`}>
      <LandingNav locale="en" otherLanguageHref="/calcolo-disdetta" />
      <main className="flex-1">
        <section className="pb-16 pt-12 md:pb-20 md:pt-16">
          <div className="mx-auto max-w-6xl px-4 md:px-8">
            <div className="max-w-3xl">
              <h1 className="font-display text-balance text-[2.4rem] font-medium leading-[1.06] tracking-[-0.015em] sm:text-5xl">
                The last day to cancel a contract
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                For contracts that renew automatically: enter the end date and the notice period written in the contract,
                in days or months. If the deadline has already passed and you know the renewal term, it gives you the next one.
              </p>
            </div>
            <div className="mt-10 rounded-xl border border-border bg-card p-6 md:p-8">
              <NoticeCalculator idPrefix="page" locale="en" />
            </div>
          </div>
        </section>

        <section className="border-t border-border py-16 md:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2 md:px-8">
            <div>
              <h2 className="font-display text-3xl font-medium tracking-[-0.01em]">How it is calculated</h2>
              <ul className="mt-5 space-y-3 leading-relaxed text-muted-foreground">
                <li>The last day is the end date minus the notice period written in the contract.</li>
                <li>
                  A notice period in months counts calendar months: three months before 15 March is 15 December, not
                  90 days before. If that day does not exist, the last day of the month applies.
                </li>
                <li>If the contract renews automatically, each renewal moves the end date, and so the deadline, forward.</li>
              </ul>
            </div>
            <div>
              <h2 className="font-display text-3xl font-medium tracking-[-0.01em]">How to send the cancellation</h2>
              <ul className="mt-5 space-y-3 leading-relaxed text-muted-foreground">
                <li>
                  The cancellation counts when the supplier receives it: what matters is the day it arrives, not the day you send it.
                </li>
                <li>
                  Use a channel that proves the date, such as certified email (PEC) or a registered letter with return
                  receipt, and follow what the contract says.
                </li>
                <li>Leave a few days to spare, especially if the deadline falls on a Saturday or Sunday.</li>
              </ul>
            </div>
          </div>
          <p className="mx-auto mt-12 max-w-6xl px-4 text-sm text-muted-foreground md:px-8">
            The calculation follows the deadline written in the contract and is not legal advice.
          </p>
        </section>
      </main>
      <LandingFooter headingLevel="h3" locale="en" otherLanguageHref="/calcolo-disdetta" />
    </div>
  );
}
