const CACHE = 'more-checklist-v1';
const BASE = new URL('./', self.location.href).pathname; // /more-strawberry/checklist/
const INDEX = new URL('./index.html', self.location.href).href;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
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

/* 네트워크 우선 · 실패하면 캐시. 배포 후 수정 내용이 바로 반영되고 오프라인에서도 열립니다. */
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;

  const isPage = req.mode === 'navigate';

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          const key = isPage ? INDEX : req;
          caches.open(CACHE).then(cache => cache.put(key, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(isPage ? INDEX : req).then(hit => {
          if (hit) return hit;
          if (isPage) return caches.match('./');
          return new Response('', { status: 504, statusText: 'offline' });
        })
      )
  );
});
