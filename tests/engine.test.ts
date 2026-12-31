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
  drawMissed,
  drawDomainWeighted,
  drawTimed,
  allocateDomainCounts,
  drawWeighted,
  examLength,
  timedSetDescription,
  dueQuestionIds,
  isCorrectPick,
  isDueForReview,
  isPickComplete,
  mulberry32,
  nextAnswerRecord,
  questionsForExam,
  readiness,
  type LastMap,
} from "../src/data/engine";
import { assertBank, QUESTIONS } from "../src/data/questions";
import { QUESTION_MAP } from "../src/data/questions";
import { answerIndices, isMultiQuestion } from "../src/data/types";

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

test("question bank invariants reject exam mismatches and invalid references", () => {
  const sample = QUESTIONS[0]!;
  assert.throws(
    () => assertBank([{ ...sample, examId: "saa-c03" }]),
    /does not match its exam module/,
  );
  assert.throws(
    () =>
      assertBank([
        {
          ...sample,
          references: [{ title: "Unofficial notes", url: "https://example.com/aws-notes" }],
        },
      ]),
    /invalid reference/,
  );
});

test("multi-select scoring requires the exact answer set", () => {
  const question = QUESTIONS.find((item) => item.id === "ct23");
  assert.ok(question && isMultiQuestion(question));
  assert.equal(isPickComplete(question, [0]), false);
  assert.equal(isPickComplete(question, [0, 1]), true);
  assert.equal(isCorrectPick(question, [1, 0]), true);
  assert.equal(isCorrectPick(question, [0, 2]), false);
  assert.equal(isCorrectPick(question, [0]), false);
});

test("spaced review schedules longer intervals after correct streaks", () => {
  const now = 1_800_000_000_000;
  const day = 24 * 60 * 60 * 1000;
  const firstWrong = nextAnswerRecord(undefined, 1, false, now);
  assert.deepEqual(firstWrong, {
    choice: 1,
    correct: false,
    at: now,
    attempts: 1,
    streak: 0,
    nextDueAt: now,
  });
  assert.equal(isDueForReview(firstWrong, now), true);

  const firstCorrect = nextAnswerRecord(firstWrong, 1, true, now);
  assert.equal(firstCorrect.streak, 1);
  assert.equal(firstCorrect.attempts, 2);
  assert.equal(firstCorrect.nextDueAt, now + day);
  assert.equal(isDueForReview(firstCorrect, now + day - 1), false);
  assert.equal(isDueForReview(firstCorrect, now + day), true);

  const secondCorrect = nextAnswerRecord(firstCorrect, 1, true, now + day);
  assert.equal(secondCorrect.streak, 2);
  assert.equal(secondCorrect.nextDueAt, now + day + 3 * day);

  let record = secondCorrect;
  for (let streak = 3; streak <= 6; streak += 1) {
    record = nextAnswerRecord(record, 1, true, now);
  }
  assert.equal(record.streak, 6);
  assert.equal(record.nextDueAt, now + 30 * day);

  const reset = nextAnswerRecord(record, 0, false, now + 1);
  assert.equal(reset.streak, 0);
  assert.equal(reset.nextDueAt, now + 1);
});

test("due review is exam-scoped and includes missed answers", () => {
  const now = 1_800_000_000_000;
  const clf = questionsForExam("clf-c02")[0]!;
  const saa = questionsForExam("saa-c03")[0]!;
  const last: LastMap = {
    [clf.id]: { choice: 0, correct: false, at: 1 },
    [saa.id]: { choice: 0, correct: true, at: now, streak: 1, nextDueAt: now + 86_400_000 },
  };
  assert.deepEqual(dueQuestionIds(last, now, "clf-c02"), [clf.id]);
  assert.deepEqual(dueQuestionIds(last, now, "saa-c03"), []);
  assert.equal(isDueForReview(last[saa.id], now), false);
});

