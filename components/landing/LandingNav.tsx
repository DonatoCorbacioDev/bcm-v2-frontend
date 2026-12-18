"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { Globe, Moon, Sun, Menu, X } from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { useDarkMode } from "@/hooks/useDarkMode";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { BUILT_HREF, CALCULATOR_HREF, HOME_HREF, NAV_COPY, type Locale } from "@/components/landing/copy";

interface LandingNavProps {
  readonly locale?: Locale;
  /** The same page in the other language; the homepage of that language when not given. */
  readonly otherLanguageHref?: string;
}

export function LandingNav({ locale = "it", otherLanguageHref }: LandingNavProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { isDark, toggle } = useDarkMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const t = NAV_COPY[locale];
  const home = HOME_HREF[locale];
  const other: Locale = locale === "it" ? "en" : "it";
  const switchHref = otherLanguageHref ?? HOME_HREF[other];

  const navLinks = [
    // "<home>#…" so the links also work from the other public pages.
    { href: `${home}#features`, label: t.features },
    { href: CALCULATOR_HREF[locale], label: t.calculator },
    { href: `${home}#pricing`, label: t.pricing },
    { href: BUILT_HREF[locale], label: t.built },
  ];

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="max-w-6xl mx-auto px-3 min-[400px]:px-4 md:px-8 h-16 flex items-center justify-between">
        <Link href={home} className="inline-flex items-center gap-2.5">
          <LogoMark size={32} />
          {/* The full name on three lines crowds a phone's bar: the short one there. */}
          <span className="text-[15px] font-bold leading-tight tracking-tight text-foreground">
            <span className="sm:hidden">BCM</span>
            <span className="hidden sm:inline">Business Contracts Manager</span>
          </span>
          <span className="sr-only">, {t.home}</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6" aria-label={t.navLabel}>
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Tighter on narrow phones (320-399px), so the menu button stays on screen (WCAG 1.4.10). */}
        <div className="flex items-center gap-1 min-[400px]:gap-3">
          {/* The other language: a short label, with its full name for screen readers. */}
          <a
            href={switchHref}
            hrefLang={other}
            lang={other}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-sm font-semibold text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-colors"
          >
            <Globe className="hidden min-[400px]:block h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span aria-hidden="true">{t.otherLanguageShort}</span>
            <span className="sr-only">{t.otherLanguage}</span>
          </a>

          <button
            type="button"
            onClick={toggle}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
            aria-label={isDark ? t.toLight : t.toDark}
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Moon className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {isAuthenticated ? (
            <Button asChild size="sm">
              <Link href="/dashboard">{t.open}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/login">{t.login}</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register-org">{t.start}</Link>
              </Button>
            </>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            className="md:hidden p-2 rounded-lg hover:bg-accent"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? t.closeMenu : t.openMenu}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <nav
          className="md:hidden border-t border-border bg-background px-4 py-2 flex flex-col"
          aria-label={t.mobileNavLabel}
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="py-3 text-base text-muted-foreground hover:text-foreground"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
          {!isAuthenticated && (
            <Link href="/login" className="py-3 text-base text-muted-foreground hover:text-foreground">
              {t.login}
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
