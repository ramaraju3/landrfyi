import { test, expect } from "@playwright/test";

// Every public page must load, log no browser errors, keep its content inside the
// screen width, and match its saved screenshot.
// First run: `npm run test:update` saves the baseline screenshots in tests/pages.spec.mjs-snapshots.
// Look through them once; after that, any visual change fails the test and the HTML
// report shows the old, new and difference images side by side.
const PAGES = ["/", "/browse", "/submit", "/evaluate", "/ask", "/legal", "/contact", "/login"];

for (const path of PAGES) {
  test(`${path} loads cleanly`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));

    const res = await page.goto(path);
    expect(res.status(), `HTTP status of ${path}`).toBeLessThan(400);
    await page.waitForLoadState("networkidle");

    expect(errors, `browser errors on ${path}`).toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} is wider than the screen`).toBeLessThanOrEqual(1);

    // Resume lists and counters change as people use the site, so live data areas
    // can be marked with data-dynamic to leave them out of the comparison.
    await expect(page).toHaveScreenshot(`${path === "/" ? "home" : path.slice(1)}.png`, {
      fullPage: true,
      mask: [page.locator("[data-dynamic]")],
    });
  });
}
