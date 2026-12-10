(() => {
    const button = document.getElementById('load');
    const fullscreen = document.getElementById('fullscreen');
    const player = document.getElementById('player');
    const status = document.getElementById('status');
    const pending = new URL(location.href).searchParams.get('play') === '1';

    function report(message) {
        status.hidden = !message;
        status.textContent = message;
    }

    async function load() {
        button.disabled = true;
        if (!('credentialless' in HTMLIFrameElement.prototype) || !('serviceWorker' in navigator)) {
            report('In-page play requires a browser with credentialless iframe and service worker support. Open the build in its own tab using the link below.');
            button.hidden = true;
            return;
        }
        if (crossOriginIsolated) {
            const iframe = document.createElement('iframe');
            iframe.title = 'Play SuperTuxKart';
            iframe.credentialless = true;
            iframe.allow = 'cross-origin-isolated; fullscreen; gamepad';
            iframe.allowFullscreen = true;
            iframe.src = 'https://supertuxkart.pages.dev/';
            player.replaceChildren(iframe);
            button.hidden = true;
            fullscreen.hidden = !document.fullscreenEnabled;
            report('Choose a texture quality and select Start Game in the player.');
            if (pending) {
                const url = new URL(location.href);
                url.searchParams.delete('play');
                history.replaceState(null, '', url);
            }
            return;
        }
        if (pending) {
            report('The page could not enable cross-origin isolation. Open the build in its own tab using the link below.');
            button.hidden = true;
            return;
        }

        report('Preparing the browser game…');
        let timeout;
        let onControl;
        try {
            const controlled = new Promise((resolve, reject) => {
                onControl = () => { if (navigator.serviceWorker.controller) resolve(); };
                navigator.serviceWorker.addEventListener('controllerchange', onControl);
                timeout = setTimeout(() => reject(new Error('Service worker activation timed out')), 8000);
                onControl();
            });
            await Promise.all([navigator.serviceWorker.register('isolate.js'), controlled]);
            const url = new URL(location.href);
            url.searchParams.set('play', '1');
            location.replace(url);
        } catch (_) {
            report('The browser could not prepare in-page play. Open the build in its own tab using the link below.');
            button.disabled = false;
        } finally {
            clearTimeout(timeout);
            navigator.serviceWorker.removeEventListener('controllerchange', onControl);
        }
    }

    button.addEventListener('click', load);
    fullscreen.addEventListener('click', () => {
        player.firstElementChild?.requestFullscreen().catch(() => report('The browser could not open full screen.'));
    });
    if (pending) load();
})();
