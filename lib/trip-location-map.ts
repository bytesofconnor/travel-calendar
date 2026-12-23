import type { GeoPlace, PlanType, TravelMode } from "./plan-types.ts"

export type CoordSource = "stored" | "gazetteer" | "seed"

export type LatLng = {
  lat: number
  lng: number
}

export type ResolvedCoord = LatLng & {
  source: CoordSource
  label: string
}

export type MapPlace = Pick<GeoPlace, "name" | "lat" | "lng" | "label" | "code" | "city">

export type MapItem = {
  id: string
  title: string
  location: string
  locationTo?: string
  startDate: string
  endDate: string
  startTime?: string
  planType?: PlanType
  travelMode?: TravelMode
  place?: MapPlace
  placeTo?: MapPlace
}

export type DayStop = {
  id: string
  itemId: string
  n: number
  label: string
  title: string
  lat: number
  lng: number
  source: CoordSource
}

export type MapPin = {
  id: string
  n: number
  x: number
  y: number
  label: string
  title: string
}

export type MapScene = {
  width: number
  height: number
  pins: MapPin[]
  route: string
  distanceKm: number | null
  distanceLabel: string | null
  contours: string[]
  grid: string[]
  realCoords: boolean
}

export type MapViewport = {
  width?: number
  height?: number
  padding?: number
}

type GazetteerHit = LatLng & { label: string }

const VIEW_WIDTH = 320
const VIEW_HEIGHT = 128
const VIEW_PAD = 18
const FAR_KM = 80
const SAME_STOP_KM = 0.05

