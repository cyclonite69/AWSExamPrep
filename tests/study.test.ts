import assert from "node:assert/strict";
import test from "node:test";
import { questionById } from "../src/data/engine";
import { isMultiQuestion } from "../src/data/types";
import { MAX_PROGRESS_IMPORT_BYTES, useStudy } from "../src/store/study";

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
  const sessionQuestionId = store.getState().active?.questionIds[0];
  const sessionQuestion = sessionQuestionId ? questionById(sessionQuestionId) : undefined;
  assert.ok(sessionQuestion && sessionQuestionId && !isMultiQuestion(sessionQuestion));
  store.getState().pick(sessionQuestion.answer);
  store.getState().reveal();
  store.getState().submit();

  const exported = store.getState().exportProgress();
  store.getState().resetProgress();
  const outcome = store.getState().importProgress(exported);
  assert.equal(outcome.ok, true);
  assert.equal(store.getState().sessions.length, 1);
  assert.equal(store.getState().notesByQuestion[questionId], "Compare the failover tradeoffs.");

  store.getState().resetProgress();
  store.getState().start("foundation");
  const active = store.getState().active;
  const firstQuestionId = active?.questionIds[0];
  const firstQuestion = firstQuestionId ? questionById(firstQuestionId) : undefined;
  assert.ok(firstQuestion && firstQuestionId && !isMultiQuestion(firstQuestion));
  store.getState().pick(firstQuestion.answer);
  store.getState().reveal();
  assert.equal(store.getState().active?.revealed[firstQuestionId], true);
  store.getState().submit();
  assert.equal(store.getState().sessions[0]?.total, 18);
  assert.equal(store.getState().view, "results");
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
