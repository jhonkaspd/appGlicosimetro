/*
  Teste Semanal do Glicosímetro — PWA | sw.js
  Versão: 1.14 | Dezembro 2026
  + Nova versão do cache (textos da entrada)
  Versão: 1.13 | Dezembro 2026
  + Nova versão do cache (Início igual ao protótipo)
  Versão: 1.12 | Dezembro 2026
  + Inclui ck.js e mapa.js no cache (checklist e mapa do mês único)
  Versão: 1.11 | Dezembro 2026
  + Nova versão do cache (QR Code retirado)
  Versão: 1.10 | Dezembro 2026
  + Nova versão do cache (QR da Engenharia Clínica)
  Versão: 1.9 | Dezembro 2026
  + Nova versão do cache (umidade e termômetro de dois eletrodos)
  Versão: 1.9 | Dezembro 2026
  + Nova versão do cache (umidade e termômetro de dois eletrodos)
  Versão: 1.8 | Dezembro 2026
  + Nova versão do cache (opções de admin)
  Versão: 1.7 | Dezembro 2026
  + Nova versão do cache (cadastro com escolha dos campos)
  Versão: 1.6 | Dezembro 2026
  + Nova versão do cache para os aparelhos baixarem o ícone novo (prancheta)
  Versão: 1.5 | Dezembro 2026
  + Nova versão do cache para os celulares baixarem a tela de cadastro atualizada
  Versão: 1.4 | Dezembro 2026
  + Inclui temp.js no cache
  Versão: 1.3 | Dezembro 2026
  + Guarda os arquivos do app para abrir rápido; busca sempre a versão nova
    quando há internet (rede primeiro). As chamadas à API não passam pelo cache.
  Ao publicar mudanças nos arquivos, aumente VERSAO para renovar o cache.
*/
const VERSAO = 'tse-v1.14';
const ARQUIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'temp.js', 'ck.js', 'mapa.js', 'config.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req).then((resp) => {
      const copia = resp.clone();
      caches.open(VERSAO).then((c) => c.put(req, copia));
      return resp;
    }).catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
