// Cambia este número cuando modifiques index.html, styles.css o app.js
// para que los móviles descarguen la versión nueva.
const VERSION = 'v5';
const CACHE = `estiramientos-${VERSION}`;

const CORE = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.json',
  'exercises.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // Guarda también las imágenes de los ejercicios para uso sin conexión
    try {
      const lista = await (await fetch('exercises.json', { cache: 'no-cache' })).json();
      const imgs = (Array.isArray(lista) ? lista : lista.ejercicios || []).flatMap((e) => e.imagenes || [e.imagen]).filter(Boolean);
      await Promise.all(imgs.map((u) => cache.add(u).catch(() => {})));
    } catch { /* se cachearán al usarse */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Código, estilos, página y exercises.json: primero la red (así ves siempre la última versión);
  // si no hay conexión (o tarda más de 4 s) usa la copia guardada.
  const d = req.destination;
  if (req.mode === 'navigate' || url.pathname.endsWith('/exercises.json') ||
      d === 'script' || d === 'style' || d === 'manifest') {
    event.respondWith(redPrimero(req));
    return;
  }
  // Imágenes: desde caché al instante y se actualizan en segundo plano
  event.respondWith(cachePrimeroYActualiza(req));
});

async function redPrimero(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req, { cache: 'no-cache' }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)),
    ]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
    return Response.error();
  }
}

async function cachePrimeroYActualiza(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const red = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (hit) { red; return hit; }
  const res = await red;
  if (res) return res;
  if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
  return Response.error();
}
