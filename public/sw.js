const CACHE = "aws-exam-prep-v2";
const PRECACHE = ["/favicon.svg", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

function sameOriginPath(value) {
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

async function cacheIfOk(cache, request) {
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function precacheDocument(cache, path) {
  try {
    const response = await cacheIfOk(cache, path);
    if (!response.ok) return;
    const html = await response.clone().text();
    const assets = new Set();
    for (const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
      const assetPath = sameOriginPath(match[1]);
      if (!assetPath || assetPath === path) continue;
      if (
        assetPath.startsWith("/assets/") ||
        /\.(?:js|css|svg|png|webmanifest|woff2?)$/.test(assetPath)
      ) {
        assets.add(assetPath);
      }
    }
    await Promise.all(
      [...assets].map(async (asset) => {
        try {
          await cacheIfOk(cache, asset);
        } catch {
          // Keep install going if one hashed asset is unavailable.
        }
      }),
    );
  } catch {
    // A missing document should not block the rest of install.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(PRECACHE);
      await precacheDocument(cache, "/");
      await precacheDocument(cache, "/quiz");
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          const home = await caches.match("/");
          if (home) return home;
        }
        return new Response("Offline", { status: 503 });
      }),
  );
});
