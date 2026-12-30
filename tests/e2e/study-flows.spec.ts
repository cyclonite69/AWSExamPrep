import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
});

test("exam module selection scopes practice to Cloud Practitioner questions", async ({ page }) => {
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByRole("button", { name: "Start with 10 questions" })).toBeVisible();
  await expect(page.locator("header").getByText("CLF-C02", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start with 10 questions" }).click();
  await expect(page.getByText("1 / 10")).toBeVisible();
  await expect(page.locator('[aria-label="Answers"]')).toBeVisible();
});

test("exam module selection scopes practice to Security Specialty questions", async ({ page }) => {
  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await expect(page.locator("header").getByText("SCS-C02", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start with 10 questions" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mini exam" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Full mock" })).toHaveCount(0);

  await page.getByRole("button", { name: "Start with 10 questions" }).click();
  await expect(page.getByText("1 / 10")).toBeVisible();
  await expect(page.getByText("Security – Specialty practice")).toBeVisible();
});

test("topic search starts a focused practice set", async ({ page }) => {
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await page.getByRole("searchbox", { name: "Search domains and topics" }).fill("AWS Lambda");
  await page.getByRole("button", { name: "Practice AWS Lambda" }).click();
  await expect(page.getByText("1 / 1")).toBeVisible();
  await expect(page.getByText("Topic · AWS Lambda")).toBeVisible();
});

test("domain drills and due review start short sets", async ({ page }) => {
  await page.getByRole("button", { name: /Compute & storage/ }).click();
  await expect(page.getByText("1 / 10")).toBeVisible();
  await page.getByRole("button", { name: "AWS Exam Prep" }).click();

  await page.evaluate(() => {
    localStorage.setItem(
      "meridian-saa-c03",
      JSON.stringify({
        state: {
          selectedExam: "clf-c02",
          lastByQuestion: {
            f01: { choice: 0, correct: false, at: 1, attempts: 1, streak: 0, nextDueAt: 1 },
          },
          notesByQuestion: {},
          sessions: [],
          streak: { count: 0, lastDay: "" },
          active: null,
        },
        version: 1,
      }),
    );
  });
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.getByRole("button", { name: "Review due · 1" }).click();
  await expect(page.getByText("1 / 1")).toBeVisible();
});

test("keyboard shortcuts reveal and move through a learning session", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  await expect(page.locator('[aria-label="Answers"]')).toBeVisible();

  const radios = page.getByRole("radio");
  const checkboxes = page.getByRole("checkbox");
  if ((await radios.count()) > 0) {
    await page.keyboard.press("Tab");
    await expect(radios.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("1");
    await expect(radios.nth(0)).toHaveAttribute("aria-checked", "true");
  } else {
    await page.keyboard.press("1");
    await page.keyboard.press("2");
    await expect(checkboxes.nth(0)).toHaveAttribute("aria-checked", "true");
    await expect(checkboxes.nth(1)).toHaveAttribute("aria-checked", "true");
  }
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator('section[aria-live="polite"]')
      .getByText(/That is the best fit|A different (option|combination) fits better/),
  ).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 / 10")).toBeVisible();
});

test("timed mini exam shows its countdown and pacing hint", async ({ page }) => {
  const miniExam = page.getByRole("button", { name: "Mini exam" });
  await miniExam.click();
  await expect(miniExam).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
  await expect(page.getByText(/per question left/)).toBeVisible();
});

test("question notes persist after reloading", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  const note = page.getByRole("textbox", { name: /^Personal note for / });
  await note.fill("Review the tradeoffs before the exam.");
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("heading", { name: "Saved question notes" })).toBeVisible();
  await page.getByRole("button", { name: "Open this question" }).click();
  await expect(page.getByRole("textbox", { name: /^Personal note for / })).toHaveValue(
    "Review the tradeoffs before the exam.",
  );
});
