import assert from "node:assert/strict";
import test from "node:test";
import { questionById } from "../src/data/engine";
import { answerIndices } from "../src/data/types";
import {
  MAX_PROGRESS_IMPORT_BYTES,
  capSessions,
  sanitizePersistedStudyState,
  sessionExamId,
  useStudy,
} from "../src/store/study";

function answerCurrentCorrectly() {
  const active = useStudy.getState().active;
  const id = active?.questionIds[active.cursor];
  const question = id ? questionById(id) : undefined;
  assert.ok(question && id);
  for (const choice of answerIndices(question)) useStudy.getState().pick(choice);
  return id;
}

test("study store starts timed mocks, saves notes, and round-trips progress", () => {
  const store = useStudy;
  store.getState().resetProgress();

  store.getState().start("full");
  const full = store.getState().active;
  assert.equal(full?.questionIds.length, 65);
  assert.equal(full?.learn, false);
  assert.equal(full?.limitMs, 130 * 60 * 1000);

  store.getState().start("all-saa");
  const allSaa = store.getState().active;
  assert.equal(allSaa?.questionIds.length, 174);
  assert.equal(new Set(allSaa?.questionIds).size, 174);
  assert.equal(allSaa?.learn, true);

  const questionId = allSaa?.questionIds[0];
  assert.ok(questionId);
  store.getState().setNote(questionId, "Compare the failover tradeoffs.");
  assert.equal(store.getState().notesByQuestion[questionId], "Compare the failover tradeoffs.");

  store.getState().start("foundation");
  answerCurrentCorrectly();
  store.getState().reveal();
  store.getState().submit();

  const exported = store.getState().exportProgress();
  store.getState().resetProgress();
  const outcome = store.getState().importProgress(exported);
  assert.equal(outcome.ok, true);
  assert.equal(store.getState().sessions.length, 1);
  assert.equal(store.getState().selectedExam, "clf-c02");
  assert.equal(store.getState().notesByQuestion[questionId], "Compare the failover tradeoffs.");

  store.getState().resetProgress();
  store.getState().start("foundation");
  const firstQuestionId = answerCurrentCorrectly();
  store.getState().reveal();
  assert.equal(store.getState().active?.revealed[firstQuestionId], true);
  store.getState().submit();
  assert.equal(store.getState().sessions[0]?.total, 10);
  assert.equal(store.getState().view, "results");
  store.getState().resetProgress();
});

test("exam modules scope sessions and prevent SAA mocks in the Cloud Practitioner module", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("clf-c02");
  store.getState().start("climb");
  assert.equal(store.getState().active, null);
  store.getState().start("timed");
  const clfTimed = store.getState().active;
  assert.equal(clfTimed?.examId, "clf-c02");
  assert.equal(clfTimed?.mode, "timed");
  assert.equal(clfTimed?.learn, false);
  assert.equal(clfTimed?.questionIds.length, 20);
  assert.equal(clfTimed?.limitMs, 30 * 60 * 1000);
  store.getState().start("full");
  const clfFull = store.getState().active;
  assert.equal(clfFull?.examId, "clf-c02");
  assert.equal(clfFull?.mode, "full");
  assert.equal(clfFull?.learn, false);
  assert.equal(clfFull?.questionIds.length, 65);
  assert.equal(new Set(clfFull?.questionIds).size, 65);
  assert.equal(clfFull?.limitMs, 90 * 60 * 1000);
  assert.ok(clfFull?.questionIds.every((id) => questionById(id)?.examId === "clf-c02"));

  store.getState().start("foundation");
  const clfSession = store.getState().active;
  assert.equal(clfSession?.examId, "clf-c02");
  assert.equal(clfSession?.questionIds.length, 10);
  assert.ok(clfSession?.questionIds.every((id) => questionById(id)?.examId === "clf-c02"));

  store.getState().setExam("saa-c03");
  store.getState().start("full");
  const saaSession = store.getState().active;
  assert.equal(saaSession?.examId, "saa-c03");
  assert.equal(saaSession?.questionIds.length, 65);
  assert.ok(saaSession?.questionIds.every((id) => questionById(id)?.examId === "saa-c03"));
  store.getState().resetProgress();
});

