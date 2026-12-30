import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
});

test("keyboard shortcuts reveal and move through a learning session", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  await expect(page.getByRole("radiogroup", { name: "Answers" })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio").nth(0)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");

  await page.keyboard.press("1");
  await expect(page.getByRole("radio").nth(0)).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator('section[aria-live="polite"]')
      .getByText(/That is the best fit|A different option fits better/),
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
  await page.getByRole("button", { name: "Resume sitting" }).click();
  await expect(page.getByRole("textbox", { name: /^Personal note for / })).toHaveValue(
    "Review the tradeoffs before the exam.",
  );
});
