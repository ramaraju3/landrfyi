import { test, expect } from "@playwright/test";

// Every public page loads without errors and matches its saved screenshot.
// First run: `npm run test:update` to save the baseline screenshots, then review them.
const PAGES = ["/", "/browse", "/submit", "/match", "/legal", "/login"];

for (const path of PAGES) {
  test(`page ${path} loads cleanly`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res.status(), `HTTP status for ${path}`).toBeLessThan(400);
    await page.waitForLoadState("networkidle");
    expect(errors, `browser errors on ${path}`).toEqual([]);
    await expect(page).toHaveScreenshot(`${path === "/" ? "home" : path.slice(1)}.png`, {
      fullPage: true,
      mask: [page.locator("[data-dynamic]")],
    });
  });
}
