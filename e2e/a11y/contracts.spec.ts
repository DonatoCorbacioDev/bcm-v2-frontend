import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockAuthenticatedSession, mockApi } from "../utils/mock-backend";

test.describe("Accessibility: contracts table and form", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockApi(page);
  });

  test("contracts table has no detectable axe violations", async ({ page }) => {
    await page.goto("/contracts");
    await expect(page.getByText("CNT-2024-001")).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("contract form dialog has no detectable axe violations", async ({ page }) => {
    await page.goto("/contracts");
    await page.getByRole("button", { name: "+ Nuovo contratto" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("combobox", { name: "Controparte" })).toBeVisible();

    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);
  });

  test("invoice batch dialog, and its report, have no detectable axe violations", async ({ page }) => {
    await page.route("**/api/v1/invoices/batch", (route) => route.fulfill({ json: [
      { fileName: "a.xml", status: "ASSIGNED", message: null, supplierName: "Nuvola Cloud", supplierVatNumber: "IT07824150960",
        invoiceNumber: "FT-1", invoiceDate: "2026-11-20", taxableAmount: 100, contractId: "c1", contractNumber: "NUV-1",
        counterpartyId: "cp1", ibanChanged: true },
      { fileName: "b.xml", status: "AMBIGUOUS", message: "Più contratti con Rossi: caricala nel contratto giusto",
        supplierName: "Rossi", supplierVatNumber: "IT01234567890", invoiceNumber: "FT-2", invoiceDate: "2026-11-21",
        taxableAmount: 50, contractId: null, contractNumber: null, counterpartyId: "cp2", ibanChanged: false },
    ] }));
    await page.goto("/contracts");
    await page.getByRole("button", { name: "Carica fatture" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Trascina qui le fatture, o scegli i file")).toBeVisible();
    let results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);

    await dialog.locator('input[type="file"]').setInputFiles({ name: "fatture.zip", mimeType: "application/zip", buffer: Buffer.from("PK") });
    await dialog.getByRole("button", { name: "Carica" }).click();
    await expect(dialog.getByRole("region", { name: "Da sistemare" })).toBeVisible();
    results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);
  });

  test("contract form with the tacit renewal terms open has no detectable axe violations", async ({ page }) => {
    await page.goto("/contracts");
    await page.getByRole("button", { name: "+ Nuovo contratto" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Data fine").fill("2026-12-31");
    await dialog.getByRole("checkbox", { name: /si rinnova da solo/i }).click();
    await dialog.getByLabel("Preavviso per la disdetta (giorni)").fill("90");
    await expect(dialog.getByText("Ultimo giorno per disdire:")).toContainText("2 ottobre 2026");

    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);
  });

  test("delete confirmation dialog has no detectable axe violations", async ({ page }) => {
    await page.goto("/contracts");
    const rows = page.getByRole("row");
    // Edit and Delete sit in the row's actions menu.
    await rows.nth(1).getByRole("button", { name: /Azioni per/ }).click();
    await page.getByRole("menuitem", { name: "Elimina" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);
  });
});
