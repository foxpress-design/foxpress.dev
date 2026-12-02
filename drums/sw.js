// Cache-first copy of the drum machine for offline use. Cache name changes with the files.
const CACHE = "drums-e453cd1893", FILES = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","ui.js","shim.js","drums.js","app.css"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()).catch(() => {})); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()).catch(() => {})); });
self.addEventListener("fetch", e => { if (e.request.method !== "GET") return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)).catch(() => caches.match("index.html"))); });
