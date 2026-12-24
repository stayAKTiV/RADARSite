// Keep the installed web app network-fresh. The worker deliberately does not
// cache HTML, route data, build assets, or editorial updates: those always come
// from the official RADARCharts origin, so the app never serves stale content.
//
// The one exception is the offline fallback. An installed app opened with no
// network would otherwise show the browser's own error page; instead we
// precache a single static document and serve it only when a top-level
// navigation fails. Nothing else is intercepted, so there is no cache to go// stale and no risk of a bad cached response breaking a load.
const OFFLINE_URL = "/offline.html";
const OFFLINE_CACHE = "radar-offline-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      // A failed precache must never block the worker from installing; the app
      // stays fully usable and simply falls back to the browser's error page.
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("radar-cache-") ||
                (key.startsWith("radar-offline-") && key !== OFFLINE_CACHE)
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Allow the app to promote an installed-but-waiting worker only when it
// explicitly requests an update.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Only top-level GET navigations are considered, and only when they fail.
  // Every
  // successful request is served straight from the network, uncached.
  if (request.mode !== "navigate" || request.method !== "GET") return;
  event.respondWith(
    fetch(request).catch(() =>
      caches
        .open(OFFLINE_CACHE)
        .then((cache) => cache.match(OFFLINE_URL))
        .then((cached) => cached || Response.error())
    )
  );
});
