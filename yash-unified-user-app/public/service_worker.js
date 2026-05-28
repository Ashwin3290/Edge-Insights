const CACHE_NAME = "nia-pwa-cache-v1";
const brand = new URLSearchParams(self.location.search).get('brand') || 'nia';
const brandFolder = brand === 'neupac' ? 'Neupac' : 'Nia';
const urlsToCache = ["/", "/index.html", `/BrandAssests/${brandFolder}/nia_bot_logo.png`];

// Install service worker
self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(urlsToCache);
        })
    );
});

// Fetch cached assets
self.addEventListener("fetch", event => {
    event.respondWith(
        caches.match(event.request).then(response => {
            return response || fetch(event.request);
        })
    );
});

// Activate SW and clean old caches
self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(cacheNames =>
            Promise.all(
                cacheNames
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            )
        )
    );
});