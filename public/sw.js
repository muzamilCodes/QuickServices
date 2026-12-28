const CACHE_VERSION = 'quickservices-shell-v5';

const IS_LOCAL_HOST =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname === '[::1]';

const PRECACHE_URLS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon-192x192.png',
  '/icon-maskable-192x192.png',
  '/icon-512x512.png',
  '/icon-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/favicon.png',
  '/favicon-32x32.png',
  '/favicon.ico',
];

const PRIVATE_OR_API_PATH_RE =
  /^\/(api|user|auth|bookings|admin|notifications|loyalty|payments|tracking|location|live-location|gps|otp|socket\.io)(\/|$)/i;

const STATIC_ASSET_EXT_RE =
  /\.(?:png|jpg|jpeg|webp|avif|svg|ico|woff2?|css|js|webmanifest)$/i;

const EMERGENCY_OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>Offline | QuickServices</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: grid; place-items: center; min-height: 100vh; padding: 24px; text-align: center; }
    .card { max-width: 420px; background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 20px 40px rgba(15, 23, 42, 0.08); }
    button { margin-top: 16px; border: 0; border-radius: 14px; background: #0f62c9; color: #fff; font-weight: 700; padding: 12px 20px; cursor: pointer; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>You are offline</h1>
    <p>QuickServices needs an internet connection to load live services, bookings, OTP verification, and payments.</p>
    <button onclick="window.location.reload()">Retry Connection</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await Promise.allSettled(
        PRECACHE_URLS.map(async (assetUrl) => {
          const response = await fetch(assetUrl, { cache: 'reload' });
          if (response.ok && !response.redirected && response.type === 'basic') {
            await cache.put(assetUrl, response);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('quickservices-') && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function offlineResponse() {
  const cache = await caches.open(CACHE_VERSION);
  const cachedOffline = await cache.match('/offline.html');
  if (cachedOffline) {
    return cachedOffline;
  }
  return new Response(EMERGENCY_OFFLINE_HTML, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function isCacheablePublicAsset(url) {
  if (url.pathname === '/sw.js') return false;
  if (url.pathname.includes('hot-update')) return false;
  if (url.pathname.includes('webpack-hmr')) return false;
  if (PRIVATE_OR_API_PATH_RE.test(url.pathname)) return false;
  if (url.pathname.startsWith('/_next/static/')) {
    // Never cache Next.js dev chunks on localhost/127.0.0.1 — prevents HMR hydration mismatches
    return !IS_LOCAL_HOST;
  }
  if (url.pathname === '/offline.html' || url.pathname === '/manifest.webmanifest') return true;
  return STATIC_ASSET_EXT_RE.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept localhost/127.0.0.1 requests — avoids false "No Internet Connection"
  // screens when the local dev server is stopped, restarting, or recompiling.
  if (IS_LOCAL_HOST) return;

  // Never intercept or cache mutations (bookings, payments, OTPs, login, etc.)
  if (request.method !== 'GET') return;

  // Respect explicit no-store requests (live location, OTP, private fetches)
  if (request.cache === 'no-store') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Strictly handle same-origin requests only — never cache backend API responses
  if (url.origin !== self.location.origin) return;

  // Never intercept API, auth, OTP, booking, payment, or private data requests
  if (PRIVATE_OR_API_PATH_RE.test(url.pathname)) return;
  if (request.headers.has('Authorization')) return;

  // Never cache Next.js RSC/server-action payloads
  if (
    url.searchParams.has('_rsc') ||
    request.headers.has('RSC') ||
    request.headers.has('Next-Action') ||
    request.headers.has('Next-Router-State-Tree')
  ) {
    return;
  }

  // Document navigations: always Network-First with 1 quick retry, never cache HTML pages,
  // and serve the branded offline page only if the network is genuinely unavailable.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          try {
            await new Promise((resolve) => setTimeout(resolve, 250));
            return await fetch(request);
          } catch {
            return offlineResponse();
          }
        }
      })()
    );
    return;
  }

  // Public static app-shell assets only
  if (!isCacheablePublicAsset(url)) return;

  if (url.pathname.startsWith('/_next/static/')) {
    // Immutable hashed build chunks: Cache-First
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.type === 'basic') {
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      })()
    );
    return;
  }

  // Other public static assets (icons, manifest, offline page, public images):
  // Stale-While-Revalidate
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);

      const networkPromise = fetch(request)
        .then(async (networkResponse) => {
          if (networkResponse.ok && networkResponse.type === 'basic') {
            await cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const fresh = await networkPromise;
      if (fresh) return fresh;
      return Response.error();
    })()
  );
});
