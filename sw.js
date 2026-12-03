// 오프라인 지원: 앱 파일을 폰에 저장해두고, 인터넷이 없으면 저장본으로 연다.
// 인터넷이 있으면 항상 최신 버전을 먼저 받아온다 (업데이트 즉시 반영).
const CACHE = 'med-tracker-v4';
const CORE = ['./', './index.html', './manifest.json'];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function putInCache(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
}

function networkFirst(req) {
  // cache: 'no-cache' → GitHub Pages의 10분 캐시(max-age=600)를 무시하고 항상 새 버전 확인
  const network = fetch(req, { cache: 'no-cache' }).then(res => putInCache(req, res));
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS));
  return Promise.race([network, timeout]).catch(() =>
    caches.match(req, { ignoreSearch: true })
      .then(r => r || caches.match('./index.html'))
      .then(r => r || network)
  );
}

function cacheFirst(req) {
  return caches.match(req).then(r => r || fetch(req).then(res => putInCache(req, res)));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) e.respondWith(networkFirst(req));
  else if (url.hostname === 'cdn.jsdelivr.net') e.respondWith(cacheFirst(req));
});
