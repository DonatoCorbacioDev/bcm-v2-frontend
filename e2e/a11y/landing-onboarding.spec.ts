import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockAuthenticatedSession, mockApi } from "../utils/mock-backend";

test.describe("Accessibility: landing page", () => {
  test("has no detectable axe violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});

// The English public pages: the same checks, and the language marked for screen readers.
test.describe("Accessibility: English pages", () => {
  for (const { path, heading } of [
    { path: "/en", heading: "Contract and deadline management for small businesses" },
    { path: "/en/how-its-built", heading: "How BCM is built" },
    { path: "/come-e-fatto", heading: "Come è fatto BCM" },
  ]) {
    test(`${path} has no detectable axe violations`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test("/en is marked English and links to the Italian homepage", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator('div[lang="en"]').first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Leggi in italiano" })).toHaveAttribute("href", "/");
  });
});

test.describe("Accessibility: onboarding wizard", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockApi(page);
  });

  test("has no detectable axe violations", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page.getByRole("heading", { name: "Configurazione iniziale" })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