test("topic drills save their topic and stay inside the selected module", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("clf-c02");
  store.getState().start("topic", "clf-services", undefined, "clf-c02", "AWS Lambda");

  const active = store.getState().active;
  assert.equal(active?.mode, "topic");
  assert.equal(active?.topic, "AWS Lambda");
  assert.ok(active?.questionIds.every((id) => questionById(id)?.topic === "AWS Lambda"));
  store.getState().submit();
  assert.equal(store.getState().sessions[0]?.topic, "AWS Lambda");

  const exported = store.getState().exportProgress();
  store.getState().resetProgress();
  assert.equal(store.getState().importProgress(exported).ok, true);
  assert.equal(store.getState().sessions[0]?.topic, "AWS Lambda");
  store.getState().resetProgress();
});

test("version 1 progress exports remain importable as SAA progress", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("saa-c03");
  store.getState().start("full");
  store.getState().submit();

  const legacy = JSON.parse(store.getState().exportProgress()) as Record<string, unknown>;
  legacy.version = 1;
  delete legacy.selectedExam;
  store.getState().resetProgress();

  const outcome = store.getState().importProgress(JSON.stringify(legacy));
  assert.equal(outcome.ok, true);
  assert.equal(store.getState().selectedExam, "saa-c03");
  assert.equal(store.getState().sessions[0]?.examId, "saa-c03");
  store.getState().resetProgress();
});

test("progress import rejects unsafe data without changing saved progress", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setNote("f01", "Keep this existing note.");

  const wrongApp = store.getState().exportProgress();
  const wrongAppData = JSON.parse(wrongApp) as Record<string, unknown>;
  wrongAppData.app = "another-app";
  assert.equal(store.getState().importProgress(JSON.stringify(wrongAppData)).ok, false);

  const unsupportedVersion = JSON.parse(wrongApp) as Record<string, unknown>;
  unsupportedVersion.version = 99;
  assert.equal(store.getState().importProgress(JSON.stringify(unsupportedVersion)).ok, false);

  const invalidAnswer = JSON.parse(wrongApp) as {
    lastByQuestion: Record<string, unknown>;
  };
  invalidAnswer.lastByQuestion.f01 = { choice: 5, correct: true, at: Date.now() };
  assert.equal(store.getState().importProgress(JSON.stringify(invalidAnswer)).ok, false);

  assert.equal(
    store.getState().importProgress(" ".repeat(MAX_PROGRESS_IMPORT_BYTES + 1)).ok,
    false,
  );
  assert.equal(store.getState().notesByQuestion.f01, "Keep this existing note.");
  store.getState().resetProgress();
});

test("multi-select picks stop at the required count and reveal only complete answers", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().start("review", undefined, ["ct23"]);
  const question = questionById("ct23");
  assert.ok(question);

  store.getState().pick(0);
  store.getState().reveal();
  assert.equal(store.getState().active?.revealed.ct23, undefined);
  assert.equal(store.getState().lastByQuestion.ct23, undefined);

  store.getState().pick(1);
  store.getState().pick(2);
  assert.deepEqual(store.getState().active?.picks.ct23, [0, 1]);

  store.getState().pick(0);
  assert.deepEqual(store.getState().active?.picks.ct23, [1]);
  store.getState().pick(0);
  store.getState().reveal();
  assert.equal(store.getState().active?.revealed.ct23, true);
  assert.equal(store.getState().lastByQuestion.ct23?.correct, true);
  store.getState().resetProgress();
});

test("timed exams score blank answers as missed and ignore learn-mode reveals", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("saa-c03");
  store.getState().start("mini");
  const active = store.getState().active;
  assert.ok(active);
  const firstId = active.questionIds[0]!;

  store.getState().reveal();
  assert.equal(store.getState().active?.revealed[firstId], undefined);

  store.getState().submit();
  const blankSession = store.getState().sessions[0];
  assert.equal(blankSession?.total, 20);
  assert.equal(blankSession?.correct, 0);
  assert.equal(blankSession?.missedIds.length, 20);
  assert.equal(Object.keys(store.getState().lastByQuestion).length, 0);

  store.getState().start("mini");
  const answeredId = answerCurrentCorrectly();
  store.getState().reveal();
  assert.equal(store.getState().active?.revealed[answeredId], undefined);
  store.getState().submit();
  assert.equal(store.getState().sessions[0]?.correct, 1);
  assert.equal(store.getState().lastByQuestion[answeredId]?.correct, true);

  store.getState().start("mini");
  const timed = store.getState().active;
  assert.ok(timed?.limitMs);
  store.setState({
    active: { ...timed, startedAt: Date.now() - timed.limitMs - 5_000 },
  });
  store.getState().submit(true);
  assert.equal(store.getState().sessions[0]?.timedOut, true);
  assert.equal(store.getState().sessions[0]?.durationMs, timed.limitMs);
  store.getState().resetProgress();
});

