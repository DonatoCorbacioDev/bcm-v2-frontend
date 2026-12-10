import type { FullConfig } from "@playwright/test";
import { CONTRACT_ID } from "./utils/mock-backend";

/**
 * Compiles every page the tests open, one at a time, before any test starts.
 *
 * `next dev` compiles a page on its first request. With the tests running in
 * parallel, a dozen first requests compiled at once, and whichever test drew the
 * slowest one ran out of its 5-second waits: a different single test failed on
 * each full run, and passed when run alone.
 */
const PAGES = [
  "/", "/en", "/login", "/register-org", "/forgot-password", "/reset-password", "/complete-invite",
  "/onboarding", "/calcolo-disdetta", "/en/notice-calculator", "/privacy", "/termini", "/cookie-policy",
  "/trasparenza-ai", "/dashboard", "/contracts", `/contracts/${CONTRACT_ID}`, "/calendar", "/users",
  "/managers", "/settings", "/profile", "/organization", "/financial-values", "/financial-types",
  "/contract-templates", "/business-areas", "/budgets", "/audit-logs",
];

export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL ?? "http://localhost:3001";
  for (const path of PAGES) {
    // The status does not matter (a page may redirect without a session): only the compile does.
    await fetch(new URL(path, baseURL), { redirect: "manual", signal: AbortSignal.timeout(120_000) }).catch(() => undefined);
  }
}
