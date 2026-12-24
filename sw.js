/* FIOS Results service worker: caches the app shell only.
   Downloads, print, PDF/Word generation and saved data are untouched:
   non-GET and blob/download requests are never intercepted, and no
   page carrying an invite token is ever stored. */
var CACHE = 'fios-results-shell-v33-subject-names-readable';
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-maskable.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (res) { return c.put(u, res); });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    /* Network-first so updates arrive; cache fallback keeps the app
       opening offline with data still in localStorage. Invite links
       are never written to the cache. */
    var isInvite = url.search.indexOf('resultsInvite=') >= 0;
    e.respondWith(fetch(req).then(function (res) {
      if (!isInvite) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
      }
      return res;
    }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  /* Only the known shell files are cache-served; anything else on
     this origin goes to the network and is not stored. */
  var shellPaths = ['/', '/index.html', '/manifest.webmanifest',
    '/icon.svg', '/icon-maskable.svg', '/fios-results/',
    '/fios-results/index.html', '/fios-results/manifest.webmanifest',
    '/fios-results/icon.svg', '/fios-results/icon-maskable.svg'];
  if (shellPaths.indexOf(url.pathname) < 0) return;
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
