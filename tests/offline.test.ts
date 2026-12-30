import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the production service worker caches successful responses and precaches app shells", () => {
  const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(worker, /aws-exam-prep-v2/);
  assert.match(worker, /\/quiz/);
  assert.match(worker, /\/icon-192\.png/);
  assert.match(worker, /\/icon-512\.png/);
  assert.match(worker, /if \(response\.ok\)/);
  assert.match(worker, /precacheDocument/);
});

test("the web manifest includes PNG install icons", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
  ) as { icons: Array<{ src: string; sizes: string; type: string }> };
  assert.ok(
    manifest.icons.some((icon) => icon.src === "/icon-192.png" && icon.sizes === "192x192"),
  );
  assert.ok(
    manifest.icons.some((icon) => icon.src === "/icon-512.png" && icon.sizes === "512x512"),
  );
});
