"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import Logo from "@/components/layout/Logo";
import { useAuthStore } from "@/store/authStore";
import { BUILT_HREF, CALCULATOR_HREF, FOOTER_COPY, HOME_HREF, NAV_COPY, type Locale } from "@/components/landing/copy";

interface LandingFooterProps {
  /** The homepage's last heading before the footer is h3 (the project
   * section's points), so h4 is correct there (default). Standalone pages like the
   * legal pages top out at h2, so they pass "h3" to keep heading levels
   * sequential instead of skipping one. */
  readonly headingLevel?: "h3" | "h4";
  readonly locale?: Locale;
  /** The same page in the other language; the homepage of that language when not given. */
  readonly otherLanguageHref?: string;
}

const LEGAL_HREFS = ["/termini", "/privacy", "/cookie-policy", "/trasparenza-ai"];

export function LandingFooter({ headingLevel = "h4", locale = "it", otherLanguageHref }: LandingFooterProps) {
  const year = new Date().getFullYear();
  const HeadingTag = headingLevel;
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const t = FOOTER_COPY[locale];
  const nav = NAV_COPY[locale];
  const home = HOME_HREF[locale];
  const accountLinks = isAuthenticated
    ? [{ href: "/dashboard", label: "Dashboard" }]
    : [
        { href: "/demo", label: nav.demo },
        { href: "/login", label: t.login },
      ];
  const languages = [
    { code: "it" as const, label: "Italiano", href: locale === "it" ? HOME_HREF.it : (otherLanguageHref ?? HOME_HREF.it) },
    { code: "en" as const, label: "English", href: locale === "en" ? HOME_HREF.en : (otherLanguageHref ?? HOME_HREF.en) },
  ];

  return (
    <footer className="border-t border-border bg-muted/30 py-12">
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        <div className="grid sm:grid-cols-4 gap-8 mb-8">
          {/* Brand */}
          <div className="space-y-3">
            <Logo />
            <p className="text-sm text-muted-foreground max-w-xs">{t.tagline}</p>
          </div>

          {/* Product links */}
          <div>
            <HeadingTag className="text-sm font-semibold text-foreground mb-3">{t.product}</HeadingTag>
            <ul className="space-y-2">
              {[
                // "<home>#…" so the links also work from the legal pages and the calculator.
                { href: `${home}#features`, label: nav.features },
                { href: `${home}#how-it-works`, label: t.howItWorks },
                { href: CALCULATOR_HREF[locale], label: nav.calculator },
                { href: `${home}#progetto`, label: nav.project },
                { href: BUILT_HREF[locale], label: nav.built },
              ].map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account and language */}
          <div>
            <HeadingTag className="text-sm font-semibold text-foreground mb-3">{t.account}</HeadingTag>
            <ul className="space-y-2">
              {accountLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <HeadingTag className="text-sm font-semibold text-foreground mb-3 mt-6">{t.language}</HeadingTag>
            <ul className="space-y-2">
              {languages.map((language) => (
                <li key={language.code}>
                  {language.code === locale ? (
                    <span className="text-sm font-medium text-foreground" aria-current="true" lang={language.code}>
                      {language.label}
                    </span>
                  ) : (
                    <a
                      href={language.href}
                      hrefLang={language.code}
                      lang={language.code}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {language.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links: the documents are in Italian */}
          <div>
            <HeadingTag className="text-sm font-semibold text-foreground mb-3">{t.legal}</HeadingTag>
            <ul className="space-y-2">
              {LEGAL_HREFS.map((href, i) => (
                <li key={href}>
                  <Link
                    href={href}
                    hrefLang="it"
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {t.legalLinks[i]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            © {year} BCM — Business Contracts Manager. {t.rights}
          </p>
          <p className="text-xs text-muted-foreground">
            {t.by}{" "}
            {/* The portfolio, where the full profile is; the email is in the project section. */}
            <a
              href="https://donatocorbacio.dev"
              className="hover:text-foreground transition-colors"
            >
              Donato Corbacio
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
