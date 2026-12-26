import { defineConfig } from "@playwright/test";

// Point BASE_URL at a branch's Vercel preview, or http://localhost:3000 for `npm run dev`.
// A preview behind Vercel deployment protection also needs VERCEL_BYPASS (the project's
// protection-bypass secret), sent as a header.
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    extraHTTPHeaders: process.env.VERCEL_BYPASS
      ? { "x-vercel-protection-bypass": process.env.VERCEL_BYPASS }
      : {},
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
});
