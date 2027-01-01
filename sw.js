const CACHE = "boutikpro-v1";

self.addEventListener("install", () => { self.skipWaiting(); });

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const cles = await caches.keys();
    await Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Adresse sans le paramètre « t » (utilisé pour forcer le rechargement) */
function cleDe(u) {
  const p = new URLSearchParams(u.search);
  p.delete("t");
  const s = p.toString();
  return u.origin + u.pathname + (s ? "?" + s : "");
}

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin && u.hostname !== "www.gstatic.com") return;

  e.respondWith((async () => {
    try {
      const rep = await fetch(r, { cache: "no-cache" });
      if (rep && rep.status === 200) {
        const c = await caches.open(CACHE);
        c.put(cleDe(u), rep.clone());
      }
      return rep;
    } catch (err) {
      const m = await caches.match(cleDe(u));
      if (m) return m;
      if (r.mode === "navigate") {
        const i = await caches.match(u.origin + u.pathname.replace(/[^/]*$/, "") + "index.html");
        if (i) return i;
      }
      throw err;
    }
  })());
});
