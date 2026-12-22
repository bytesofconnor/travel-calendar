"use client"

import { offlineBannerText } from "@/lib/offline-trip-cache"

export function OfflineBanner({ savedAt }: { savedAt: number }) {
  return (
    <div role="status" aria-live="polite" className="offline-banner">
      <p className="offline-banner__title">{offlineBannerText(savedAt)}</p>
      <p className="offline-banner__detail">Plans stay readable. Add and edit wait until you are back online.</p>
    </div>
  )
}
