// Trace offline support.
// Everything the app needs is cached on install, so it opens with no connection.
// Pages: try the network briefly so updates arrive, fall back to the cache when offline or slow.
// Only this app's own caches are ever deleted: Game Night and Macro Kitchen share this site.
const CACHE = "trace-v3";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("trace-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const fromCache = () => caches.match(req, { ignoreSearch: true })
    .then(r => r || (req.mode === "navigate" ? caches.match("index.html") : Response.error()));
  const net = fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  });
  // A weak signal can hang for a long time; after 3 seconds use the saved copy instead.
  const slow = new Promise(res => setTimeout(res, 3000)).then(fromCache);
  e.respondWith(Promise.race([net.catch(fromCache), slow.then(r => (r && r.ok) ? r : net.catch(fromCache))]));
  e.waitUntil(net.catch(() => {}));
});