const GAZETTEER: Record<string, GazetteerHit> = {
  lisbon: { lat: 38.7223, lng: -9.1393, label: "Lisbon" },
  porto: { lat: 41.1579, lng: -8.6291, label: "Porto" },
  "new york": { lat: 40.7128, lng: -74.006, label: "New York" },
  philadelphia: { lat: 39.9526, lng: -75.1652, label: "Philadelphia" },
  "san francisco": { lat: 37.7749, lng: -122.4194, label: "San Francisco" },
  "los angeles": { lat: 34.0522, lng: -118.2437, label: "Los Angeles" },
  chicago: { lat: 41.8781, lng: -87.6298, label: "Chicago" },
  seattle: { lat: 47.6062, lng: -122.3321, label: "Seattle" },
  washington: { lat: 38.9072, lng: -77.0369, label: "Washington" },
  "washington dc": { lat: 38.9072, lng: -77.0369, label: "Washington DC" },
  dc: { lat: 38.9072, lng: -77.0369, label: "DC" },
  minneapolis: { lat: 44.9778, lng: -93.265, label: "Minneapolis" },
  paris: { lat: 48.8566, lng: 2.3522, label: "Paris" },
  london: { lat: 51.5074, lng: -0.1278, label: "London" },
  tokyo: { lat: 35.6762, lng: 139.6503, label: "Tokyo" },
  bangkok: { lat: 13.7563, lng: 100.5018, label: "Bangkok" },
  singapore: { lat: 1.3521, lng: 103.8198, label: "Singapore" },
  sydney: { lat: -33.8688, lng: 151.2093, label: "Sydney" },
  madrid: { lat: 40.4168, lng: -3.7038, label: "Madrid" },
  barcelona: { lat: 41.3874, lng: 2.1686, label: "Barcelona" },
  rome: { lat: 41.9028, lng: 12.4964, label: "Rome" },
  berlin: { lat: 52.52, lng: 13.405, label: "Berlin" },
  amsterdam: { lat: 52.3676, lng: 4.9041, label: "Amsterdam" },
  dublin: { lat: 53.3498, lng: -6.2603, label: "Dublin" },
  boston: { lat: 42.3601, lng: -71.0589, label: "Boston" },
  miami: { lat: 25.7617, lng: -80.1918, label: "Miami" },
  austin: { lat: 30.2672, lng: -97.7431, label: "Austin" },
  denver: { lat: 39.7392, lng: -104.9903, label: "Denver" },
  "las vegas": { lat: 36.1699, lng: -115.1398, label: "Las Vegas" },
  honolulu: { lat: 21.3069, lng: -157.8583, label: "Honolulu" },
  "mexico city": { lat: 19.4326, lng: -99.1332, label: "Mexico City" },
  dubai: { lat: 25.2048, lng: 55.2708, label: "Dubai" },
  "hong kong": { lat: 22.3193, lng: 114.1694, label: "Hong Kong" },
  seoul: { lat: 37.5665, lng: 126.978, label: "Seoul" },
  toronto: { lat: 43.6532, lng: -79.3832, label: "Toronto" },
  montreal: { lat: 45.5019, lng: -73.5674, label: "Montreal" },
  vancouver: { lat: 49.2827, lng: -123.1207, label: "Vancouver" },
  sfo: { lat: 37.6213, lng: -122.379, label: "SFO" },
  lis: { lat: 38.7742, lng: -9.1342, label: "LIS" },
  jfk: { lat: 40.6413, lng: -73.7781, label: "JFK" },
  lga: { lat: 40.7769, lng: -73.874, label: "LGA" },
  ewr: { lat: 40.6895, lng: -74.1745, label: "EWR" },
  lax: { lat: 33.9416, lng: -118.4085, label: "LAX" },
  ord: { lat: 41.9742, lng: -87.9073, label: "ORD" },
  sea: { lat: 47.4502, lng: -122.3088, label: "SEA" },
  phl: { lat: 39.8744, lng: -75.2424, label: "PHL" },
  msp: { lat: 44.8848, lng: -93.2223, label: "MSP" },
  dca: { lat: 38.8512, lng: -77.0402, label: "DCA" },
  iad: { lat: 38.9531, lng: -77.4565, label: "IAD" },
  lhr: { lat: 51.47, lng: -0.4543, label: "LHR" },
  cdg: { lat: 49.0097, lng: 2.5479, label: "CDG" },
  nrt: { lat: 35.772, lng: 140.3929, label: "NRT" },
  hnd: { lat: 35.5494, lng: 139.7798, label: "HND" },
  alfama: { lat: 38.7129, lng: -9.13, label: "Alfama" },
  "alfama lisbon": { lat: 38.712, lng: -9.13, label: "Alfama, Lisbon" },
  baixa: { lat: 38.7101, lng: -9.1366, label: "Baixa" },
  chiado: { lat: 38.7107, lng: -9.142, label: "Chiado" },
  "bairro alto": { lat: 38.713, lng: -9.146, label: "Bairro Alto" },
  belem: { lat: 38.697, lng: -9.206, label: "Belém" },
  "cais do sodre": { lat: 38.706, lng: -9.145, label: "Cais do Sodré" },
  "time out market": { lat: 38.707, lng: -9.146, label: "Time Out Market" },
  mouraria: { lat: 38.716, lng: -9.135, label: "Mouraria" },
  graca: { lat: 38.7165, lng: -9.131, label: "Graça" },
  "principe real": { lat: 38.716, lng: -9.148, label: "Príncipe Real" },
  "lx factory": { lat: 38.703, lng: -9.178, label: "LX Factory" },
  alcantara: { lat: 38.706, lng: -9.178, label: "Alcântara" },
  azulejo: { lat: 38.7247, lng: -9.1136, label: "Azulejo" },
  "museu nacional do azulejo": { lat: 38.7247, lng: -9.1136, label: "Museu Nacional do Azulejo" },
  "belem tower": { lat: 38.6916, lng: -9.216, label: "Belém Tower" },
  jeronimos: { lat: 38.6979, lng: -9.206, label: "Jerónimos" },
  rossio: { lat: 38.7139, lng: -9.1394, label: "Rossio" },
  oriente: { lat: 38.768, lng: -9.099, label: "Oriente" },
  "lower east side": { lat: 40.715, lng: -73.9843, label: "Lower East Side" },
  "grove street": { lat: 40.7336, lng: -74.0027, label: "Grove Street" },
  "greenwich village": { lat: 40.7336, lng: -74.0027, label: "Greenwich Village" },
  "west village": { lat: 40.7358, lng: -74.0036, label: "West Village" },
  soho: { lat: 40.7233, lng: -74.003, label: "SoHo" },
  tribeca: { lat: 40.7163, lng: -74.0086, label: "Tribeca" },
  chelsea: { lat: 40.7465, lng: -74.0014, label: "Chelsea" },
  midtown: { lat: 40.7549, lng: -73.984, label: "Midtown" },
  "central park": { lat: 40.7829, lng: -73.9654, label: "Central Park" },
  brooklyn: { lat: 40.6782, lng: -73.9442, label: "Brooklyn" },
  williamsburg: { lat: 40.7081, lng: -73.9571, label: "Williamsburg" },
  "jane street": { lat: 40.738, lng: -74.007, label: "Jane Street" },
  "the ludlow": { lat: 40.7216, lng: -73.9877, label: "The Ludlow" },
}

