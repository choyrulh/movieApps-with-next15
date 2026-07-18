/* SlashVerse Service Worker
 * Strategy:
 *  - App shell: Cache First (HTML routes precached on install)
 *  - Static (_next/static, fonts): Stale-While-Revalidate
 *  - Images (image.tmdb.org): Cache First with cap
 *  - API (TMDB / backend recently-watched, etc): Network First with timeout
 */

const VERSION = "v1.1.0";
const SHELL_CACHE = `shell-${VERSION}`;
const STATIC_CACHE = `static-${VERSION}`;
const IMG_CACHE = `img-${VERSION}`;
const API_CACHE = `api-${VERSION}`;

const SHELL_URLS = ["/", "/offline.html", "/manifest.webmanifest"];

const IMG_HOSTS = ["image.tmdb.org"];
const API_HOSTS = ["api.themoviedb.org"];

const MAX_IMG_ENTRIES = 120;
const NETWORK_TIMEOUT_MS = 4000;
const NAV_TIMEOUT_MS = 8000;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll(SHELL_URLS).catch(() => {
        /* tolerate missing offline.html during dev */
      })
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (k) =>
              ![SHELL_CACHE, STATIC_CACHE, IMG_CACHE, API_CACHE].includes(k)
          )
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

const trimCache = async (cacheName, max) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
};

const networkFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  try {
    const network = await Promise.race([
      fetch(request),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), NETWORK_TIMEOUT_MS)
      ),
    ]);
    if (network && network.ok) cache.put(request, network.clone());
    return network;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw err;
  }
};

const cacheFirst = async (request, cacheName, opts = {}) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const network = await fetch(request);
  if (network && network.ok) {
    cache.put(request, network.clone());
    if (opts.maxEntries) trimCache(cacheName, opts.maxEntries);
  }
  return network;
};

const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || refresh;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Same-origin Next static assets
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/_next/static") || url.pathname.startsWith("/fonts/")) {
      event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
      return;
    }

    // App shell HTML navigation: network first, fallback to cached shell, then offline
    if (request.mode === "navigate") {
      event.respondWith(
        (async () => {
          const cache = await caches.open(SHELL_CACHE);
          try {
            const fresh = await Promise.race([
              fetch(request),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error("timeout")), NAV_TIMEOUT_MS)
              ),
            ]);
            // PENTING: hanya cache respons sukses (2xx). Respons error seperti
            // 500 tidak boleh masuk cache agar tidak meracuni app shell.
            if (fresh && fresh.ok) {
              cache.put(request, fresh.clone()).catch(() => {});
            }
            return fresh;
          } catch {
            const cached =
              (await cache.match(request)) || (await cache.match("/"));
            return (
              cached ||
              new Response(
                `<!doctype html><meta charset="utf-8"><title>Offline</title><body style="background:#000;color:#fff;font-family:system-ui;display:grid;place-items:center;height:100vh;text-align:center"><div><h1>Offline</h1><p>Tidak ada koneksi internet.</p></div></body>`,
                { headers: { "Content-Type": "text/html; charset=utf-8" } }
              )
            );
          }
        })()
      );
      return;
    }
  }

  // Cross-origin images
  if (IMG_HOSTS.includes(url.hostname)) {
    event.respondWith(
      cacheFirst(request, IMG_CACHE, { maxEntries: MAX_IMG_ENTRIES }).catch(
        () => caches.match(request)
      )
    );
    return;
  }

  // TMDB API
  if (API_HOSTS.includes(url.hostname)) {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }
});
