/* eslint-disable no-restricted-globals */
// Shababul Khair Halal Investment — Service Worker
// Security invariant: Never cache API responses, auth tokens, or authenticated HTML pages.

const CACHE_VERSION = "v1";
const SHELL_CACHE = `sk-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `sk-static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/logo.png",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-192x192.png",
  "/icons/shortcut-96x96.png",
];

const IS_LOCAL_HOST =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      // Cache critical offline fallback first; precache remaining icons tolerantly
      await cache.add(new Request(OFFLINE_URL, { cache: "reload" }));
      await Promise.allSettled(
        PRECACHE_ASSETS.filter((url) => url !== OFFLINE_URL).map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if ("navigationPreload" in self.registration) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          // Ignore if navigationPreload is unavailable
        }
      }

      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith("sk-") &&
              key !== SHELL_CACHE &&
              key !== STATIC_CACHE
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CLEAR_CACHES") {
    event.waitUntil(caches.delete(STATIC_CACHE));
  }
});

function isStaticBrandAsset(pathname) {
  return (
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/fonts/") ||
    pathname === "/logo.png" ||
    pathname === "/noImage.png" ||
    pathname === "/favicon.ico"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Never intercept cross-origin requests (API server, Paystack, Cloudinary)
  if (url.origin !== self.location.origin) return;

  // Never intercept API routes, auth headers, or Next.js App Router RSC payloads
  if (
    url.pathname.startsWith("/api/") ||
    url.searchParams.has("_rsc") ||
    request.headers.has("Authorization") ||
    request.headers.get("RSC") === "1"
  ) {
    return;
  }

  // Navigation requests: Network-first, falling back strictly to /offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const preloadResponse = await event.preloadResponse;
          if (preloadResponse) return preloadResponse;
          return await fetch(request);
        } catch {
          const cachedOffline = await caches.match(OFFLINE_URL);
          return cachedOffline || Response.error();
        }
      })()
    );
    return;
  }

  // Next.js content-hashed static chunks: Cache-first in production, network pass-through in local dev
  if (url.pathname.startsWith("/_next/static/")) {
    if (IS_LOCAL_HOST) return;

    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(STATIC_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      })()
    );
    return;
  }

  // Brand icons, fonts, and static images: Stale-While-Revalidate
  if (isStaticBrandAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);

        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok && response.type === "basic") {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkFetch);
          return cached;
        }

        const shellCached = await caches.match(request);
        if (shellCached) return shellCached;

        const networkResponse = await networkFetch;
        return networkResponse || Response.error();
      })()
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "Shababul Khair",
    body: "You have a new update on your investment account.",
    url: "/user/notifications",
  };

  try {
    const parsed = event.data.json();
    payload = {
      title: typeof parsed.title === "string" ? parsed.title : payload.title,
      body: typeof parsed.body === "string" ? parsed.body : payload.body,
      url: typeof parsed.url === "string" ? parsed.url : payload.url,
    };
  } catch {
    const text = event.data.text();
    if (text) payload.body = text;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192x192.png",
      badge: "/icons/shortcut-96x96.png",
      data: { url: payload.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || "/user/notifications";
  let targetUrl = new URL("/user/notifications", self.location.origin).href;

  try {
    const resolved = new URL(rawUrl, self.location.origin);
    // Prevent open-redirect: allow same-origin targets only
    if (resolved.origin === self.location.origin) {
      targetUrl = resolved.href;
    }
  } catch {
    // Keep safe default
  }

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            await client.navigate(targetUrl);
          }
          return;
        }
      }

      await self.clients.openWindow(targetUrl);
    })()
  );
});
