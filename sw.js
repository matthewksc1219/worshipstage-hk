/* WorshipStage HK service worker — offline app shell. User media/data stay in IndexedDB/localStorage. */
var CACHE = 'worshipstage-hk-v1.0.1';
var ASSETS = [
'.', 'index.html', 'stage.html', 'manifest.webmanifest', 'version.json',
'assets/style.css', 'assets/core.js', 'assets/i18n.js', 'assets/bible-data.js',
'assets/cloud.js', 'assets/app.js',
'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/jszip.min.js',
'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'favicon-32.png'
];
self.addEventListener('install', function (e) {
e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
e.waitUntil(caches.keys().then(function (keys) {
return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
}).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
if (e.request.method !== 'GET') return;
var url = new URL(e.request.url);
if (url.origin !== self.location.origin) return; /* cloud/AI calls go to network */
if (url.pathname.endsWith('version.json')) {
e.respondWith(fetch(e.request).catch(function () { return caches.match(e.request); }));
return;
}
e.respondWith(caches.match(e.request).then(function (hit) {
return hit || fetch(e.request).then(function (resp) {
var copy = resp.clone();
caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
return resp;
});
}));
});
