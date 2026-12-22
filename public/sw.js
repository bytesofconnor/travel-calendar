const CACHE = "jaunt-shell-v2"
const PRECACHE = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
  "/favicon.svg",
]

function isAuthRequest(url) {
  const path = url.pathname
  if (path.startsWith("/api/auth")) return true
  if (path.includes("/api/auth/")) return true
  if (url.searchParams.has("code") || url.searchParams.has("state")) return true
  if (path.includes("/callback")) return true
  return false
}

function shouldHandle(url) {
  if (url.origin !== self.location.origin) return false
  if (isAuthRequest(url)) return false
  if (url.pathname.startsWith("/api/")) return false
  if (url.pathname.startsWith("/_vercel/")) return false
  if (url.pathname === "/sw.js") return false
  return true
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  if (self.navigator.onLine) return
  const url = new URL(request.url)
  if (!shouldHandle(url)) return

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      if (request.mode === "navigate") return caches.match("/")
      return Response.error()
    }),
  )
})
