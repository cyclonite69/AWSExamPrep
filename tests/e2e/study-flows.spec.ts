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
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(page.getByText("1 / 10")).toBeVisible();
  await expect(page.locator('[aria-label="Answers"]')).toBeVisible();
});

test("exam module selection scopes practice to Security Specialty questions", async ({ page }) => {
  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await expect(page.locator("header").getByText("SCS-C02", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start with 10 questions" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mini exam", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Full mock", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Timed practice", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start with 10 questions" }).click();
  await expect(page.getByText("1 / 10")).toBeVisible();
  await expect(page.getByText("Security – Specialty practice")).toBeVisible();
});

test("topic search starts a focused practice set", async ({ page }) => {
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await page.getByRole("searchbox", { name: "Search domains and topics" }).fill("AWS Lambda");
  await page.getByRole("button", { name: "Practice AWS Lambda" }).click();
  await expect(page.getByText("1 / 3")).toBeVisible();
  await expect(page.getByText("Topic · AWS Lambda")).toBeVisible();
  await page.getByRole("button", { name: /^Question 3/ }).click();
  await expect(page.getByText("3 / 3")).toBeVisible();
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
      .getByText(
        /That is the best fit|Those are the right choices|A different (option|combination) fits better/,
      ),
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

test("quiz and results routes follow the active sitting", async ({ page }) => {
  await page.goto("/quiz");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.goto("/results/missing-session");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.goto("/results/%25");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");

  await page.getByRole("button", { name: "Mini exam" }).click();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await page.getByRole("button", { name: "Submit exam" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Submit exam" })).toBeVisible();
  await page.getByRole("button", { name: "Submit exam" }).click();
  await page.getByRole("button", { name: "Submit 20 blank" }).click();
  await expect(page).toHaveURL(/\/results\/.+/);
  await expect(page.getByText("0 of 20 correct")).toBeVisible();
  await expect(page.getByRole("button", { name: "All 20" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review next 10 missed" })).toBeVisible();
  await page.locator("details summary").first().click();
  await expect(page.getByText("Left blank.").first()).toBeVisible();
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByText("0 of 20 correct")).toBeVisible();
});

test("saved progress survives interaction before hydration finishes", async ({ page }) => {
  await page.addInitScript(() => {
    const originalGet = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (
        this !== window.localStorage ||
        key !== "meridian-saa-c03" ||
        sessionStorage.getItem("delay-hydrate") !== "1"
      ) {
        return originalGet.call(this, key);
      }
      return new Promise((resolve) => {
        (window as Window & { __releaseHydration?: () => void }).__releaseHydration = () =>
          resolve(originalGet.call(this, key));
      }) as unknown as string;
    };
  });

  await page.evaluate(() => {
    localStorage.setItem(
      "meridian-saa-c03",
      JSON.stringify({
        state: {
          selectedExam: "clf-c02",
          lastByQuestion: {
            f01: { choice: 1, correct: true, at: 1, attempts: 1, streak: 1, nextDueAt: 2 },
          },
          notesByQuestion: { f01: "Keep this note." },
          sessions: [],
          streak: { count: 3, lastDay: "2026-12-29" },
          active: null,
        },
        version: 1,
      }),
    );
    sessionStorage.setItem("delay-hydrate", "1");
  });
  await page.reload();
  await expect(page.getByText("Loading your study progress…")).toBeVisible();
  await expect(page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ })).toHaveCount(0);
  await page.waitForFunction(
    () =>
      typeof (window as Window & { __releaseHydration?: () => void }).__releaseHydration ===
      "function",
  );
  await page.evaluate(() => {
    (window as Window & { __releaseHydration?: () => void }).__releaseHydration?.();
    sessionStorage.removeItem("delay-hydrate");
  });
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved question notes" })).toBeVisible();
  await expect(page.getByText("Keep this note.")).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const raw = localStorage.getItem("meridian-saa-c03");
        return raw
          ? (JSON.parse(raw) as { state: { notesByQuestion: Record<string, string> } })
          : null;
      }),
    )
    .toMatchObject({ state: { notesByQuestion: { f01: "Keep this note." } } });
});

test("question notes persist after reloading", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  const note = page.getByRole("textbox", { name: /^Personal note for / });
  await note.fill("Review the tradeoffs before the exam.");
  await expect(page).toHaveURL(/\/quiz$/);
  await page.reload();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("textbox", { name: /^Personal note for / })).toHaveValue(
    "Review the tradeoffs before the exam.",
  );
  await page.getByRole("button", { name: "AWS Exam Prep" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByRole("heading", { name: "Saved question notes" })).toBeVisible();
  await page.getByRole("button", { name: "Open this question" }).click();
  await expect(page.getByRole("textbox", { name: /^Personal note for / })).toHaveValue(
    "Review the tradeoffs before the exam.",
  );
});

test("import asks for confirmation before replacing saved progress", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  const note = page.getByRole("textbox", { name: /^Personal note for / });
  await note.fill("Keep this local note.");
  await page.getByRole("button", { name: "AWS Exam Prep" }).click();
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByText("Keep this local note.")).toBeVisible();
  await page.getByText("Manage browser data").click();
  await expect(page.getByText(/unfinished sitting is not included/)).toBeVisible();

  const exportPayload = {
    app: "meridian-saa-c03",
    version: 2,
    exportedAt: Date.now(),
    selectedExam: "clf-c02",
    lastByQuestion: {
      f01: { choice: 1, correct: true, at: 1, attempts: 1, streak: 1, nextDueAt: 2 },
    },
    notesByQuestion: { f01: "Imported note." },
    sessions: [],
    streak: { count: 1, lastDay: "2026-12-29" },
  };
  await page.locator('input[type="file"]').setInputFiles({
    name: "progress.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exportPayload)),
  });
  await expect(page.getByRole("region", { name: "Confirm progress import" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Keep this local note.")).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: "progress.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exportPayload)),
  });
  await page.getByRole("button", { name: "Replace progress" }).click();
  await expect(page.getByText("Imported 1 questions and 0 sittings.")).toBeVisible();
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByText("Imported note.")).toBeVisible();
});

