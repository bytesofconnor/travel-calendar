"use client"

import { useEffect } from "react"

const CACHE = "jaunt-shell-v2"

function skipWarm(url: URL) {
  if (url.pathname.startsWith("/api/")) return true
  if (url.pathname.startsWith("/_vercel/")) return true
  if (url.pathname === "/sw.js") return true
  if (url.searchParams.has("code") || url.searchParams.has("state")) return true
  if (url.searchParams.has("_rsc")) return true
  if (url.pathname.includes("/callback")) return true
  return false
}

async function warmOfflineShell() {
  if (!("caches" in window)) return
  const cache = await caches.open(CACHE)
  const urls = new Set<string>([window.location.href])
  for (const entry of performance.getEntriesByType("resource")) {
    urls.add(entry.name)
  }
  for (const node of document.querySelectorAll("script[src], link[href]")) {
    if (node instanceof HTMLScriptElement && node.src) urls.add(node.src)
    if (node instanceof HTMLLinkElement && node.href) urls.add(node.href)
  }
  await Promise.all(
    [...urls].map(async (raw) => {
      let url: URL
      try {
        url = new URL(raw, window.location.href)
      } catch {
        return
      }
      if (url.origin !== window.location.origin) return
      if (skipWarm(url)) return
      try {
        const response = await fetch(url.toString(), { credentials: "same-origin" })
        if (response.ok) await cache.put(url.toString(), response.clone())
      } catch {
        return
      }
    }),
  )
}

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    let cancelled = false
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then(async () => {
        if (cancelled) return
        if (document.readyState !== "complete") {
          await new Promise<void>((resolve) => {
            window.addEventListener("load", () => resolve(), { once: true })
          })
        }
        if (!cancelled) await warmOfflineShell()
      })
    return () => {
      cancelled = true
    }
  }, [])
  return null
}
