'use strict';
/* Service worker do jediel.com — uso offline após o primeiro acesso.
   GitHub Pages: caminhos relativos ao escopo (raiz do site). */

/* v24 (01/01/2027): home nova em 6 áreas com subbotões nos 9 idiomas.
   As homes e /livros/ já estavam no precache abaixo. */
const CACHE = 'jediel-v31';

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
  'biblioteca-classica/',
  'biblioteca-internacional/',
  'combo-bibliotecas/',
  'bibliotecas/',
  'biblioteca-maconica/',
  'livros/',
  'livros/dom-casmurro/',
  'livros/memorias-postumas-de-bras-cubas/',
  'livros/o-cortico/',
  'livros/iracema/',
  'livros/o-guarani/',
  'livros/os-maias/',
  'livros/o-primo-basilio/',
  'livros/a-escrava-isaura/',
  'livros/triste-fim-de-policarpo-quaresma/',
  'livros/helena/',
  'en/manual-de-campo/',
  'es/manual-de-campo/',
  'fr/manual-de-campo/',
  'de/manual-de-campo/',
  'it/manual-de-campo/',
  'nl/manual-de-campo/',
  'pl/manual-de-campo/',
  'sv/manual-de-campo/',
  'pacote-completo/',
  'en/pacote-completo/',
  'es/pacote-completo/',
  'fr/pacote-completo/',
  'de/pacote-completo/',
  'it/pacote-completo/',
  'nl/pacote-completo/',
  'pl/pacote-completo/',
  'sv/pacote-completo/',
  'amostra-gratis/manual/',
  'sobre.html',
  'privacidade.html',
  'contato.html',
  'queda-de-tensao/',
  'consumo-energia/',
  'btu-ar-condicionado/',
  'en/btu-ar-condicionado/',
  'es/btu-ar-condicionado/',
  'fr/btu-ar-condicionado/',
  'de/btu-ar-condicionado/',
  'it/btu-ar-condicionado/',
  'nl/btu-ar-condicionado/',
  'pl/btu-ar-condicionado/',
  'sv/btu-ar-condicionado/',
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
  'ocupacao-eletroduto/',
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
  'guia-ferramentas/',
  'carga-maxima-4-20ma/',
  'guia-sensor-indutivo-capacitivo/',
  'en/queda-de-tensao/',
  'en/consumo-energia/',
  'en/corrente-potencia/',
  'en/escala-4-20ma/',
  'en/pt100/',
  'en/termopar/',
  'en/divisor-tensao-led/',
  'en/awg-mm2/',
  'en/lei-de-ohm/',
  'en/codigo-resistor/',
  'en/corrente-motor/',
  'en/correcao-fator-potencia/',
  'en/autonomia-bateria/',
  'en/bitola-cabo-disjuntor/',
  'en/dimensionamento-solar/',
  'en/escala-sensores-clp/',
  'en/conversor-modbus/',
  'en/paineis-serie-paralelo/',
  'en/faixa-mppt-inversor/',
  'en/cabo-solar/',
  'en/fusivel-string-solar/',
  'en/geracao-solar-economia/',
  'en/potencia-inversor-solar/',
  'en/bateria-solar/',
  'en/inclinacao-painel-solar/',
  'en/sombreamento-solar/',
  'en/guia-multimetro/',
  'en/guia-alicate-amperimetro/',
  'en/guia-ferramentas/',
  'es/queda-de-tensao/',
  'es/consumo-energia/',
  'es/corrente-potencia/',
  'es/escala-4-20ma/',
  'es/pt100/',
  'es/termopar/',
  'es/divisor-tensao-led/',
  'es/awg-mm2/',
  'es/lei-de-ohm/',
  'es/codigo-resistor/',
  'es/corrente-motor/',
  'es/correcao-fator-potencia/',
  'es/autonomia-bateria/',
  'es/bitola-cabo-disjuntor/',
  'es/dimensionamento-solar/',
  'es/escala-sensores-clp/',
  'es/conversor-modbus/',
  'es/paineis-serie-paralelo/',
  'es/faixa-mppt-inversor/',
  'es/cabo-solar/',
  'es/fusivel-string-solar/',
  'es/geracao-solar-economia/',
  'es/potencia-inversor-solar/',
  'es/bateria-solar/',
  'es/inclinacao-painel-solar/',
  'es/sombreamento-solar/',
  'es/guia-multimetro/',
  'es/guia-alicate-amperimetro/',
  'es/guia-ferramentas/',
  'fr/queda-de-tensao/',
  'fr/consumo-energia/',
  'fr/corrente-potencia/',
  'fr/escala-4-20ma/',
  'fr/pt100/',
  'fr/termopar/',
  'fr/divisor-tensao-led/',
  'fr/awg-mm2/',
  'fr/lei-de-ohm/',
  'fr/codigo-resistor/',
  'fr/corrente-motor/',
  'fr/correcao-fator-potencia/',
  'fr/autonomia-bateria/',
  'fr/bitola-cabo-disjuntor/',
  'fr/dimensionamento-solar/',
  'fr/escala-sensores-clp/',
  'fr/conversor-modbus/',
  'fr/paineis-serie-paralelo/',
  'fr/faixa-mppt-inversor/',
  'fr/cabo-solar/',
  'fr/fusivel-string-solar/',
  'fr/geracao-solar-economia/',
  'fr/potencia-inversor-solar/',
  'fr/bateria-solar/',
  'fr/inclinacao-painel-solar/',
  'fr/sombreamento-solar/',
  'fr/guia-multimetro/',
  'fr/guia-alicate-amperimetro/',
  'fr/guia-ferramentas/',
  'de/queda-de-tensao/',
  'de/consumo-energia/',
  'de/corrente-potencia/',
  'de/escala-4-20ma/',
  'de/pt100/',
  'de/termopar/',
  'de/divisor-tensao-led/',
  'de/awg-mm2/',
  'de/lei-de-ohm/',
  'de/codigo-resistor/',
  'de/corrente-motor/',
  'de/correcao-fator-potencia/',
  'de/autonomia-bateria/',
  'de/bitola-cabo-disjuntor/',
  'de/dimensionamento-solar/',
  'de/escala-sensores-clp/',
  'de/conversor-modbus/',
  'de/paineis-serie-paralelo/',
  'de/faixa-mppt-inversor/',
  'de/cabo-solar/',
  'de/fusivel-string-solar/',
  'de/geracao-solar-economia/',
  'de/potencia-inversor-solar/',
  'de/bateria-solar/',
  'de/inclinacao-painel-solar/',
  'de/sombreamento-solar/',
  'de/guia-multimetro/',
  'de/guia-alicate-amperimetro/',
  'de/guia-ferramentas/',
  'it/queda-de-tensao/',
  'it/consumo-energia/',
  'it/corrente-potencia/',
  'it/escala-4-20ma/',
  'it/pt100/',
  'it/termopar/',
  'it/divisor-tensao-led/',
  'it/awg-mm2/',
  'it/lei-de-ohm/',
  'it/codigo-resistor/',
  'it/corrente-motor/',
  'it/correcao-fator-potencia/',
  'it/autonomia-bateria/',
  'it/bitola-cabo-disjuntor/',
  'it/dimensionamento-solar/',
  'it/escala-sensores-clp/',
  'it/conversor-modbus/',
  'it/paineis-serie-paralelo/',
  'it/faixa-mppt-inversor/',
  'it/cabo-solar/',
  'it/fusivel-string-solar/',
  'it/geracao-solar-economia/',
  'it/potencia-inversor-solar/',
  'it/bateria-solar/',
  'it/inclinacao-painel-solar/',
  'it/sombreamento-solar/',
  'it/guia-multimetro/',
  'it/guia-alicate-amperimetro/',
  'it/guia-ferramentas/',
  'nl/queda-de-tensao/',
  'nl/consumo-energia/',
  'nl/corrente-potencia/',
  'nl/escala-4-20ma/',
  'nl/pt100/',
  'nl/termopar/',
  'nl/divisor-tensao-led/',
  'nl/awg-mm2/',
  'nl/lei-de-ohm/',
  'nl/codigo-resistor/',
  'nl/corrente-motor/',
  'nl/correcao-fator-potencia/',
  'nl/autonomia-bateria/',
  'nl/bitola-cabo-disjuntor/',
  'nl/dimensionamento-solar/',
  'nl/escala-sensores-clp/',
  'nl/conversor-modbus/',
  'nl/paineis-serie-paralelo/',
  'nl/faixa-mppt-inversor/',
  'nl/cabo-solar/',
  'nl/fusivel-string-solar/',
  'nl/geracao-solar-economia/',
  'nl/potencia-inversor-solar/',
  'nl/bateria-solar/',
  'nl/inclinacao-painel-solar/',
  'nl/sombreamento-solar/',
  'nl/guia-multimetro/',
  'nl/guia-alicate-amperimetro/',
  'nl/guia-ferramentas/',
  'pl/queda-de-tensao/',
  'pl/consumo-energia/',
  'pl/corrente-potencia/',
  'pl/escala-4-20ma/',
  'pl/pt100/',
  'pl/termopar/',
  'pl/divisor-tensao-led/',
  'pl/awg-mm2/',
  'pl/lei-de-ohm/',
  'pl/codigo-resistor/',
  'pl/corrente-motor/',
  'pl/correcao-fator-potencia/',
  'pl/autonomia-bateria/',
  'pl/bitola-cabo-disjuntor/',
  'pl/dimensionamento-solar/',
  'pl/escala-sensores-clp/',
  'pl/conversor-modbus/',
  'pl/paineis-serie-paralelo/',
  'pl/faixa-mppt-inversor/',
  'pl/cabo-solar/',
  'pl/fusivel-string-solar/',
  'pl/geracao-solar-economia/',
  'pl/potencia-inversor-solar/',
  'pl/bateria-solar/',
  'pl/inclinacao-painel-solar/',
  'pl/sombreamento-solar/',
  'pl/guia-multimetro/',
  'pl/guia-alicate-amperimetro/',
  'pl/guia-ferramentas/',
  'sv/queda-de-tensao/',
  'sv/consumo-energia/',
  'sv/corrente-potencia/',
  'sv/escala-4-20ma/',
  'sv/pt100/',
  'sv/termopar/',
  'sv/divisor-tensao-led/',
  'sv/awg-mm2/',
  'sv/lei-de-ohm/',
  'sv/codigo-resistor/',
  'sv/corrente-motor/',
  'sv/correcao-fator-potencia/',
  'sv/autonomia-bateria/',
  'sv/bitola-cabo-disjuntor/',
  'sv/dimensionamento-solar/',
  'sv/escala-sensores-clp/',
  'sv/conversor-modbus/',
  'sv/paineis-serie-paralelo/',
  'sv/faixa-mppt-inversor/',
  'sv/cabo-solar/',
  'sv/fusivel-string-solar/',
  'sv/geracao-solar-economia/',
  'sv/potencia-inversor-solar/',
  'sv/bateria-solar/',
  'sv/inclinacao-painel-solar/',
  'sv/sombreamento-solar/',
  'sv/guia-multimetro/',
  'sv/guia-alicate-amperimetro/',
  'sv/guia-ferramentas/'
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
      .then(() => self.registration.navigationPreload?.enable())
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
    const paginaComercial = /(^|\/)(bibliotecas|biblioteca-classica|biblioteca-internacional|biblioteca-maconica|combo-bibliotecas|manual-de-campo|pacote-completo|amostra-gratis)(\/|$)/.test(url.pathname);
    const buscarERenovar = async () => {
      try {
        const preload = await event.preloadResponse;
        const response = preload || await fetch(request, { cache: 'no-cache' });
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return null;
      }
    };
    const semConexao = () => new Response(
      '<!doctype html><html lang="pt-BR"><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Sem conexão | jediel.com</title>' +
      '<p style="font-family:system-ui;padding:24px">Sem conexão no momento. ' +
      'Reconecte e recarregue esta página.</p></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );

    if (paginaComercial) {
      // Páginas de venda: rede primeiro para preço/amostra/oferta nunca
      // ficarem presos numa versão antiga; cache só como reserva offline.
      event.respondWith(
        buscarERenovar().then(async response =>
          response || await caches.match(request, { ignoreSearch: true }) || semConexao()
        )
      );
      return;
    }

    // Demais navegações (calculadoras/guias): página em cache abre na hora
    // (sem splash/home intermediária) e é atualizada em segundo plano para
    // a próxima visita. Sem cache, busca na rede; offline sem cache nunca
    // cai na home.
    const atualizar = buscarERenovar();
    event.waitUntil(atualizar);
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then(cached =>
        cached || atualizar.then(response => response || semConexao())
      )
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