const GAZETTEER_KEYS = Object.keys(GAZETTEER).sort((left, right) => right.length - left.length)

export function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function hashName(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function finiteCoord(lat: unknown, lng: unknown): LatLng | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}

export function lookupGazetteer(name: string): GazetteerHit | null {
  const query = normalizePlaceName(name)
  if (!query) return null
  const exact = GAZETTEER[query]
  if (exact) return exact
  const code = name.trim().toUpperCase()
  if (/^[A-Z]{3}$/.test(code)) {
    const airport = GAZETTEER[code.toLowerCase()]
    if (airport) return airport
  }
  for (const key of GAZETTEER_KEYS) {
    if (key.length < 3) continue
    if (query === key) return GAZETTEER[key] ?? null
    const bounded = new RegExp(`(?:^| )${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: |$)`)
    if (bounded.test(query) || (query.length >= 4 && key.includes(query))) {
      return GAZETTEER[key] ?? null
    }
  }
  return null
}

function seedNear(name: string, near: LatLng | null): LatLng {
  const hash = hashName(normalizePlaceName(name) || name)
  const latJitter = ((hash % 1000) / 1000 - 0.5) * 0.04
  const lngJitter = (((hash >>> 10) % 1000) / 1000 - 0.5) * 0.04
  if (near) return { lat: near.lat + latJitter, lng: near.lng + lngJitter }
  return { lat: latJitter * 8, lng: lngJitter * 8 }
}

export function resolveCoordinates(input: {
  location?: string
  place?: MapPlace | null
  near?: LatLng | null
}): ResolvedCoord | null {
  const label = input.location?.trim() || input.place?.label?.trim() || input.place?.name?.trim() || ""
  const stored = finiteCoord(input.place?.lat, input.place?.lng)
  if (stored) {
    return { ...stored, source: "stored", label: label || input.place?.name || "Stop" }
  }
  if (input.place?.code) {
    const byCode = lookupGazetteer(input.place.code)
    if (byCode) return { lat: byCode.lat, lng: byCode.lng, source: "gazetteer", label: label || byCode.label }
  }
  if (label) {
    const hit = lookupGazetteer(label)
    if (hit) return { lat: hit.lat, lng: hit.lng, source: "gazetteer", label }
  }
  if (input.place?.name) {
    const hit = lookupGazetteer(input.place.name)
    if (hit) return { lat: hit.lat, lng: hit.lng, source: "gazetteer", label: label || hit.label }
  }
  if (!label) return null
  const seeded = seedNear(label, input.near ?? null)
  return { ...seeded, source: "seed", label }
}

export function haversineKm(from: LatLng, to: LatLng): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(to.lat - from.lat)
  const dLng = toRad(to.lng - from.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))} m`
  if (km < 10) return `${km.toFixed(1)} km`
  return `${Math.round(km)} km`
}

export function mapsHref(stop: LatLng & { label?: string }): string {
  const query = `${stop.lat.toFixed(5)},${stop.lng.toFixed(5)}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

function isTravel(item: MapItem): boolean {
  if (item.locationTo?.trim()) return true
  if (item.planType === "flight") return true
  if (item.travelMode) return true
  return false
}

function covering(item: MapItem, date: string): boolean {
  const end = item.endDate >= item.startDate ? item.endDate : item.startDate
  return item.startDate <= date && end >= date
}

type DraftStop = {
  id: string
  itemId: string
  label: string
  title: string
  location: string
  place?: MapPlace
}