test("malformed saved progress is sanitized instead of crashing home", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem(
      "meridian-saa-c03",
      JSON.stringify({
        state: {
          selectedExam: "not-an-exam",
          lastByQuestion: {
            f01: { choice: 1, correct: true, at: 1, attempts: 1, streak: 1, nextDueAt: 2 },
            f02: { choice: 9, correct: true, at: 1 },
          },
          notesByQuestion: { f01: "Kept note.", f02: 12 },
          sessions: [{ id: "bad-session" }],
          streak: { count: "nope", lastDay: "nope" },
          active: { mode: "nope", questionIds: ["missing"] },
        },
        version: 1,
      }),
    );
  });
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("button", { name: "Start the climb" })).toBeVisible();
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByText("Kept note.")).toBeVisible();
});

test("exam module switch clears topic search query", async ({ page }) => {
  await page.getByLabel("Search domains and topics").fill("DynamoDB");
  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await expect(page.getByLabel("Search domains and topics")).toHaveValue("");
  await expect(page.getByText("Threat Detection and Incident Response")).toBeVisible();
});

test("study videos follow the selected exam module", async ({ page }) => {
  await expect(
    page.getByRole("link", { name: "AWS Solutions Architect Associate (SAA-C03) full course" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "AWS Certified Cloud Practitioner Certification Course (CLF-C02)",
    }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(
    page.getByRole("link", {
      name: "AWS Certified Cloud Practitioner Certification Course (CLF-C02)",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "AWS Certified Cloud Practitioner Certification Course 2026 (CLF-C02)",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "AWS Solutions Architect Associate (SAA-C03) full course" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await expect(
    page.getByRole("link", {
      name: "How to Prepare for AWS Certified Security Specialty (Part 1)",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "AWS re:Inforce | AWS On Air: Security Specialty Exam Prep",
    }),
  ).toBeVisible();
});

test("keyboard shortcut help is visible on a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Start the climb" }).click();
  await expect(page.getByText(/Keys 1–/)).toBeVisible();
  await expect(page.getByText(/Enter checks or advances/)).toBeVisible();
  await expect(page.getByText(/Left and Right move between questions/)).toBeVisible();
});

test("resume labels the unfinished sitting with exam and mode", async ({ page }) => {
  await page.getByRole("button", { name: "Start the climb" }).click();
  await page.getByRole("button", { name: "AWS Exam Prep" }).click();
  await expect(page.getByRole("button", { name: "Resume SAA-C03 · Climb" })).toBeVisible();
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await expect(page.getByRole("button", { name: "Resume SAA-C03 · Climb" })).toBeVisible();
});

test("results ask before starting another timed sitting", async ({ page }) => {
  await page.getByRole("button", { name: "Mini exam" }).click();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await page.getByRole("button", { name: "Submit exam" }).click();
  await page.getByRole("button", { name: "Submit 20 blank" }).click();
  await expect(page).toHaveURL(/\/results\/.+/);
  await page.getByRole("button", { name: "New set" }).click();
  await expect(page.getByRole("region", { name: "Mini exam start options" })).toBeVisible();
  await expect(page.getByText(/\d+:\d+ remaining/)).toHaveCount(0);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("region", { name: "Mini exam start options" })).toHaveCount(0);
  await page.getByRole("button", { name: "New set" }).click();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
});

test("results review shows a saved personal note", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search domains and topics" }).fill("Auto Scaling");
  await page.getByRole("button", { name: "Practice Auto Scaling" }).click();
  await expect(page.getByText("1 / 3")).toBeVisible();
  await page.getByRole("textbox", { name: /^Personal note for / }).fill("Watch the grace period.");
  const radios = page.getByRole("radio");
  await radios.nth(0).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByRole("radio").nth(0).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByRole("radio").nth(0).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/results\/.+/);
  await page.locator("details summary").first().click();
  await page.locator("details summary").nth(1).click();
  await expect(page.getByText("Watch the grace period.")).toBeVisible();
});

