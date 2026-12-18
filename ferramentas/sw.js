'use strict';
/* Service worker da página Ferramentas EPR — escopo restrito a /ferramentas/.
   Não interfere no service worker da raiz do jediel.com (jediel-v15):
   este registro só controla navegações dentro de /ferramentas/, por ser o
   escopo mais específico para esse caminho. */

const CACHE = 'ferramentas-epr-v3';
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.startsWith('ferramentas-epr-') && k !== CACHE)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/ferramentas/')) return;

  if (request.mode === 'navigate') {
    // Rede primeiro para a página nunca ficar presa numa versão antiga;
    // cache só como reserva offline.
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put('./', copy));
          }
          return response;
        })
        .catch(() => caches.match('./', { ignoreSearch: true }))
    );
    return;
  }

  // Ícones/manifesto: cache primeiro, atualiza em segundo plano.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      const network = fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
