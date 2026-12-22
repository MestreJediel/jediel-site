'use strict';
/* Service worker do Coral Belo Anjo (jediel.com/coral/).
   Guarda a página completa (com as letras) no aparelho para reabrir
   offline sempre. Áudios ficam fora: são pesados e continuam online.
   Com internet, a página nova entra na hora (rede primeiro). */

const CACHE = 'coral-v1';
const PAGINA = './index.html';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.add(PAGINA))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('coral-') && k !== CACHE)
            .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // API e áudios (R2): rede normal
  if (/\.(mp3|m4a|ogg|wav)$/i.test(url.pathname)) return; // áudio nunca entra no cache

  if (request.mode === 'navigate') {
    // Rede primeiro: versão nova entra quando há internet; sem internet,
    // abre a cópia guardada no aparelho.
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then(async response => {
          if (response && response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put(PAGINA, response.clone());
          }
          return response;
        })
        .catch(async () =>
          await caches.match(PAGINA) ||
          new Response(
            '<!doctype html><html lang="pt-BR"><meta charset="utf-8">' +
            '<meta name="viewport" content="width=device-width,initial-scale=1">' +
            '<title>Sem conexão | Coral Belo Anjo</title>' +
            '<p style="font-family:system-ui;padding:24px">Sem conexão no momento. ' +
            'Abra o portal uma vez com internet para ele ficar guardado no aparelho.</p></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
        )
    );
  }
});