test("domain score trends stay split by domain", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem(
      "meridian-saa-c03",
      JSON.stringify({
        state: {
          selectedExam: "saa-c03",
          lastByQuestion: {},
          notesByQuestion: {},
          sessions: [
            {
              id: "compute-2",
              examId: "saa-c03",
              mode: "domain",
              domain: "compute",
              at: 4,
              correct: 1,
              total: 1,
              durationMs: 1000,
              timedOut: false,
              missedIds: [],
              flaggedIds: [],
              questionIds: ["c01"],
              picks: { c01: 1 },
            },
            {
              id: "cost-2",
              examId: "saa-c03",
              mode: "domain",
              domain: "cost",
              at: 3,
              correct: 1,
              total: 1,
              durationMs: 1000,
              timedOut: false,
              missedIds: [],
              flaggedIds: [],
              questionIds: ["k01"],
              picks: { k01: 0 },
            },
            {
              id: "compute-1",
              examId: "saa-c03",
              mode: "domain",
              domain: "compute",
              at: 2,
              correct: 0,
              total: 1,
              durationMs: 1000,
              timedOut: false,
              missedIds: ["c01"],
              flaggedIds: [],
              questionIds: ["c01"],
              picks: { c01: 0 },
            },
            {
              id: "cost-1",
              examId: "saa-c03",
              mode: "domain",
              domain: "cost",
              at: 1,
              correct: 0,
              total: 1,
              durationMs: 1000,
              timedOut: false,
              missedIds: ["k01"],
              flaggedIds: [],
              questionIds: ["k01"],
              picks: { k01: 1 },
            },
          ],
          streak: { count: 0, lastDay: "" },
          active: null,
        },
        version: 1,
      }),
    );
  });
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const trend = page.getByRole("combobox", { name: "Score trend" });
  await expect(trend).toBeVisible();
  await expect(trend.locator("option")).toHaveCount(2);
  await expect(trend.locator("option", { hasText: "Compute" })).toHaveCount(1);
  await expect(trend.locator("option", { hasText: "Cost" })).toHaveCount(1);
  await expect(
    page.getByRole("img", { name: "Compute & storage score trend across last 2 sittings" }),
  ).toBeVisible();
  await trend.selectOption({ label: "Cost & architecture" });
  await expect(
    page.getByRole("img", { name: "Cost & architecture score trend across last 2 sittings" }),
  ).toBeVisible();
});

test("Cloud Practitioner timed practice starts a 20-question clock", async ({ page }) => {
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await page.getByRole("button", { name: "Timed practice", exact: true }).click();
  await expect(page.getByText(/not a full mock/)).toBeVisible();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText("1 / 20")).toBeVisible();
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
});

test("Security Specialty timed practice is not a full mock", async ({ page }) => {
  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await page.getByRole("button", { name: "Timed practice", exact: true }).click();
  await expect(page.getByText(/not a full mock/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Full mock", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText("1 / 20")).toBeVisible();
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
});

test("Cloud Practitioner full mock starts a 65-question clock", async ({ page }) => {
  await page.getByRole("button", { name: /Cloud Practitioner.*CLF-C02/ }).click();
  await page.getByRole("button", { name: "Full mock", exact: true }).click();
  await expect(
    page.getByText(/65 questions drawn from the 153-question CLF-C02 bank/),
  ).toBeVisible();
  await expect(page.getByText(/90 minutes/)).toBeVisible();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText("1 / 65")).toBeVisible();
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
});

test("Security Specialty full mock starts a 65-question clock", async ({ page }) => {
  await page.getByRole("button", { name: /Security – Specialty.*SCS-C02/ }).click();
  await page.getByRole("button", { name: "Full mock", exact: true }).click();
  await expect(
    page.getByText(/65 questions drawn from the 115-question SCS-C02 bank/),
  ).toBeVisible();
  await expect(page.getByText(/170 minutes/)).toBeVisible();
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText("1 / 65")).toBeVisible();
  await expect(page.getByText(/\d+:\d+ remaining/)).toBeVisible();
});
