// Cache big model/runtime files first; network-first for app files so updates arrive promptly.
const C = "plate-v34";
const SHELL = ["./", "index.html", "app.js", "foods.json", "labels.json", "manifest.json", "icon-192.png", "icon-512.png", "favicon.ico", "intro.mp4", "ort/ort.wasm.min.js", "ort/ort-wasm-simd-threaded.mjs", "ort/ort-wasm-simd-threaded.wasm", "model.onnx", "thumbs/biryani.jpg", "thumbs/chai.jpg", "thumbs/chicken.jpg", "thumbs/curd.jpg", "thumbs/dal.jpg", "thumbs/dosa.jpg", "thumbs/egg.jpg", "thumbs/idli.jpg", "thumbs/paneer.jpg", "thumbs/rice.jpg", "thumbs/roti.jpg", "thumbs/sabzi.jpg", "thumbs/sweet.jpg"];
const BIG = p => p.endsWith("/model.onnx") || p.endsWith("/intro.mp4") || p.includes("/ort/") || p.includes("/thumbs/");
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting())) });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())) });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (BIG(u.pathname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)) } return r })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)) } return r }).catch(() => caches.match(e.request)));
});