function draftsForItem(item: MapItem, date: string): DraftStop[] {
  if (!covering(item, date)) return []
  if (isTravel(item) && item.locationTo?.trim()) {
    const origin = resolveCoordinates({ location: item.location, place: item.place })
    const dest = resolveCoordinates({ location: item.locationTo, place: item.placeTo })
    const far = origin && dest ? haversineKm(origin, dest) > FAR_KM : Boolean(item.locationTo)
    if (far) {
      const arrive = item.endDate === date || item.startDate === item.endDate
      if (arrive && item.locationTo.trim()) {
        return [
          {
            id: `${item.id}-to`,
            itemId: item.id,
            label: item.locationTo.trim(),
            title: item.title,
            location: item.locationTo,
            place: item.placeTo,
          },
        ]
      }
      if (item.startDate === date && item.location.trim()) {
        return [
          {
            id: `${item.id}-from`,
            itemId: item.id,
            label: item.location.trim(),
            title: item.title,
            location: item.location,
            place: item.place,
          },
        ]
      }
      return []
    }
    const local: DraftStop[] = []
    if (item.location.trim()) {
      local.push({
        id: `${item.id}-from`,
        itemId: item.id,
        label: item.location.trim(),
        title: item.title,
        location: item.location,
        place: item.place,
      })
    }
    if (item.locationTo.trim()) {
      local.push({
        id: `${item.id}-to`,
        itemId: item.id,
        label: item.locationTo.trim(),
        title: item.title,
        location: item.locationTo,
        place: item.placeTo,
      })
    }
    return local
  }
  const location = item.location.trim()
  if (!location && !finiteCoord(item.place?.lat, item.place?.lng)) return []
  return [
    {
      id: item.id,
      itemId: item.id,
      label: location || item.place?.name || item.title,
      title: item.title,
      location: location || item.place?.name || item.title,
      place: item.place,
    },
  ]
}

export function dayStops(items: readonly MapItem[], date: string): DayStop[] {
  const drafts = items.flatMap((item) => draftsForItem(item, date))
  const known: LatLng[] = []
  for (const draft of drafts) {
    const resolved = resolveCoordinates({ location: draft.location, place: draft.place })
    if (resolved && resolved.source !== "seed") known.push(resolved)
  }
  const near =
    known.length > 0
      ? {
          lat: known.reduce((sum, point) => sum + point.lat, 0) / known.length,
          lng: known.reduce((sum, point) => sum + point.lng, 0) / known.length,
        }
      : null
  const stops = drafts.flatMap((draft, index) => {
    const resolved = resolveCoordinates({ location: draft.location, place: draft.place, near })
    if (!resolved) return []
    return [
      {
        id: draft.id,
        itemId: draft.itemId,
        n: index + 1,
        label: resolved.label,
        title: draft.title,
        lat: resolved.lat,
        lng: resolved.lng,
        source: resolved.source,
      },
    ]
  })
  return dedupeStops(stops)
}

function sameStop(left: DayStop, right: DayStop): boolean {
  if (normalizePlaceName(left.label) === normalizePlaceName(right.label)) return true
  return haversineKm(left, right) < SAME_STOP_KM
}

function dedupeStops(stops: readonly DayStop[]): DayStop[] {
  const kept: DayStop[] = []
  for (const stop of stops) {
    if (kept.some((prev) => sameStop(prev, stop))) continue
    kept.push(stop)
  }
  return kept.map((stop, index) => ({ ...stop, n: index + 1 }))
}

export function stopFromItem(item: MapItem): DayStop | null {
  const location = item.location.trim()
  const resolved = resolveCoordinates({
    location: location || item.place?.name,
    place: item.place,
  })
  if (!resolved) return null
  return {
    id: item.id,
    itemId: item.id,
    n: 1,
    label: resolved.label,
    title: item.title,
    lat: resolved.lat,
    lng: resolved.lng,
    source: resolved.source,
  }
}

