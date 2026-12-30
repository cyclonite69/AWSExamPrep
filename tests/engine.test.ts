import assert from "node:assert/strict";
import test from "node:test";
import {
  allocatePillarCounts,
  climbFocus,
  drawClimb,
  drawTopic,
  drawDomain,
  drawDue,
  drawFoundation,
  drawWeighted,
  mulberry32,
  questionsForExam,
  readiness,
  type LastMap,
} from "../src/data/engine";
import { assertBank, QUESTIONS } from "../src/data/questions";
import { QUESTION_MAP } from "../src/data/questions";
import { answerIndices } from "../src/data/types";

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
    assert.ok(question.pillar);
    counts[question.pillar] += 1;
  }
  assert.deepEqual(counts, { secure: 19, resilient: 17, performant: 16, cost: 13 });
});

test("climb prioritizes foundations until its readiness threshold is met", () => {
  const ids = drawClimb({}, mulberry32(7), 1_800_000_000_000);
  assert.equal(ids.length, 10);
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));
  assert.deepEqual(
    new Set(ids.map((id) => QUESTION_MAP.get(id)?.domain)),
    new Set(["clf-concepts", "clf-security", "clf-services", "clf-billing"]),
  );
  assert.equal(climbFocus({}).phase, "foundation");

  const ready: LastMap = {};
  for (const domain of ["clf-concepts", "clf-security", "clf-services", "clf-billing"]) {
    for (const question of QUESTIONS.filter(
      (item) => item.examId === "clf-c02" && item.domain === domain,
    ).slice(0, 3)) {
      const answers = answerIndices(question);
      ready[question.id] = {
        choice: answers.length === 1 ? answers[0]! : answers,
        correct: true,
        at: 1,
      };
    }
  }
  assert.equal(climbFocus(ready).phase, "domains");
  const scenarioIds = drawClimb(ready, mulberry32(8), 1_800_000_000_000);
  assert.equal(scenarioIds.length, 10);
  assert.ok(scenarioIds.every((id) => QUESTION_MAP.get(id)?.examId === "saa-c03"));
});

test("short practice sets prefer missed and unseen questions", () => {
  const now = 1_800_000_000_000;
  const clf = questionsForExam("clf-c02");
  const missed = clf[0]!;
  const unseen = [clf[1]!, clf[2]!];
  const last: LastMap = {
    [missed.id]: { choice: 0, correct: false, at: 1 },
  };
  for (const question of clf.slice(3)) {
    last[question.id] = { choice: 0, correct: true, at: 1, streak: 5, nextDueAt: now + 86_400_000 };
  }

  const ids = drawFoundation(last, mulberry32(3), now);
  assert.equal(ids.length, 10);
  assert.equal(ids[0], missed.id);
  assert.deepEqual(new Set(ids.slice(1, 3)), new Set(unseen.map((question) => question.id)));
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));

  const domainIds = drawDomain("compute", {}, mulberry32(5), "saa-c03", now);
  assert.equal(domainIds.length, 10);
  assert.ok(domainIds.every((id) => QUESTION_MAP.get(id)?.domain === "compute"));

  const duePool = questionsForExam("saa-c03").slice(0, 12);
  const dueLast: LastMap = {};
  for (const question of duePool) dueLast[question.id] = { choice: 0, correct: false, at: 1 };
  const dueIds = drawDue(dueLast, mulberry32(9), "saa-c03", now);
  assert.equal(dueIds.length, 10);
  assert.ok(dueIds.every((id) => duePool.some((question) => question.id === id)));
  assert.equal(
    drawDue({ [duePool[0]!.id]: dueLast[duePool[0]!.id]! }, mulberry32(1), "saa-c03", now).length,
    1,
  );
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

test("exam modules own separate question pools and progress", () => {
  const cloudPractitioner = questionsForExam("clf-c02");
  const solutionsArchitect = questionsForExam("saa-c03");
  assert.equal(cloudPractitioner.length, 90);
  assert.equal(solutionsArchitect.length, 144);
  assert.ok(cloudPractitioner.every((question) => question.examId === "clf-c02"));
  assert.ok(solutionsArchitect.every((question) => question.examId === "saa-c03"));
  assert.equal(readiness({}, "clf-c02"), null);
  assert.equal(readiness({}, "saa-c03"), null);
  assert.deepEqual(
    ["clf-concepts", "clf-security", "clf-services", "clf-billing"].map(
      (domain) => cloudPractitioner.filter((question) => question.domain === domain).length,
    ),
    [22, 27, 30, 11],
  );
  assert.equal(cloudPractitioner.filter((question) => question.kind === "multi").length, 12);

  const conceptsReady: LastMap = {};
  for (const question of cloudPractitioner
    .filter((item) => item.domain === "clf-concepts")
    .slice(0, 6)) {
    const answers = answerIndices(question);
    conceptsReady[question.id] = {
      choice: answers.length === 1 ? answers[0]! : answers,
      correct: true,
      at: 1,
    };
  }
  assert.equal(readiness(conceptsReady, "clf-c02"), 0.24);
});

test("topic drills return only questions from the selected topic", () => {
  const ids = drawTopic("AWS Lambda", {}, mulberry32(31), "clf-c02");
  assert.ok(ids.length > 0);
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.topic === "AWS Lambda"));
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));
});

test("Security Specialty (SCS-C02) owns a weighted practice pool and isolates progress", () => {
  const security = questionsForExam("scs-c02");
  assert.equal(security.length, 75);
  assert.ok(security.every((question) => question.examId === "scs-c02"));
  assert.ok(security.every((question) => question.level === "exam" && !question.pillar));
  assert.equal(readiness({}, "scs-c02"), null);
  assert.deepEqual(
    [
      "scs-threat",
      "scs-logging",
      "scs-infrastructure",
      "scs-iam",
      "scs-data",
      "scs-governance",
    ].map((domain) => security.filter((question) => question.domain === domain).length),
    [11, 13, 15, 12, 13, 11],
  );
  assert.equal(security.filter((question) => question.kind === "multi").length, 12);

  const infraReady: LastMap = {};
  for (const question of security
    .filter((item) => item.domain === "scs-infrastructure")
    .slice(0, 6)) {
    const answers = answerIndices(question);
    infraReady[question.id] = {
      choice: answers.length === 1 ? answers[0]! : answers,
      correct: true,
      at: 1,
    };
  }
  assert.equal(readiness(infraReady, "scs-c02"), 0.2);
  assert.equal(readiness(infraReady, "clf-c02"), null);
  assert.equal(readiness(infraReady, "saa-c03"), null);

  const topicIds = drawTopic("AWS Config auto-remediation", {}, mulberry32(19), "scs-c02");
  assert.equal(topicIds.length, 1);
  assert.equal(QUESTION_MAP.get(topicIds[0]!)?.examId, "scs-c02");
});
