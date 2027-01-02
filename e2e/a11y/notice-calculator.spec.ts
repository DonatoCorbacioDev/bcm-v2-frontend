import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Accessibility: cancellation calculator", () => {
  test("the empty page has no detectable axe violations", async ({ page }) => {
    await page.goto("/calcolo-disdetta");
    await expect(page.getByRole("heading", { level: 1, name: /ultimo giorno per disdire/ })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("a computed deadline is announced and has no detectable axe violations", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-25T10:00:00"));
    await page.goto("/calcolo-disdetta");
    await page.getByLabel("Scadenza del contratto").fill("2027-03-15");
    await page.getByLabel("Preavviso scritto nel contratto").fill("90");

    await expect(page.getByText("tra 20 giorni")).toBeVisible();
    await expect(page.getByText(/15 dicembre 2026/)).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("the English page computes in English, stays in English, and has no detectable axe violations", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-25T10:00:00"));
    await page.goto("/en/notice-calculator");
    await expect(page.getByRole("heading", { level: 1, name: "The last day to cancel a contract" })).toBeVisible();
    await page.getByLabel("Contract end date").fill("2027-03-15");
    await page.getByLabel("Notice period written in the contract").fill("90");

    await expect(page.getByText("in 20 days")).toBeVisible();
    await expect(page.getByText(/15 December 2026/)).toBeVisible();
    // The menu keeps the visitor in English: Calculator and The project lead to English pages.
    const nav = page.getByRole("navigation").first();
    await expect(nav.getByRole("link", { name: "Notice calculator" })).toHaveAttribute("href", "/en/notice-calculator");
    await expect(nav.getByRole("link", { name: "The project" })).toHaveAttribute("href", "/en#progetto");

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
