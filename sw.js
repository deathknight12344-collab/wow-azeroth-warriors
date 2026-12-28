'use strict';

const CACHE_NAME = 'wow-azeroth-warriors-v2.4.2';
const APP_VER = '2.4.2';
const SCOPE_PATH = new URL('./', self.location.href).pathname;
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=' + APP_VER,
  './js/config.js?v=' + APP_VER,
  './js/assets_loader.js?v=' + APP_VER,
  './js/audio.js?v=' + APP_VER,
  './js/net.js?v=' + APP_VER,
  './js/engine.js?v=' + APP_VER,
  './js/ui.js?v=' + APP_VER
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // v2.2.1：逐一以 cache:'reload' 繞過瀏覽器 HTTP 快取，避免 install 時寫入舊版檔案造成新舊混合
      .then((cache) => Promise.all(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => {})
        )
      ))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  // v2.4.2：僅攔截本應用路徑，絕不攔截同源其他 repo（如 /taojinke-assets/）
  if (url.pathname.includes('/taojinke-assets/')) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;

  // 導航請求（index.html）一律重新驗證，避免 HTTP 快取拿到舊版入口頁
  const netReq = req.mode === 'navigate' ? new Request(req, { cache: 'no-cache' }) : req;
  event.respondWith(
    fetch(netReq)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => {
        if (req.mode === 'navigate') {
          return caches.match(req, { ignoreSearch: true }).then((cached) => cached || caches.match('./index.html'));
        }
        return caches.match(req)
          .then((cached) => cached || caches.match(req, { ignoreSearch: true }))
          .then((cached) => cached || new Response('', { status: 503, statusText: 'Offline' }));
      })
  );
});
