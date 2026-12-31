import assert from "node:assert/strict";
import test from "node:test";
import { sessionIdFromPath } from "../src/lib/result-route";

test("sessionIdFromPath decodes result IDs and rejects invalid paths", () => {
  assert.equal(sessionIdFromPath("/results/session-1"), "session-1");
  assert.equal(sessionIdFromPath("/results/session%2Fpart"), "session/part");
  assert.equal(sessionIdFromPath("/results/%"), null);
  assert.equal(sessionIdFromPath("/results/%E0%A4%A"), null);
  assert.equal(sessionIdFromPath("/results/   "), null);
  assert.equal(sessionIdFromPath("/quiz"), null);
});
