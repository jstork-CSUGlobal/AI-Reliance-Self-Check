// Offline cache. Bump VERSION when any file below changes.
const VERSION = "arsc-v9";
const FILES = [
  "./",
  "index.html",
  "privacy.html",
  "terms.html",
  "styles.css",
  "engine.js",
  "answers.js",
  "app.js",
  "tips.js",
  "config.js",
  "train/index.html",
  "train/hub.css",
  "train/hub.js",
  "train/audit.js",
  "train/delegate.js",
  "train/drills.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "fredoka.woff2",
  "logo.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Network first so updates show up; only cache OK responses; fallback to cache when offline.
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() => caches.match(e.request).then((m) => m || (e.request.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
