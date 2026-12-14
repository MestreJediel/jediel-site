// Estante de teste: serve dados/<livro>.epub e dados/<livro>.pdf como arquivos
// reais (tipo e nome corretos), a partir dos dados ja publicados em
// dados/<livro>-epub.js / dados/<livro>-pdf.js (base64).
// Sem blob/data URI no clique: o botao e um link direto e o download e normal.
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const m = url.pathname.match(/\/estante-teste\/dados\/([a-z0-9-]+)\.(epub|pdf)$/);
  if (!m) return; // resto da pagina: rede normal
  const slug = m[1], ext = m[2];
  const dadosUrl = new URL('dados/' + slug + '-' + ext + '.js', self.registration.scope);
  e.respondWith((async () => {
    const resp = await fetch(dadosUrl, { cache: 'force-cache' });
    if (!resp.ok) return resp;
    const texto = await resp.text();
    const b64 = texto.replace(/^window\.__livroDados="/, '').replace(/";?\s*$/, '');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const tipo = ext === 'epub' ? 'application/epub+zip' : 'application/pdf';
    const headers = {
      'Content-Type': tipo,
      'Content-Length': String(bytes.length),
    };
    if (ext === 'epub') {
      headers['Content-Disposition'] = 'attachment; filename="' + slug + '.epub"';
    } else {
      headers['Content-Disposition'] = 'inline; filename="' + slug + '.pdf"';
    }
    return new Response(bytes, { status: 200, headers });
  })());
});
