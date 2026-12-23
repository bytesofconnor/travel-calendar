import { normalizePlaceName, privacySafeGeocodeQuery, type LatLng } from "./trip-location-map.ts"

export const PHOTON_GEOCODE_URL = "https://photon.komoot.io/api/"
export const GEOCODE_CACHE_KEY = "jaunt-geocode-v2"
export const GEOCODE_HIT_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const GEOCODE_MISS_TTL_MS = 24 * 60 * 60 * 1000
export const GEOCODE_MAX_CONCURRENT = 3

const UA = "TravelCalendar/1.0 (https://www.travelcalendar.space)"

type PhotonFeature = {
  geometry?: { coordinates?: number[] }
}

type PhotonPayload = {
  features?: PhotonFeature[]
}

export type GeocodeHitRecord = {
  kind: "hit"
  lat: number
  lng: number
  at: number
}

export type GeocodeMissRecord = {
  kind: "miss"
  at: number
}

export type GeocodeRecord = GeocodeHitRecord | GeocodeMissRecord

export type GeocodeCache = {
  get(key: string): GeocodeRecord | null
  set(key: string, value: GeocodeRecord): void
}

type CacheBlob = {
  v: 2
  entries: Record<string, GeocodeRecord>
}

const memory = new Map<string, GeocodeRecord>()
const inflight = new Map<string, Promise<LatLng | null>>()
let activeFetches = 0
const slotWaiters: Array<() => void> = []

export function memoryGeocodeCache(store = new Map<string, GeocodeRecord>()): GeocodeCache {
  return {
    get(key) {
      return store.get(key) ?? null
    },
    set(key, value) {
      store.set(key, value)
    },
  }
}

export function parsePhotonGeocode(payload: unknown): LatLng | null {
  if (!payload || typeof payload !== "object") return null
  const features = (payload as PhotonPayload).features
  if (!Array.isArray(features) || features.length === 0) return null
  const coords = features[0]?.geometry?.coordinates
  if (!coords || coords.length < 2) return null
  const lng = coords[0]
  const lat = coords[1]
  if (typeof lat !== "number" || typeof lng !== "number") return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

export function geocodeCacheKey(query: string): string {
  return normalizePlaceName(query)
}

function recordFresh(record: GeocodeRecord, now: number): boolean {
  const ttl = record.kind === "hit" ? GEOCODE_HIT_TTL_MS : GEOCODE_MISS_TTL_MS
  return now - record.at < ttl
}

export function readCachedGeocode(
  cache: GeocodeCache,
  key: string,
  now = Date.now(),
): LatLng | null | undefined {
  const record = cache.get(key)
  if (!record || !recordFresh(record, now)) return undefined
  if (record.kind === "miss") return null
  return { lat: record.lat, lng: record.lng }
}

async function takeSlot(): Promise<void> {
  if (activeFetches < GEOCODE_MAX_CONCURRENT) {
    activeFetches += 1
    return
  }
  await new Promise<void>((resolve) => {
    slotWaiters.push(() => {
      activeFetches += 1
      resolve()
    })
  })
}

function releaseSlot() {
  activeFetches = Math.max(0, activeFetches - 1)
  const next = slotWaiters.shift()
  if (next) next()
}

export function geocodeInflightCount(): number {
  return inflight.size
}

export function geocodeActiveCount(): number {
  return activeFetches
}

export async function geocodePlaceName(
  query: string,
  options: {
    fetchImpl?: typeof fetch
    cache?: GeocodeCache
    signal?: AbortSignal
    now?: () => number
  } = {},
): Promise<LatLng | null> {
  const safe = privacySafeGeocodeQuery(query)
  if (!safe) return null
  const key = geocodeCacheKey(safe)
  if (!key) return null
  const cache = options.cache ?? memoryGeocodeCache(memory)
  const now = options.now ?? Date.now
  const cached = readCachedGeocode(cache, key, now())
  if (cached !== undefined) return cached
  const pending = inflight.get(key)
  if (pending) return pending

  const run = (async () => {
    await takeSlot()
    try {
      if (options.signal?.aborted) return null
      const again = readCachedGeocode(cache, key, now())
      if (again !== undefined) return again
      const fetchImpl = options.fetchImpl ?? fetch
      const url = `${PHOTON_GEOCODE_URL}?q=${encodeURIComponent(safe)}&limit=1&lang=en`
      const timeout = AbortSignal.timeout(2500)
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
      const response = await fetchImpl(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
        signal,
      })
      if (!response.ok) return null
      const parsed = parsePhotonGeocode(await response.json())
      const stamped = now()
      if (!parsed) {
        cache.set(key, { kind: "miss", at: stamped })
        return null
      }
      cache.set(key, { kind: "hit", lat: parsed.lat, lng: parsed.lng, at: stamped })
      return parsed
    } catch {
      return null
    } finally {
      releaseSlot()
    }
  })()

  inflight.set(key, run)
  try {
    return await run
  } finally {
    inflight.delete(key)
  }
}

function parseCacheBlob(raw: string): CacheBlob | null {
  try {
    const parsed = JSON.parse(raw) as CacheBlob
    if (!parsed || parsed.v !== 2 || !parsed.entries || typeof parsed.entries !== "object") return null
    return parsed
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is GeocodeRecord {
  if (!value || typeof value !== "object") return false
  const record = value as GeocodeRecord
  if (record.kind === "miss") return typeof record.at === "number"
  if (record.kind !== "hit") return false
  return typeof record.lat === "number" && typeof record.lng === "number" && typeof record.at === "number"
}

export function readBrowserGeocodeCache(): GeocodeCache {
  return {
    get(key) {
      const hit = memory.get(key)
      if (hit) return hit
      if (typeof localStorage === "undefined") return null
      try {
        const raw = localStorage.getItem(GEOCODE_CACHE_KEY)
        if (!raw) return null
        const blob = parseCacheBlob(raw)
        const value = blob?.entries[key]
        if (!isRecord(value)) return null
        memory.set(key, value)
        return value
      } catch {
        return null
      }
    },
    set(key, value) {
      memory.set(key, value)
      if (typeof localStorage === "undefined") return
      try {
        const raw = localStorage.getItem(GEOCODE_CACHE_KEY)
        const blob = raw ? parseCacheBlob(raw) : { v: 2 as const, entries: {} }
        const entries = blob?.entries ?? {}
        entries[key] = value
        localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify({ v: 2, entries }))
      } catch {
        return
      }
    },
  }
}

export async function geocodeMissingQueries(
  queries: readonly string[],
  geocode: (query: string) => Promise<LatLng | null>,
): Promise<Map<string, LatLng>> {
  const found = new Map<string, LatLng>()
  const unique: string[] = []
  const seen = new Set<string>()
  for (const query of queries) {
    const safe = privacySafeGeocodeQuery(query)
    if (!safe) continue
    const key = geocodeCacheKey(safe)
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(safe)
  }
  const results = await Promise.all(unique.map(async (query) => ({ query, point: await geocode(query) })))
  for (const result of results) {
    if (!result.point) continue
    found.set(geocodeCacheKey(result.query), result.point)
  }
  return found
}
