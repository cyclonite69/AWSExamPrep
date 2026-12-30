import assert from "node:assert/strict";
import test from "node:test";
import { questionById } from "../src/data/engine";
import { isMultiQuestion } from "../src/data/types";
import { useStudy } from "../src/store/study";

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

  const exported = store.getState().exportProgress();
  store.getState().resetProgress();
  const outcome = store.getState().importProgress(exported);
  assert.equal(outcome.ok, true);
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
