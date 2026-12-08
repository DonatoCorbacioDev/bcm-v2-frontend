import { test, expect } from "@playwright/test";
import { mockAuthenticatedSession, mockApi } from "./utils/mock-backend";

/**
 * The phone menu from the keyboard (Codex review, 08/12): closed, Tab used to
 * land on six controls off screen; open, focus slipped behind the backdrop and
 * Escape worked only from the backdrop. Now a modal dialog.
 */
test.describe("Mobile menu with the keyboard", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockApi(page);
  });

  test("closed it takes no focus; open it keeps it, Escape closes it and focus returns", async ({ page }) => {
    await page.goto("/dashboard");
    const menuButton = page.getByRole("button", { name: "Apri menu" });
    await expect(menuButton).toBeVisible();

    // Closed: Tab through the page never reaches a menu control.
    await expect(page.locator("#mobile-sidebar")).toHaveCount(0);
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press("Tab");
      const inMenu = await page.evaluate(() => !!document.activeElement?.closest("#mobile-sidebar"));
      expect(inMenu).toBe(false);
    }

    await menuButton.click();
    const menu = page.getByRole("dialog", { name: "Navigazione mobile" });
    await expect(menu).toBeVisible();

    // Open: Tab and Shift+Tab stay inside it.
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press(i % 4 === 3 ? "Shift+Tab" : "Tab");
      const inMenu = await page.evaluate(() => !!document.activeElement?.closest("#mobile-sidebar"));
      expect(inMenu).toBe(true);
    }

    // Escape from a link inside closes it, and focus goes back to the button.
    await menu.getByRole("link", { name: "Contratti" }).focus();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();
  });

  test("turning the phone to landscape closes it: the page is usable again", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Apri menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page.setViewportSize({ width: 1024, height: 768 });

    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Nothing left hiding the page from assistive technology or the pointer.
    await expect(page.locator("[aria-hidden='true'] #main-content, [inert] #main-content")).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("pointer-events", "none");
    await expect(page.getByRole("main")).toBeVisible();
  });

  test("a tap on the backdrop closes it", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Apri menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.mouse.click(370, 400);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
