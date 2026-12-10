'use strict';
/* Service worker do jediel.com — uso offline após o primeiro acesso.
   GitHub Pages: caminhos relativos ao escopo (raiz do site). */

const CACHE = 'jediel-v7';

const PRECACHE = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'jediel.jpg',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'en/',
  'es/',
  'fr/',
  'de/',
  'it/',
  'nl/',
  'pl/',
  'sv/',
  'manual-de-campo/',
  'en/manual-de-campo/',
  'es/manual-de-campo/',
  'fr/manual-de-campo/',
  'de/manual-de-campo/',
  'it/manual-de-campo/',
  'nl/manual-de-campo/',
  'pl/manual-de-campo/',
  'sv/manual-de-campo/',
  'amostra-gratis/manual/',
  'sobre.html',
  'privacidade.html',
  'contato.html',
  'queda-de-tensao/',
  'consumo-energia/',
  'corrente-potencia/',
  'escala-4-20ma/',
  'pt100/',
  'termopar/',
  'divisor-tensao-led/',
  'awg-mm2/',
  'lei-de-ohm/',
  'codigo-resistor/',
  'corrente-motor/',
  'correcao-fator-potencia/',
  'autonomia-bateria/',
  'bitola-cabo-disjuntor/',
  'dimensionamento-solar/',
  'escala-sensores-clp/',
  'conversor-modbus/',
  'paineis-serie-paralelo/',
  'faixa-mppt-inversor/',
  'cabo-solar/',
  'fusivel-string-solar/',
  'geracao-solar-economia/',
  'potencia-inversor-solar/',
  'bateria-solar/',
  'inclinacao-painel-solar/',
  'sombreamento-solar/',
  'guia-multimetro/',
  'guia-alicate-amperimetro/',
  'guia-ferramentas/'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(PRECACHE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // afiliados/externos: rede normal
  if (url.pathname.endsWith('.pdf')) return; // PDFs grandes: rede normal

  if (request.mode === 'navigate') {
    // Páginas: rede primeiro (conteúdo sempre atual), cache como reserva offline.
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true })
          .then(cached => cached || caches.match('./')))
    );
    return;
  }

  // Assets (CSS/JS/imagens): cache primeiro, atualiza em segundo plano.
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
