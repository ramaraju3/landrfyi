import { test, expect } from "@playwright/test";

// The scoring API is mocked so these runs check the page's behaviour without model calls.
const RESULT = {
  title: "Forward Deployed Engineer",
  score: 72,
  band: "partial",
  requirements: [
    { id: "r1", text: "3+ years of Python", importance: "must", status: "met", evidence: "5 years of Python" },
    { id: "r2", text: "Kubernetes", importance: "must", status: "missing", evidence: "" },
    { id: "r3", text: "LangGraph", importance: "nice", status: "partial", evidence: "agent workflows" },
  ],
};

test("pasted job and resume show the score and each requirement", async ({ page }) => {
  await page.route("**/api/match", (route) => route.fulfill({ json: RESULT }));
  await page.goto("/match");
  await page.getByRole("button", { name: "Paste the job description instead" }).click();
  await page.getByLabel("Job description").fill("Forward Deployed Engineer. Required: Python, Kubernetes.");
  await page.getByLabel("Your resume").fill("Engineer, 5 years of Python.");
  await page.getByRole("button", { name: "Score my match" }).click();

  await expect(page.getByTestId("match-score")).toHaveText("72");
  await expect(page.getByText("partial match")).toBeVisible();
  await expect(page.getByText("Kubernetes")).toBeVisible();
  await expect(page.getByText("“5 years of Python”")).toBeVisible();
});

test("an unsupported job link asks for the description instead", async ({ page }) => {
  await page.route("**/api/match", (route) =>
    route.fulfill({
      status: 422,
      json: { error: "We can read job links from Greenhouse, Lever and Ashby. For other sites, paste the job description instead.", needsPaste: true },
    })
  );
  await page.goto("/match");
  await page.getByLabel("Job link").fill("https://www.linkedin.com/jobs/view/123");
  await page.getByLabel("Your resume").fill("Engineer, 5 years of Python.");
  await page.getByRole("button", { name: "Score my match" }).click();

  await expect(page.getByRole("alert")).toContainText("Greenhouse, Lever and Ashby");
  await expect(page.getByLabel("Job description")).toBeVisible();
});

test("the score button stays off until both inputs are filled", async ({ page }) => {
  await page.goto("/match");
  const button = page.getByRole("button", { name: "Score my match" });
  await expect(button).toBeDisabled();
  await page.getByLabel("Job link").fill("https://boards.greenhouse.io/acme/jobs/1");
  await expect(button).toBeDisabled();
  await page.getByLabel("Your resume").fill("Engineer.");
  await expect(button).toBeEnabled();
});
