import assert from "node:assert/strict";
import test from "node:test";
import {
  allocatePillarCounts,
  climbFocus,
  drawClimb,
  drawWeighted,
  mulberry32,
  readiness,
  type LastMap,
} from "../src/data/engine";
import { assertBank, QUESTIONS } from "../src/data/questions";
import { QUESTION_MAP } from "../src/data/questions";

test("weighted allocation keeps the requested total and published proportions", () => {
  assert.deepEqual(allocatePillarCounts(65), {
    secure: 19,
    resilient: 17,
    performant: 16,
    cost: 13,
  });

  const ids = drawWeighted(65, mulberry32(42));
  assert.equal(ids.length, 65);
  assert.equal(new Set(ids).size, 65);
  const counts = { secure: 0, resilient: 0, performant: 0, cost: 0 };
  for (const id of ids) {
    const question = QUESTION_MAP.get(id);
    assert.ok(question);
    counts[question.pillar] += 1;
  }
  assert.deepEqual(counts, { secure: 19, resilient: 17, performant: 16, cost: 13 });
});

test("climb prioritizes foundations until its readiness threshold is met", () => {
  const ids = drawClimb({}, mulberry32(7), 1_800_000_000_000);
  assert.equal(ids.length, 10);
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.domain === "foundations"));
  assert.equal(climbFocus({}).phase, "foundation");

  const ready: LastMap = {};
  for (const question of QUESTIONS.filter((item) => item.domain === "foundations").slice(0, 8)) {
    ready[question.id] = { choice: 0, correct: true, at: 1 };
  }
  assert.equal(climbFocus(ready).phase, "domains");
  const scenarioIds = drawClimb(ready, mulberry32(8), 1_800_000_000_000);
  assert.equal(scenarioIds.length, 10);
  assert.ok(scenarioIds.every((id) => QUESTION_MAP.get(id)?.domain !== "foundations"));
});

test("readiness is empty before attempts and reflects completed domain coverage", () => {
  assert.equal(readiness({}), null);
  const last: LastMap = {};
  const compute = QUESTIONS.filter((question) => question.domain === "compute").slice(0, 6);
  for (const question of compute) {
    last[question.id] = { choice: 0, correct: true, at: 1 };
  }
  assert.equal(readiness(last), 1 / 6);
});

test("question bank invariants accept the bank and reject duplicate IDs", () => {
  assert.doesNotThrow(() => assertBank(QUESTIONS));
  assert.throws(() => assertBank([QUESTIONS[0]!, QUESTIONS[0]!]), /Duplicate question id/);
});
