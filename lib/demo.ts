/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

/**
 * The public demo accounts. Public on purpose: anyone may open the demo with
 * one click (/demo), and the login page offers it too. Seeded nightly by
 * bcm-v2-docker ops/demo/demo-reset.sh: sample data of an invented company,
 * reset every night, no 2FA.
 * - The responsabile (MANAGER) works as one would, its own contracts only.
 * - The administrator (ADMIN) sees everything an admin sees and changes
 *   nothing: the backend refuses every change to it (PublicDemoGuard).
 */
// Public on purpose: the demo's passwords are shown on the site, and the accounts can change nothing that lasts.
export const DEMO_CREDENTIALS = { username: "demo", password: "BcmDemo#2026" } as const; // NOSONAR
export const DEMO_ADMIN_CREDENTIALS = { username: "demo-admin", password: "Guarda#SenzaToccare26" } as const; // NOSONAR

export type DemoRole = "manager" | "admin";

/** The account the demo opens as: the responsabile unless the administrator is asked for. */
export function demoCredentials(role: DemoRole) {
  return role === "admin" ? DEMO_ADMIN_CREDENTIALS : DEMO_CREDENTIALS;
}

/** The role a link asks for (/demo?as=admin), the responsabile by default. */
export function demoRoleFrom(search: string): DemoRole {
  return new URLSearchParams(search).get("as") === "admin" ? "admin" : "manager";
}

export function isDemoUser(username: string | null | undefined): boolean {
  return username === DEMO_CREDENTIALS.username || isDemoAdmin(username);
}

export function isDemoAdmin(username: string | null | undefined): boolean {
  return username === DEMO_ADMIN_CREDENTIALS.username;
}
