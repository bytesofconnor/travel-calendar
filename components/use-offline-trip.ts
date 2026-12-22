"use client"

import { useEffect, useState } from "react"

import {
  readLastTripSnapshot,
  type OfflineTripSnapshot,
} from "@/lib/offline-trip-cache"

export function useCachedTripSnapshot() {
  const [snapshot, setSnapshot] = useState<OfflineTripSnapshot | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void readLastTripSnapshot().then((value) => {
      if (cancelled) return
      setSnapshot(value)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { snapshot, ready, setSnapshot }
}
