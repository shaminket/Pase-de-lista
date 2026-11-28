/* ==========================================================================
   Service Worker — Sistema Digital de Asistencia ENP 4 UNAM
   Soporte offline y carga rápida con rutas relativas (./) para GitHub Pages
   ========================================================================== */

const CACHE_NAME = 'enp4-asistencia-v2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './mac.html',
  './movil.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './legal/aviso-de-privacidad.html',
  './legal/terminos-y-condiciones.html',

  './grupos/408.html',
  './grupos/409.html',
  './grupos/410.html',
  './grupos/415.html',
  './grupos/516.html',
  './grupos/614.html',

  './css/shared.css',
  './css/mac.css',
  './css/movil.css',

  './js/app.js',
  './js/attendance.js',
  './js/backup.js',
  './js/barcode.js',
  './js/database.js',
  './js/device-detection.js',
  './js/dynamic-list.js',
  './js/pdf.js',

  './data/students/index.js',
  './data/students/index.json',
  './data/students/408.js',
  './data/students/409.js',
  './data/students/410.js',
  './data/students/415.js',
  './data/students/516.js',
  './data/students/614.js',
  './data/students/408.json',
  './data/students/409.json',
  './data/students/410.json',
  './data/students/415.json',
  './data/students/516.json',
  './data/students/614.json',

  './assets/enp4-logo.png',
  './assets/unam-logo.png',
  './assets/enp4-logo.jpg',
  './assets/unam-logo.jpg',
  './assets/logos-data.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        // Actualizar caché en segundo plano cuando haya red
        fetch(event.request)
          .then((networkRes) => {
            if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('', { status: 503, statusText: 'Sin conexión' });
        });
    })
  );
});
