"use client"

import { useEffect, useState } from "react"

import { browserIsOffline } from "@/lib/offline-status"

export function useBrowserOffline() {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const sync = () => setOffline(browserIsOffline())
    sync()
    window.addEventListener("online", sync)
    window.addEventListener("offline", sync)
    return () => {
      window.removeEventListener("online", sync)
      window.removeEventListener("offline", sync)
    }
  }, [])
  return offline
}