test("climb domain sets draw 4/3/3 questions from the weakest SAA domains", () => {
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
  const ids = drawClimb(ready, mulberry32(8), 1_800_000_000_000);
  assert.equal(ids.length, 10);
  assert.equal(new Set(ids).size, 10);
  const counts = { compute: 0, network: 0, security: 0 };
  for (const id of ids) {
    const question = QUESTION_MAP.get(id);
    assert.equal(question?.examId, "saa-c03");
    assert.ok(
      question?.domain === "compute" ||
        question?.domain === "network" ||
        question?.domain === "security",
    );
    counts[question.domain] += 1;
  }
  assert.deepEqual(counts, { compute: 4, network: 3, security: 3 });
});

test("exam modules own separate question pools and progress", () => {
  const cloudPractitioner = questionsForExam("clf-c02");
  const solutionsArchitect = questionsForExam("saa-c03");
  assert.equal(cloudPractitioner.length, 153);
  assert.equal(solutionsArchitect.length, 174);
  assert.equal(solutionsArchitect.filter((question) => question.kind === "multi").length, 26);
  assert.deepEqual(
    ["secure", "resilient", "performant", "cost"].map(
      (pillar) => solutionsArchitect.filter((question) => question.pillar === pillar).length,
    ),
    [47, 46, 42, 39],
  );
  assert.ok(cloudPractitioner.every((question) => question.examId === "clf-c02"));
  assert.ok(solutionsArchitect.every((question) => question.examId === "saa-c03"));
  assert.equal(readiness({}, "clf-c02"), null);
  assert.equal(readiness({}, "saa-c03"), null);
  assert.deepEqual(
    ["clf-concepts", "clf-security", "clf-services", "clf-billing"].map(
      (domain) => cloudPractitioner.filter((question) => question.domain === domain).length,
    ),
    [36, 45, 54, 18],
  );
  assert.equal(cloudPractitioner.filter((question) => question.kind === "multi").length, 18);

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

test("missed review draws at most one short practice set", () => {
  const last: LastMap = {};
  for (const question of questionsForExam("saa-c03").slice(0, 14)) {
    last[question.id] = { choice: 0, correct: false, at: 1 };
  }
  const ids = drawMissed(last, mulberry32(11), "saa-c03");
  assert.equal(ids.length, 10);
  assert.ok(ids.every((id) => last[id]?.correct === false));
});

test("topic drills return only questions from the selected topic", () => {
  const ids = drawTopic("AWS Lambda", {}, mulberry32(31), "clf-c02");
  assert.ok(ids.length >= 3);
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.topic === "AWS Lambda"));
  assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));

  const saaIds = drawTopic(
    "Serverless and containers",
    {},
    mulberry32(32),
    "saa-c03",
    Date.now(),
    "compute",
  );
  assert.ok(saaIds.length >= 2);
  assert.ok(saaIds.every((id) => QUESTION_MAP.get(id)?.topic === "Serverless and containers"));
});

