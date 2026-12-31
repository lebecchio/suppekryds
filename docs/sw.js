// Serve from cache for offline play, and refresh the cache in the background.
const CACHE = "superliga-grid-v14";
self.window = self;
importScripts("data.js");
const FILES = ["./", "index.html", "style.css", "data.js", "game.js", "app.js", "fx.js", "sound.js", "font/PressStart2P-Regular.ttf", "manifest.webmanifest", "icon-180.png", "favicon.ico", "favicon.png", "icon-512.png",
  ...self.DATA.clubs.map(c => c.logo).filter(Boolean)];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request);
    const fresh = fetch(e.request).then(r => {
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    });
    if (!cached) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return cached;
  }));
});
