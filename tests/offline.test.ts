import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const origin = "https://study.example";

function serviceWorker(fetcher: typeof fetch, entries: Array<[string, Response]> = []) {
  const worker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  const listeners = new Map<string, (event: any) => void>();
  const cache = new Map(entries);
  const key = (request: string | Request) =>
    typeof request === "string" ? new URL(request, origin).href : request.url;
  const cacheApi = {
    open: async () => ({
      put: async (request: string | Request, response: Response) => {
        cache.set(key(request), response.clone());
      },
    }),
    match: async (request: string | Request) => cache.get(key(request))?.clone(),
    keys: async () => [],
    delete: async () => true,
  };
  const self = {
    location: { origin },
    clients: { claim: async () => undefined },
    addEventListener: (type: string, listener: (event: any) => void) =>
      listeners.set(type, listener),
    skipWaiting: () => undefined,
  };
  vm.runInNewContext(worker, {
    self,
    caches: cacheApi,
    fetch: fetcher,
    URL,
    Response,
    Set,
    Promise,
  });

  async function request(url: string, mode = "cors", method = "GET") {
    let responsePromise: Promise<Response> | undefined;
    listeners.get("fetch")?.({
      request: { url: new URL(url, origin).href, mode, method },
      respondWith: (response: Promise<Response>) => {
        responsePromise = response;
      },
    });
    return responsePromise;
  }

  return { cache, request };
}

test("the service worker caches successful responses and serves them offline", async () => {
  let online = true;
  const harness = serviceWorker(async () => {
    if (!online) throw new Error("offline");
    return new Response("fresh asset");
  });

  const onlineResponse = await harness.request("/assets/app.js");
  assert.equal(await onlineResponse?.text(), "fresh asset");
  await new Promise((resolve) => setImmediate(resolve));
  online = false;

  const offlineResponse = await harness.request("/assets/app.js");
  assert.equal(offlineResponse?.status, 200);
  assert.equal(await offlineResponse?.text(), "fresh asset");
});

test("offline navigations fall back to the cached home document", async () => {
  const harness = serviceWorker(async () => {
    throw new Error("offline");
  }, [[`${origin}/`, new Response("cached home")]]);

  const response = await harness.request("/study", "navigate");
  assert.equal(response?.status, 200);
  assert.equal(await response?.text(), "cached home");

  const missingAsset = await harness.request("/assets/missing.js");
  assert.equal(missingAsset?.status, 503);
  assert.equal(await missingAsset?.text(), "Offline");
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
