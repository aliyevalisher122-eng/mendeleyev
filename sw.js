// Mendeleyev kundaligi — tez ochilish va internetsiz ishlash uchun kesh
const CACHE = "mk-v2";
const CORE = ["./", "index.html", "manifest.json", "data/books.json",
  "fonts/manrope-latin-500-normal.woff2", "fonts/manrope-latin-600-normal.woff2",
  "fonts/manrope-latin-700-normal.woff2", "fonts/manrope-latin-800-normal.woff2",
  "icons/icon-192.png", "icons/apple-touch-icon.png"];
const isFresh = u => u.pathname.endsWith("/index.html") || u.pathname.endsWith("/") || u.pathname.endsWith("books.json") || u.pathname.endsWith("sw.js");
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    // Eski «?t=...» / «?u=...» nusxalar: ular eskirgan ro'yxatni qaytarib, kitobni yo'qotib qo'yardi
    .then(() => caches.open(CACHE)).then(async c => { for (const r of await c.keys()) { const u = new URL(r.url); if (u.search && isFresh(u)) await c.delete(r); } })
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.endsWith(".mp3")) return; // musiqa: bo'lib-bo'lib yuklanadi, keshga olinmaydi
  const fresh = r.mode === "navigate" || isFresh(u);
  if (fresh) {
    // Avval internetdan (yangi versiya darrov keladi), 2,5 soniyada javob bo'lmasa yoki internet yo'q bo'lsa — keshdan
    e.respondWith(caches.open(CACHE).then(async c => {
      const key = u.origin + u.pathname; // bitta nusxa: har safar yangisi bilan almashadi
      const hit = await c.match(key);
      const net = fetch(r.url, { cache: "no-cache" }).then(res => { if (res.ok) c.put(key, res.clone()); return res; });
      if (!hit) return net;
      return Promise.race([net.catch(() => hit), new Promise(ok => setTimeout(() => ok(hit), 2500))]);
    }));
  } else {
    // Kitoblar (?v=...), shriftlar, rasmlar: keshdan, bo'lmasa internetdan
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) c.put(r, res.clone());
      return res;
    }));
  }
});
