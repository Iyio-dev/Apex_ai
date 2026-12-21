const CACHE_PREFIX = "apex-public-shell-";
// Bump this name when changing cache rules so activation can remove the previous shell cache.
const CACHE_NAME = "apex-public-shell-v1";
const SHELL_PATHS = [
  "/manifest.webmanifest",
  "/apex-favicon.svg",
  "/icons/apex-192.png",
  "/icons/apex-512.png",
  "/icons/apex-maskable-512.png",
];

const sameOriginUrl = (path) => new URL(path, self.location.origin).href;

async function cachePublicResponse(cache, request, response) {
  if (response?.ok && response.type === "basic") {
    await cache.put(request, response.clone());
  }
  return response;
}

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  const shellUrl = sameOriginUrl("/");
  const shellResponse = await fetch(shellUrl, { cache: "reload" });
  if (!shellResponse.ok) throw new Error("APEX app shell could not be fetched");
  const html = await shellResponse.clone().text();
  await cachePublicResponse(cache, shellUrl, shellResponse);

  const buildAssets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
    .map((match) => new URL(match[1], self.location.origin))
    .filter((url) => url.origin === self.location.origin && url.pathname.startsWith("/assets/"));
  const publicShellFiles = [...SHELL_PATHS.map((path) => sameOriginUrl(path)), ...buildAssets.map((url) => url.href)];

  await Promise.all(publicShellFiles.map(async (url) => {
    try {
      const response = await fetch(url, { cache: "reload" });
      if (response.ok && response.type === "basic") await cache.put(url, response);
    } catch {
      // A single optional icon or asset should not block regular app startup.
    }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "APEX_APPLY_UPDATE") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API calls, health checks, and readiness checks always go to the network.
  if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname === "/ready") return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && url.pathname === "/") {
          const cache = await caches.open(CACHE_NAME);
          await cachePublicResponse(cache, sameOriginUrl("/"), response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell = await cache.match(sameOriginUrl("/"));
        return cachedShell || Response.error();
      }
    })());
    return;
  }

  const isHashedBuildAsset = url.pathname.startsWith("/assets/");
  const isStablePublicShellFile = SHELL_PATHS.includes(url.pathname);
  if (!isHashedBuildAsset && !isStablePublicShellFile) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (isHashedBuildAsset && cached) return cached;

    try {
      const response = await fetch(request);
      return await cachePublicResponse(cache, request, response);
    } catch {
      return cached || Response.error();
    }
  })());
});