test("learn sessions keep Next locked until reveal and still allow question-map jumps", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("clf-c02");
  store.getState().start("foundation");
  const active = store.getState().active;
  assert.ok(active);
  assert.ok(active.choiceOrders);
  for (const id of active.questionIds) {
    const question = questionById(id);
    const order: number[] | undefined = active.choiceOrders?.[id];
    assert.ok(question);
    assert.ok(order);
    assert.equal(order.length, question.choices.length);
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      Array.from({ length: question.choices.length }, (_, index) => index),
    );
  }

  store.getState().next();
  assert.equal(store.getState().active?.cursor, 0);
  store.getState().goTo(3);
  assert.equal(store.getState().active?.cursor, 3);

  store.getState().start("review", undefined, ["c01", "missing", "c02"]);
  assert.deepEqual(store.getState().active?.questionIds, ["c01", "c02"]);
  store.getState().resetProgress();
});

test("progress import rejects score mismatches without changing saved progress", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setNote("f01", "Keep this existing note.");
  store.getState().setExam("clf-c02");
  store.getState().start("foundation");
  answerCurrentCorrectly();
  store.getState().reveal();
  store.getState().submit();

  const exported = store.getState().exportProgress();
  const mismatchedScore = JSON.parse(exported) as {
    sessions: Array<{ correct: number }>;
  };
  mismatchedScore.sessions[0]!.correct = 0;
  assert.equal(store.getState().importProgress(JSON.stringify(mismatchedScore)).ok, false);

  const mismatchedRecord = JSON.parse(exported) as {
    lastByQuestion: Record<string, { correct: boolean }>;
  };
  const recordedId = Object.keys(mismatchedRecord.lastByQuestion)[0];
  assert.ok(recordedId);
  mismatchedRecord.lastByQuestion[recordedId]!.correct = false;
  assert.equal(store.getState().importProgress(JSON.stringify(mismatchedRecord)).ok, false);

  assert.equal(store.getState().notesByQuestion.f01, "Keep this existing note.");
  assert.equal(store.getState().sessions.length, 1);
  store.getState().resetProgress();
});

test("SCS-C02 rejects SAA mocks, offers timed practice, and round-trips progress", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("scs-c02");
  store.getState().start("climb");
  assert.equal(store.getState().active, null);
  store.getState().start("mini");
  assert.equal(store.getState().active, null);
  store.getState().start("all-saa");
  assert.equal(store.getState().active, null);
  store.getState().start("timed");
  const scsTimed = store.getState().active;
  assert.equal(scsTimed?.examId, "scs-c02");
  assert.equal(scsTimed?.questionIds.length, 20);
  assert.equal(scsTimed?.limitMs, 50 * 60 * 1000);
  assert.equal(scsTimed?.learn, false);
  store.getState().start("full");
  const scsFull = store.getState().active;
  assert.equal(scsFull?.examId, "scs-c02");
  assert.equal(scsFull?.mode, "full");
  assert.equal(scsFull?.learn, false);
  assert.equal(scsFull?.questionIds.length, 65);
  assert.equal(new Set(scsFull?.questionIds).size, 65);
  assert.equal(scsFull?.limitMs, 170 * 60 * 1000);
  assert.ok(scsFull?.questionIds.every((id) => questionById(id)?.examId === "scs-c02"));

  store.getState().start("practice");
  const session = store.getState().active;
  assert.equal(session?.examId, "scs-c02");
  assert.equal(session?.learn, true);
  assert.equal(session?.questionIds.length, 10);
  assert.ok(session?.questionIds.every((id) => questionById(id)?.examId === "scs-c02"));

  answerCurrentCorrectly();
  store.getState().reveal();
  store.getState().submit();
  assert.equal(store.getState().sessions[0]?.examId, "scs-c02");
  assert.equal(store.getState().sessions[0]?.mode, "practice");

  const exported = store.getState().exportProgress();
  store.getState().resetProgress();
  const outcome = store.getState().importProgress(exported);
  assert.equal(outcome.ok, true);
  assert.equal(store.getState().selectedExam, "scs-c02");
  assert.equal(store.getState().sessions[0]?.examId, "scs-c02");
  store.getState().resetProgress();
});

