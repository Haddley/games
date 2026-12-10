// GitHub Pages serves static files without cross-origin isolation headers.
// This worker controls only the SuperTuxKart page under its own directory.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
    if (event.request.mode !== 'navigate') return;
    const scope = new URL(self.registration.scope);
    const url = new URL(event.request.url);
    if (url.origin !== scope.origin || ![scope.pathname, scope.pathname + 'index.html'].includes(url.pathname)) return;

    event.respondWith((async () => {
        const response = await fetch(event.request);
        if (!response.ok || response.redirected) return response;
        const headers = new Headers(response.headers);
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    })());
});
