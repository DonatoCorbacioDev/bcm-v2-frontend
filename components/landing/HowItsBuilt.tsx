/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import Link from "next/link";
import { BUILT_COPY, BUILT_HREF, type Locale } from "@/components/landing/copy";

// For technical readers (recruiters, a customer's IT), on /come-e-fatto and
// /en/how-its-built; the homepage keeps one plain line (BuiltBy). Every line
// is a fact checked in the repositories (copy.ts, BUILT_COPY, 01/12/2026);
// update it when the facts move: versions in the pom/package/requirements,
// ASVS in bcm-v2-backend docs/SECURITY.md, the test counts from the suites
// (2926 unit + 182 integration backend, 1772 + 37 accessibility frontend,
// 345 ML), the region in bcm-v2-docker.

/** The technical facts, one per item, under the page's h1. */
export function HowItsBuiltFacts({ locale = "it" }: { readonly locale?: Locale }) {
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2">
      {BUILT_COPY[locale].facts.map(({ title, text }) => (
        <li key={title} className="border-t border-border py-6">
          <h2 className="font-semibold text-foreground">{title}</h2>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
  );
}

const REPOS = ["bcm-v2-backend", "bcm-v2-frontend", "bcm-v2-ml"] as const;

/**
 * The public repositories, under the facts: a technical reader goes straight
 * to the code (public, checked signed out on 2027-01-02).
 */
export function HowItsBuiltCode({ locale = "it" }: { readonly locale?: Locale }) {
  const t = BUILT_COPY[locale];
  return (
    <p className="mt-8 max-w-3xl text-lg leading-relaxed text-muted-foreground">
      {t.codeBefore}
      {REPOS.map((repo, i) => (
        <span key={repo}>
          <a
            href={`https://github.com/DonatoCorbacioDev/${repo}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {t.codeLinks[i]}
          </a>
          {i < REPOS.length - 1 && t.codeJoin[i]}
        </span>
      ))}
      {t.codeAfter}
    </p>
  );
}

/**
 * The homepage's line about who builds BCM, in words a small company reads;
 * the stack and the checks are one click away for whoever wants them.
 */
export function BuiltBy({ locale = "it" }: { readonly locale?: Locale }) {
  const t = BUILT_COPY[locale];
  return (
    <section id="how-its-built" className="scroll-mt-16 border-t border-border py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground">
          {t.line}
          <Link href={BUILT_HREF[locale]} className="font-medium text-primary underline-offset-4 hover:underline">
            {t.link}
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