test("rehydrated progress keeps valid records and drops malformed ones", () => {
  const cleaned = sanitizePersistedStudyState({
    selectedExam: "not-an-exam",
    lastByQuestion: {
      f01: { choice: 1, correct: true, at: 1, attempts: 1, streak: 1, nextDueAt: 2 },
      f02: { choice: 9, correct: true, at: 1 },
      missing: { choice: 0, correct: false, at: 1 },
    },
    notesByQuestion: { f01: "Keep this note.", f02: "   ", c01: 12 },
    sessions: [{ id: "bad-session" }],
    streak: { count: -3, lastDay: "nope" },
    active: {
      id: "restore-me",
      mode: "foundation",
      examId: "clf-c02",
      questionIds: ["f01", "missing", "f01"],
      cursor: 99,
      picks: { f01: 1, missing: 0 },
      revealed: { f01: true, missing: true },
      flagged: { f01: true },
      startedAt: 1,
      submitted: false,
    },
  });

  assert.equal(cleaned.selectedExam, "saa-c03");
  assert.equal(cleaned.lastByQuestion.f01?.correct, true);
  assert.equal(cleaned.lastByQuestion.f02, undefined);
  assert.equal(cleaned.notesByQuestion.f01, "Keep this note.");
  assert.equal(cleaned.notesByQuestion.f02, undefined);
  assert.equal(cleaned.sessions.length, 0);
  assert.deepEqual(cleaned.streak, { count: 0, lastDay: "" });
  assert.deepEqual(cleaned.active?.questionIds, ["f01"]);
  assert.equal(cleaned.active?.cursor, 0);
  assert.deepEqual(cleaned.active?.picks, { f01: 1 });
  assert.equal(cleaned.active?.revealed.f01, true);
  assert.equal(cleaned.active?.flagged.f01, true);
});

test("saved sittings keep the latest 20 results for each exam", () => {
  const sessions = [
    ...Array.from({ length: 21 }, (_, index) => ({
      id: `saa-${index}`,
      examId: "saa-c03" as const,
      mode: "climb" as const,
      at: 100 - index,
      correct: 0,
      total: 1,
      durationMs: 1,
      timedOut: false,
      missedIds: ["c01"],
      questionIds: ["c01"],
      picks: { c01: null },
    })),
    {
      id: "clf-keep",
      examId: "clf-c02" as const,
      mode: "foundation" as const,
      at: 1,
      correct: 0,
      total: 1,
      durationMs: 1,
      timedOut: false,
      missedIds: ["f01"],
      questionIds: ["f01"],
      picks: { f01: null },
    },
  ];
  const capped = capSessions(sessions);
  assert.equal(capped.filter((session) => sessionExamId(session) === "saa-c03").length, 20);
  assert.equal(capped.filter((session) => sessionExamId(session) === "clf-c02").length, 1);
  assert.ok(capped.some((session) => session.id === "clf-keep"));
  assert.equal(
    capped.some((session) => session.id === "saa-20"),
    false,
  );

  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("clf-c02");
  store.getState().start("foundation");
  store.getState().submit();
  store.getState().setExam("saa-c03");
  for (let index = 0; index < 21; index += 1) {
    store.getState().start("climb");
    store.getState().submit();
  }
  const saved = store.getState().sessions;
  assert.equal(saved.filter((session) => sessionExamId(session) === "saa-c03").length, 20);
  assert.equal(saved.filter((session) => sessionExamId(session) === "clf-c02").length, 1);
  store.getState().resetProgress();
});

test("progress import rejects duplicate session IDs and oversized UTF-8 payloads", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setNote("f01", "Keep existing note.");
  store.getState().setExam("clf-c02");
  store.getState().start("foundation");
  store.getState().submit();

  const payload = JSON.parse(store.getState().exportProgress()) as {
    sessions: Array<{ id: string }>;
  };
  const duplicate = {
    ...payload,
    sessions: [payload.sessions[0]!, { ...payload.sessions[0]! }],
  };
  const outcome = store.getState().importProgress(JSON.stringify(duplicate));
  assert.equal(outcome.ok, false);
  assert.equal(store.getState().notesByQuestion.f01, "Keep existing note.");

  const sanitized = sanitizePersistedStudyState({ sessions: duplicate.sessions });
  assert.equal(sanitized.sessions.length, 1);

  const oversizedUtf8 = "é".repeat(1_100_000);
  assert.ok(oversizedUtf8.length < 2 * 1024 * 1024);
  assert.ok(new TextEncoder().encode(oversizedUtf8).byteLength > 2 * 1024 * 1024);
  assert.equal(store.getState().importProgress(oversizedUtf8).ok, false);
  assert.equal(store.getState().notesByQuestion.f01, "Keep existing note.");
  store.getState().resetProgress();
});
