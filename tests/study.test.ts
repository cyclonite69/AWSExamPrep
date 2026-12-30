import assert from "node:assert/strict";
import test from "node:test";
import { questionById } from "../src/data/engine";
import { answerIndices } from "../src/data/types";
import { MAX_PROGRESS_IMPORT_BYTES, useStudy } from "../src/store/study";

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
  assert.equal(allSaa?.questionIds.length, 144);
  assert.equal(new Set(allSaa?.questionIds).size, 144);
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

test("SCS-C02 runs as a practice-only module and round-trips progress", () => {
  const store = useStudy;
  store.getState().resetProgress();
  store.getState().setExam("scs-c02");
  store.getState().start("climb");
  assert.equal(store.getState().active, null);
  store.getState().start("mini");
  assert.equal(store.getState().active, null);
  store.getState().start("full");
  assert.equal(store.getState().active, null);
  store.getState().start("all-saa");
  assert.equal(store.getState().active, null);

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
