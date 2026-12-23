// Офлайн: текст Библии и шрифты берутся из кэша, страница — из сети, если она доступна.
const CACHE = "bm-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  const fonts = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (!fonts && u.origin !== location.origin) return;
  if (u.pathname.startsWith("/api/") || u.pathname === "/login" || u.pathname === "/logout") return;
  const good = r => r && (r.ok || r.type === "opaque") && !r.redirected;
  if (fonts || u.pathname.startsWith("/data/")) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (good(r)) c.put(req, r.clone()); return r;
    }));
    return;
  }
  e.respondWith(fetch(req).then(r => {
    if (good(r)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/")) || Response.error()));
});
