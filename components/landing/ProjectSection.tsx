/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BUILT_HREF, PROJECT_COPY, type Locale } from "@/components/landing/copy";

const CONTACT_EMAIL = "dc@donatocorbacio.dev";
const PORTFOLIO_URL = "https://donatocorbacio.dev";
const LINKEDIN_URL = "https://www.linkedin.com/in/donato-corbacio";
const LINK = "font-medium text-primary underline-offset-4 hover:underline";

/**
 * What BCM is today: an example of one developer's work, not on sale. Replaces
 * the price list on the homepage (Pricing stays in the code, unused, for the
 * day plans come back). For recruiters, software houses and companies that
 * want a tool of their own: what was built, the demo in one click, and
 * whom to write to. The full profile (availability, experience) lives on
 * the portfolio, not repeated here. Words in copy.ts.
 */
export function ProjectSection({ locale = "it" }: { readonly locale?: Locale }) {
  const t = PROJECT_COPY[locale];
  return (
    <section id="progetto" className="scroll-mt-16 border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:gap-12">
          <div className="space-y-6 md:col-span-5">
            <h2 className="font-display text-balance text-4xl font-medium tracking-[-0.01em] text-foreground md:text-5xl">
              {t.title}
            </h2>
            <p className="text-lg leading-relaxed text-muted-foreground">{t.lead}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/demo">{t.demo}</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href={BUILT_HREF[locale]}>{t.built}</Link>
              </Button>
            </div>
            <div className="space-y-2 leading-relaxed text-muted-foreground">
              <p className="text-foreground">{t.seeking}</p>
              <p>
                {t.contactBefore}
                <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
                  {CONTACT_EMAIL}
                </a>
                {t.contactAfter}
              </p>
              <p>
                {t.profileBefore}
                <a href={PORTFOLIO_URL} className={LINK}>
                  {t.portfolio}
                </a>
                {t.profileMiddle}
                <a href={LINKEDIN_URL} className={LINK}>
                  LinkedIn
                </a>
                {t.profileAfter}
              </p>
            </div>
          </div>

          <ul className="md:col-span-7">
            {t.points.map(({ title, text }) => (
              <li key={title} className="border-t border-border py-6">
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