function contourPaths(seed: string, width: number, height: number): string[] {
  const hash = hashName(seed)
  const paths: string[] = []
  for (let ring = 0; ring < 5; ring += 1) {
    const cx = 28 + ((hash >>> (ring * 3)) % Math.max(1, width - 56))
    const cy = 22 + ((hash >>> (ring * 5 + 2)) % Math.max(1, height - 44))
    const rx = 18 + ((hash >>> (ring + 4)) % 36)
    const ry = 10 + ((hash >>> (ring + 7)) % 22)
    const wobble = 3 + (ring % 3)
    const points: string[] = []
    for (let step = 0; step <= 16; step += 1) {
      const angle = (step / 16) * Math.PI * 2
      const wave = Math.sin(angle * (2 + ring) + ring) * wobble
      const x = cx + Math.cos(angle) * (rx + wave)
      const y = cy + Math.sin(angle) * (ry + wave * 0.6)
      points.push(`${step === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    }
    paths.push(`${points.join(" ")} Z`)
  }
  return paths
}

function gridLines(seed: string, width: number, height: number): string[] {
  const hash = hashName(`${seed}:grid`)
  const tilt = ((hash % 9) - 4) * 0.4
  const lines: string[] = []
  for (let x = 16; x < width; x += 28) {
    lines.push(`M${x} 0 L${(x + tilt * height).toFixed(1)} ${height}`)
  }
  for (let y = 14; y < height; y += 22) {
    lines.push(`M0 ${y} L${width} ${(y + tilt * 8).toFixed(1)}`)
  }
  return lines
}

function spreadPins(pins: MapPin[]): MapPin[] {
  const seen = new Map<string, number>()
  return pins.map((pin) => {
    const key = `${Math.round(pin.x)}:${Math.round(pin.y)}`
    const count = seen.get(key) ?? 0
    seen.set(key, count + 1)
    if (count === 0) return pin
    const angle = count * 1.2
    return {
      ...pin,
      x: pin.x + Math.cos(angle) * 10,
      y: pin.y + Math.sin(angle) * 10,
    }
  })
}

export function projectStops(stops: readonly DayStop[], viewport: MapViewport = {}): MapScene | null {
  if (stops.length === 0) return null
  const width = viewport.width ?? VIEW_WIDTH
  const height = viewport.height ?? VIEW_HEIGHT
  const padding = viewport.padding ?? VIEW_PAD
  const meanLat = stops.reduce((sum, stop) => sum + stop.lat, 0) / stops.length
  const lngScale = Math.max(0.2, Math.cos((meanLat * Math.PI) / 180))
  const xs = stops.map((stop) => stop.lng * lngScale)
  const ys = stops.map((stop) => stop.lat)
  let minX = Math.min(...xs)
  let maxX = Math.max(...xs)
  let minY = Math.min(...ys)
  let maxY = Math.max(...ys)
  if (maxX - minX < 0.002) {
    minX -= 0.01
    maxX += 0.01
  }
  if (maxY - minY < 0.002) {
    minY -= 0.01
    maxY += 0.01
  }
  const innerW = Math.max(1, width - padding * 2)
  const innerH = Math.max(1, height - padding * 2)
  const scale = Math.min(innerW / (maxX - minX), innerH / (maxY - minY))
  const usedW = (maxX - minX) * scale
  const usedH = (maxY - minY) * scale
  const offsetX = padding + (innerW - usedW) / 2
  const offsetY = padding + (innerH - usedH) / 2
  const pins = spreadPins(
    stops.map((stop) => ({
      id: stop.id,
      n: stop.n,
      x: offsetX + (stop.lng * lngScale - minX) * scale,
      y: offsetY + (maxY - stop.lat) * scale,
      label: stop.label,
      title: stop.title,
    })),
  )
  const route = pins.map((pin, index) => `${index === 0 ? "M" : "L"}${pin.x.toFixed(1)} ${pin.y.toFixed(1)}`).join(" ")
  const realCoords = stops.every((stop) => stop.source !== "seed")
  let distanceKm: number | null = null
  if (realCoords && stops.length >= 2) {
    distanceKm = 0
    for (let index = 1; index < stops.length; index += 1) {
      distanceKm += haversineKm(stops[index - 1]!, stops[index]!)
    }
  }
  const seed = stops.map((stop) => stop.label).join("|")
  return {
    width,
    height,
    pins,
    route: stops.length >= 2 ? route : "",
    distanceKm,
    distanceLabel: distanceKm == null ? null : formatDistanceKm(distanceKm),
    contours: contourPaths(seed, width, height),
    grid: gridLines(seed, width, height),
    realCoords,
  }
}

export function dayRouteScene(items: readonly MapItem[], date: string, viewport?: MapViewport): MapScene | null {
  const stops = dayStops(items, date)
  if (stops.length < 2) return null
  return projectStops(stops, viewport)
}

export function stopScene(item: MapItem, viewport?: MapViewport): { stop: DayStop; scene: MapScene } | null {
  const stop = stopFromItem(item)
  if (!stop) return null
  const scene = projectStops([stop], viewport)
  if (!scene) return null
  return { stop, scene }
}