test("every domain-scoped topic drill has at least three questions", () => {
  const counts = new Map<string, number>();
  for (const question of QUESTIONS) {
    const key = `${question.examId}::${question.domain}::${question.topic}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of counts) {
    assert.ok(count >= 3, `${key} has ${count} question`);
  }

  for (const [topic, domain, examId] of [
    ["Auto Scaling", "compute", "saa-c03"],
    ["Compute pricing", "cost", "saa-c03"],
    ["Storage economics", "cost", "saa-c03"],
    ["Decoupling", "resilience", "saa-c03"],
    ["Encryption", "security", "saa-c03"],
    ["Global infrastructure", "clf-services", "clf-c02"],
    ["AWS Lambda", "clf-services", "clf-c02"],
    ["Monitoring", "clf-services", "clf-c02"],
    ["Firewall Manager", "scs-infrastructure", "scs-c02"],
    ["Root user protection", "scs-iam", "scs-c02"],
  ] as const) {
    const ids = drawTopic(topic, {}, mulberry32(41), examId, Date.now(), domain);
    assert.ok(ids.length >= 3, `${topic} drill returned ${ids.length}`);
    assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.topic === topic));
    assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.domain === domain));
    assert.ok(ids.every((id) => QUESTION_MAP.get(id)?.examId === examId));
  }
});

test("Security Specialty (SCS-C02) owns a weighted practice pool and isolates progress", () => {
  const security = questionsForExam("scs-c02");
  assert.equal(security.length, 115);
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
    [18, 18, 24, 19, 18, 18],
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

  const topicIds = drawTopic("AWS Config and Audit Manager", {}, mulberry32(19), "scs-c02");
  assert.ok(topicIds.length >= 2);
  assert.ok(topicIds.every((id) => QUESTION_MAP.get(id)?.topic === "AWS Config and Audit Manager"));
  assert.equal(QUESTION_MAP.get(topicIds[0]!)?.examId, "scs-c02");
});

test("timed practice draws weighted CLF and SCS sets", () => {
  assert.deepEqual(allocateDomainCounts("clf-c02", 20), {
    "clf-concepts": 5,
    "clf-security": 6,
    "clf-services": 7,
    "clf-billing": 2,
  });
  const clfIds = drawTimed("clf-c02", mulberry32(21));
  assert.equal(clfIds.length, 20);
  assert.equal(new Set(clfIds).size, 20);
  assert.ok(clfIds.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));
  const clfCounts = {
    "clf-concepts": 0,
    "clf-security": 0,
    "clf-services": 0,
    "clf-billing": 0,
  };
  for (const id of clfIds) {
    const domain = QUESTION_MAP.get(id)?.domain;
    if (domain && domain in clfCounts) clfCounts[domain as keyof typeof clfCounts] += 1;
  }
  assert.deepEqual(clfCounts, {
    "clf-concepts": 5,
    "clf-security": 6,
    "clf-services": 7,
    "clf-billing": 2,
  });

  const scsIds = drawTimed("scs-c02", mulberry32(22));
  assert.equal(scsIds.length, 20);
  assert.ok(scsIds.every((id) => QUESTION_MAP.get(id)?.examId === "scs-c02"));
  assert.deepEqual(drawTimed("saa-c03", mulberry32(23)), []);
});

test("full-length CLF and SCS mocks draw 65 weighted questions", () => {
  assert.deepEqual(examLength("full", "clf-c02"), { count: 65, limitMs: 90 * 60 * 1000 });
  assert.deepEqual(examLength("full", "scs-c02"), { count: 65, limitMs: 170 * 60 * 1000 });
  assert.deepEqual(examLength("full", "saa-c03"), { count: 65, limitMs: 130 * 60 * 1000 });
  assert.deepEqual(allocateDomainCounts("clf-c02", 65), {
    "clf-concepts": 16,
    "clf-security": 19,
    "clf-services": 22,
    "clf-billing": 8,
  });
  assert.deepEqual(allocateDomainCounts("scs-c02", 65), {
    "scs-threat": 9,
    "scs-logging": 12,
    "scs-infrastructure": 13,
    "scs-iam": 10,
    "scs-data": 12,
    "scs-governance": 9,
  });

  const clfIds = drawDomainWeighted("clf-c02", 65, mulberry32(51));
  assert.equal(clfIds.length, 65);
  assert.equal(new Set(clfIds).size, 65);
  assert.ok(clfIds.every((id) => QUESTION_MAP.get(id)?.examId === "clf-c02"));
  const clfCounts = {
    "clf-concepts": 0,
    "clf-security": 0,
    "clf-services": 0,
    "clf-billing": 0,
  };
  for (const id of clfIds) {
    const domain = QUESTION_MAP.get(id)?.domain;
    if (domain && domain in clfCounts) clfCounts[domain as keyof typeof clfCounts] += 1;
  }
  assert.deepEqual(clfCounts, {
    "clf-concepts": 16,
    "clf-security": 19,
    "clf-services": 22,
    "clf-billing": 8,
  });

  const scsIds = drawDomainWeighted("scs-c02", 65, mulberry32(52));
  assert.equal(scsIds.length, 65);
  assert.equal(new Set(scsIds).size, 65);
  assert.ok(scsIds.every((id) => QUESTION_MAP.get(id)?.examId === "scs-c02"));
  const scsCounts = {
    "scs-threat": 0,
    "scs-logging": 0,
    "scs-infrastructure": 0,
    "scs-iam": 0,
    "scs-data": 0,
    "scs-governance": 0,
  };
  for (const id of scsIds) {
    const domain = QUESTION_MAP.get(id)?.domain;
    if (domain && domain in scsCounts) scsCounts[domain as keyof typeof scsCounts] += 1;
  }
  assert.deepEqual(scsCounts, {
    "scs-threat": 9,
    "scs-logging": 12,
    "scs-infrastructure": 13,
    "scs-iam": 10,
    "scs-data": 12,
    "scs-governance": 9,
  });
});

test("CLF-C02 questions include specific AWS references without topic false matches", () => {
  const clf = questionsForExam("clf-c02");
  const withSpecific = clf.filter((question) => (question.references?.length ?? 0) >= 2);
  assert.equal(withSpecific.length, clf.length);
  for (const id of ["cs10", "cs11", "cs13", "cs14"]) {
    const question = QUESTION_MAP.get(id);
    assert.ok(question);
    assert.ok(
      !question.references?.some((ref) => ref.title === "Amazon Detective User Guide"),
      `Question ${id} should not match Amazon Detective just from the topic name`,
    );
  }
  const ct05 = QUESTION_MAP.get("ct05");
  assert.ok(ct05?.references?.some((ref) => ref.title === "Amazon S3 User Guide"));
  const cs03 = QUESTION_MAP.get("cs03");
  assert.ok(
    !cs03?.references?.some((ref) => ref.title === "AWS Billing and Cost Management User Guide"),
  );
  const ct10 = QUESTION_MAP.get("ct10");
  assert.ok(ct10?.references?.some((ref) => ref.title === "Amazon DynamoDB Developer Guide"));
  assert.ok(!ct10?.references?.some((ref) => ref.title === "Amazon Aurora User Guide"));
  const expectedReferences: Record<string, string> = {
    ct21: "AWS Elastic Beanstalk Developer Guide",
    ct29: "Amazon Lightsail User Guide",
    ct30: "AWS Batch User Guide",
    ct35: "AWS CloudFormation User Guide",
    ct38: "AWS Outposts User Guide",
    ct39: "Amazon SageMaker AI Developer Guide",
    ct40: "Amazon Rekognition Developer Guide",
    ct41: "AWS Glue User Guide",
    ct42: "Amazon Quick Sight documentation",
    ct43: "Amazon API Gateway Developer Guide",
    ct45: "AWS Snowball Edge Developer Guide",
    ct46: "AWS Trusted Advisor User Guide",
    cb08: "AWS Free Tier User Guide",
  };
  for (const [id, title] of Object.entries(expectedReferences)) {
    const question = QUESTION_MAP.get(id);
    assert.ok(question);
    assert.ok(
      question.references?.some((reference) => reference.title === title),
      `Question ${id} should link to ${title}`,
    );
  }
  const ct47 = QUESTION_MAP.get("ct47");
  assert.ok(ct47?.references?.some((ref) => ref.title === "Amazon Rekognition Developer Guide"));
  assert.ok(ct47?.references?.some((ref) => ref.title === "Amazon Quick Sight documentation"));
});

test("timed set descriptions match the exam count and timing settings", () => {
  assert.match(timedSetDescription("mini"), /20 questions, 40 minutes/);
  assert.match(timedSetDescription("timed", "clf-c02"), /20 questions, 30 minutes/);
  assert.match(timedSetDescription("timed", "scs-c02"), /20 questions, 50 minutes/);
  assert.ok(
    timedSetDescription("full", "clf-c02").includes(
      `${questionsForExam("clf-c02").length}-question CLF-C02 bank`,
    ),
  );
  assert.match(timedSetDescription("full", "scs-c02"), /170 minutes/);
  assert.match(timedSetDescription("full", "scs-c02"), /not an AWS exam/);
});
