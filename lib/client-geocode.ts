import {
  geocodeCacheKey,
  geocodePlaceName,
  readBrowserGeocodeCache,
  readCachedGeocode,
} from "./photon-geocode.ts"
import { privacySafeGeocodeQuery, type LatLng } from "./trip-location-map.ts"

export async function geocodeStopName(query: string, signal?: AbortSignal): Promise<LatLng | null> {
  const safe = privacySafeGeocodeQuery(query)
  if (!safe) return null
  const cache = readBrowserGeocodeCache()
  const key = geocodeCacheKey(safe)
  const cached = key ? readCachedGeocode(cache, key) : undefined
  if (cached !== undefined) return cached
  if (signal?.aborted) return null
  try {
    const timeout = AbortSignal.timeout(3000)
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
    const response = await fetch(`/api/geocode?q=${encodeURIComponent(safe)}`, {
      headers: { Accept: "application/json" },
      signal: combined,
    })
    if (response.ok) {
      const payload = (await response.json()) as { point?: LatLng | null }
      const point = payload.point
      if (point && typeof point.lat === "number" && typeof point.lng === "number") {
        cache.set(key, { kind: "hit", lat: point.lat, lng: point.lng, at: Date.now() })
        return point
      }
      if (payload.point === null) {
        cache.set(key, { kind: "miss", at: Date.now() })
        return null
      }
    }
  } catch {
    if (signal?.aborted) return null
  }
  return geocodePlaceName(safe, { cache, signal })
}
