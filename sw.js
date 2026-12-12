/* Коридор+ · сервис-воркер
   Стратегия: страница игры всегда свежая (network-first + no-cache),
   остальные файлы — из кэша (cache-first) с догрузкой в кэш.
   Меняешь index.html на GitHub → приложение видит новую версию при следующем запуске.
   Если меняешь иконки/манифест — подними версию CACHE ниже (v3, v4...). */
var CACHE = 'koridor-v2';
var CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;

  /* Страница игры: сначала сеть (без устаревшего HTTP-кэша), офлайн — последний сохранённый вариант. */
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' })
        .then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
            return res;
          }
          return caches.match('./index.html').then(function (hit) { return hit || res; });
        })
        .catch(function () {
          return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
        })
    );
    return;
  }

  /* Остальное (иконки, манифест, шрифты): кэш, при промахе — сеть и запись в кэш. */
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      });
    })
  );
});
