const CACHE_NAME = 'lumi-pwa-v11';
const APP_SHELL = [
    './',
    './index.html',
    './julkatter.png',
    './puzzles/assets/yulegeten-plug.png',
    './puzzles/assets/yulegeten-sigil.png',
    './puzzles/assets/yulegeten-restored.png',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/apple-touch-icon.png',
    './puzzles/index.html',
    './puzzles/nissekod.html',
    './puzzles/assets/player.png',
    './puzzles/assets/exit.png',
    './puzzles/assets/key.png',
    './puzzles/assets/door-reward.png',
    './puzzles/assets/nissekod-reward.png',
    './Audio/Recording1.mp3',
    './Audio/Recording2.mp3',
    './Audio/Recording 3.mp3',
    './Audio/Recording 4.mp3',
    './Audio/Recording5.mp3',
    './Audio/Recording6.mp3',
    './Audio/Recording7.mp3',
    './Audio/Recording8.mp3',
    './Audio/Recording9.mp3',
    './Audio/Recording10.mp3'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => Promise.all(
                cacheNames
                    .filter(cacheName => cacheName.startsWith('lumi-pwa-') && cacheName !== CACHE_NAME)
                    .map(cacheName => caches.delete(cacheName))
            ))
            .then(() => self.clients.claim())
    );
});

async function respondWithCachedRange(request, cachedResponse) {
    const blob = await cachedResponse.blob();
    const totalLength = blob.size;
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');

    if (!range) {
        return new Response(null, {
            status: 416,
            headers: { 'Content-Range': 'bytes */' + totalLength }
        });
    }

    let start = range[1] ? Number(range[1]) : null;
    let end = range[2] ? Number(range[2]) : null;

    if (start === null) {
        const suffixLength = end;
        start = Math.max(totalLength - suffixLength, 0);
        end = totalLength - 1;
    } else {
        end = end === null ? totalLength - 1 : Math.min(end, totalLength - 1);
    }

    if (start >= totalLength || start > end) {
        return new Response(null, {
            status: 416,
            headers: { 'Content-Range': 'bytes */' + totalLength }
        });
    }

    const headers = new Headers(cachedResponse.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + totalLength);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(
        blob.slice(start, end + 1, cachedResponse.headers.get('Content-Type') || 'application/octet-stream'),
        { status: 206, statusText: 'Partial Content', headers }
    );
}

self.addEventListener('fetch', event => {
    const request = event.request;
    const requestUrl = new URL(request.url);

    if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);

        if (request.mode === 'navigate') {
            try {
                return await fetch(request);
            } catch {
                return await cache.match(request) || await cache.match('./index.html');
            }
        }

        const cachedResponse = await cache.match(request, { ignoreSearch: true });

        if (request.headers.has('range')) {
            if (cachedResponse) {
                return respondWithCachedRange(request, cachedResponse);
            }
            return fetch(request);
        }

        if (cachedResponse) {
            return cachedResponse;
        }

        const response = await fetch(request);
        if (response.ok) {
            await cache.put(request, response.clone());
        }
        return response;
    })());
});
