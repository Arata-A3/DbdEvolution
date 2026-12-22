// オフラインでも開けるようにするサービスワーカー。
// 通信できるときは常に最新を取りに行き（ネットワーク優先）、できないときだけ保存分を使う。
const CACHE = 'dbdevolution-v1';
const FILES = ['./', 'index.html', 'save-store.js', 'version-history.js', 'version.json', 'lib/break_infinity.min.js',
    'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// 同じドメインのほかのアプリと保存場所を共有しているので、自分の名前で始まる古い保存だけを消す
self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dbdevolution-') && k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const req = e.request;
    const url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== self.location.origin) return;
    // ブラウザの保存分を使わずに毎回サーバーに確かめる（新しい HTML と古い JS が混ざらないように）
    const fresh = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
    e.respondWith(
        fetch(fresh)
            .then((res) => {
                if (res.ok) {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put(req, copy));
                }
                return res;
            })
            .catch(() => caches.match(req, { ignoreSearch: true })
                .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
                .then((hit) => hit || Response.error()))
    );
});
