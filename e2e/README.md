# Page and screenshot tests

These tests open each public page in a real browser, on desktop and phone sizes, and fail when a page
errors, logs a browser error, spills past the screen width, or looks different from its saved screenshot.

```bash
cd e2e
npm install
npx playwright install chromium
BASE_URL=https://landr.fyi npm run test:update   # first run: save baseline screenshots, then look through them
BASE_URL=https://landr.fyi npm test              # later runs: compare against the baseline
npm run report                                    # open the report with old, new and difference images
```

For a branch preview, use its preview URL as `BASE_URL` and set `VERCEL_BYPASS` to the project's
protection-bypass secret (Vercel project settings, Deployment Protection).

Pages that show live resumes change as people submit them. If that makes screenshots fail, add
`data-dynamic` to the element that holds live data and it will be masked out of the comparison.
