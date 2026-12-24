import type { GeoPlace, PlanType, TravelMode } from "./plan-types.ts"

export type CoordSource = "stored" | "gazetteer" | "geocode"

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
  startTime?: string
  category?: string
  neighborhood?: string
}

export type DayStopDraft = {
  id: string
  itemId: string
  label: string
  title: string
  location: string
  place?: MapPlace
  startTime?: string
  planType?: PlanType
}

export type LegMode = "walk" | "hop" | "far"

export type DayLeg = {
  fromId: string
  toId: string
  distanceKm: number
  distanceLabel: string
  durationMin: number | null
  durationLabel: string | null
  cue: string
  mode: LegMode
}

export type DayRoute =
  | { kind: "hidden" }
  | {
      kind: "route"
      stops: DayStop[]
      legs: DayLeg[]
      distanceKm: number
      distanceLabel: string
      routeCue: string
    }

export type StopMap = {
  stop: DayStop
}

type GazetteerHit = LatLng & { label: string }

export const FAR_KM = 80
export const DEDUP_KM = 0.05
export const WALK_MAX_KM = 2
export const WALK_KMH = 4.8
export const HOP_KMH = 25
export const MAP_ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"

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
  han: { lat: 21.2212, lng: 105.8072, label: "HAN" },
  dad: { lat: 16.0439, lng: 108.1994, label: "DAD" },
  sgn: { lat: 10.8188, lng: 106.652, label: "SGN" },
  hanoi: { lat: 21.0285, lng: 105.8542, label: "Hanoi" },
  "noi bai": { lat: 21.2212, lng: 105.8072, label: "Noi Bai" },
  "hoi an": { lat: 15.8801, lng: 108.338, label: "Hội An" },
  "ho chi minh city": { lat: 10.8231, lng: 106.6297, label: "Ho Chi Minh City" },
  "lao cai": { lat: 22.4856, lng: 103.9707, label: "Lao Cai" },
  "old quarter hotel": { lat: 21.034, lng: 105.85, label: "Old Quarter hotel" },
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

const CATEGORY_LABEL: Record<PlanType, string> = {
  stay: "Stay",
  flight: "Travel",
  place: "Activity",
  note: "Note",
}

export function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function privacySafeGeocodeQuery(query: string): string | null {
  const trimmed = query.trim()
  if (trimmed.length < 2 || trimmed.length > 80) return null
  if (trimmed.includes("@")) return null
  if (/\b(?:https?:\/\/|www\.)/i.test(trimmed)) return null
  if (/^[A-Za-z]{3}$/.test(trimmed) && !lookupGazetteer(trimmed)) return null
  return trimmed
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

export function resolveCoordinates(input: {
  location?: string
  place?: MapPlace | null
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
  return null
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

export function formatDistanceKm(km: number): string | null {
  if (!Number.isFinite(km) || km < DEDUP_KM) return null
  if (km < 1) return `${Math.round(km * 1000)} m`
  if (km < 10) return `${km.toFixed(1)} km`
  return `${Math.round(km).toLocaleString("en-US")} km`
}

export function formatDurationMin(minutes: number): string | null {
  if (!Number.isFinite(minutes) || minutes < 1) return null
  const rounded = Math.max(1, Math.round(minutes))
  if (rounded < 60) return `${rounded} min`
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (rest === 0) return `${hours} hr`
  return `${hours} hr ${rest} min`
}

export function legModeForDistance(km: number): LegMode {
  if (km <= WALK_MAX_KM) return "walk"
  if (km > FAR_KM) return "far"
  return "hop"
}

export function buildDayLeg(from: DayStop, to: DayStop): DayLeg | null {
  const distanceKm = haversineKm(from, to)
  const distanceLabel = formatDistanceKm(distanceKm)
  if (distanceLabel == null) return null
  const mode = legModeForDistance(distanceKm)
  if (mode === "far") {
    return {
      fromId: from.id,
      toId: to.id,
      distanceKm,
      distanceLabel,
      durationMin: null,
      durationLabel: null,
      cue: `~${distanceLabel}`,
      mode,
    }
  }
  const speed = mode === "walk" ? WALK_KMH : HOP_KMH
  const durationMin = Math.max(1, Math.round((distanceKm / speed) * 60))
  const durationLabel = formatDurationMin(durationMin)
  if (durationLabel == null) return null
  const verb = mode === "walk" ? "walk" : "ride"
  return {
    fromId: from.id,
    toId: to.id,
    distanceKm,
    distanceLabel,
    durationMin,
    durationLabel,
    cue: `~${distanceLabel} · ~${durationLabel} ${verb}`,
    mode,
  }
}

export function routeLegs(stops: readonly DayStop[]): DayLeg[] {
  const legs: DayLeg[] = []
  for (let index = 1; index < stops.length; index += 1) {
    const leg = buildDayLeg(stops[index - 1]!, stops[index]!)
    if (leg) legs.push(leg)
  }
  return legs
}

export function formatRouteCue(legs: readonly DayLeg[], distanceKm: number): string | null {
  const distanceLabel = formatDistanceKm(distanceKm)
  if (distanceLabel == null || legs.length === 0) return null
  if (legs.some((leg) => leg.mode === "far" || leg.durationMin == null)) return `~${distanceLabel}`
  const durationMin = legs.reduce((sum, leg) => sum + (leg.durationMin ?? 0), 0)
  const durationLabel = formatDurationMin(durationMin)
  if (durationLabel == null) return `~${distanceLabel}`
  const walkOnly = legs.every((leg) => leg.mode === "walk")
  return walkOnly ? `~${distanceLabel} · ~${durationLabel} walk` : `~${distanceLabel} · ~${durationLabel}`
}

export function dayMapSubtitle(stops: readonly DayStop[], legs: readonly DayLeg[]): string {
  const count = `${stops.length} ${stops.length === 1 ? "stop" : "stops"}`
  const distanceKm = legs.reduce((sum, leg) => sum + leg.distanceKm, 0)
  const cue = formatRouteCue(legs, distanceKm)
  return cue ? `${count} · ${cue}` : count
}

function coordPair(stop: LatLng): string {
  return `${stop.lat.toFixed(5)},${stop.lng.toFixed(5)}`
}

export function mapsHref(stop: LatLng & { label?: string }): string {
  return googleMapsStopHref(stop)
}

export function googleMapsStopHref(stop: LatLng): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordPair(stop))}`
}

export function appleMapsStopHref(stop: LatLng & { label?: string }): string {
  const query = stop.label?.trim() ? `&q=${encodeURIComponent(stop.label.trim())}` : ""
  return `https://maps.apple.com/?ll=${encodeURIComponent(coordPair(stop))}${query}`
}

function mapsRouteTravelMode(stops: readonly LatLng[]): "walking" | "driving" | null {
  if (stops.length < 2) return null
  let sawHop = false
  for (let index = 1; index < stops.length; index += 1) {
    const km = haversineKm(stops[index - 1]!, stops[index]!)
    if (km > FAR_KM) return null
    if (km > WALK_MAX_KM) sawHop = true
  }
  return sawHop ? "driving" : "walking"
}

export function googleMapsRouteHref(stops: readonly LatLng[]): string | null {
  if (stops.length === 0) return null
  if (stops.length === 1) return googleMapsStopHref(stops[0]!)
  const origin = coordPair(stops[0]!)
  const destination = coordPair(stops[stops.length - 1]!)
  const middle = stops.slice(1, -1).map(coordPair)
  const params = new URLSearchParams({
    api: "1",
    origin,
    destination,
  })
  const travelMode = mapsRouteTravelMode(stops)
  if (travelMode) params.set("travelmode", travelMode)
  if (middle.length > 0) params.set("waypoints", middle.join("|"))
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function appleMapsRouteHref(stops: readonly LatLng[]): string | null {
  if (stops.length === 0) return null
  if (stops.length === 1) return appleMapsStopHref(stops[0]!)
  const start = coordPair(stops[0]!)
  const rest = stops.slice(1).map(coordPair)
  const destination = rest.join("+to:")
  const travelMode = mapsRouteTravelMode(stops)
  const flag = travelMode === "walking" ? "w" : travelMode === "driving" ? "d" : null
  const mode = flag ? `&dirflg=${flag}` : ""
  return `https://maps.apple.com/?saddr=${encodeURIComponent(start)}&daddr=${encodeURIComponent(destination)}${mode}`
}

export function greatCirclePath(from: LatLng, to: LatLng, steps = 24): Array<[number, number]> {
  const toRad = (value: number) => (value * Math.PI) / 180
  const toDeg = (value: number) => (value * 180) / Math.PI
  const lat1 = toRad(from.lat)
  const lng1 = toRad(from.lng)
  const lat2 = toRad(to.lat)
  const lng2 = toRad(to.lng)
  const delta =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2,
      ),
    )
  if (!Number.isFinite(delta) || delta < 1e-9) {
    return [
      [from.lng, from.lat],
      [to.lng, to.lat],
    ]
  }
  const coords: Array<[number, number]> = []
  for (let index = 0; index <= steps; index += 1) {
    if (index === 0) {
      coords.push([from.lng, from.lat])
      continue
    }
    if (index === steps) {
      coords.push([to.lng, to.lat])
      continue
    }
    const fraction = index / steps
    const a = Math.sin((1 - fraction) * delta) / Math.sin(delta)
    const b = Math.sin(fraction * delta) / Math.sin(delta)
    const x = a * Math.cos(lat1) * Math.cos(lng1) + b * Math.cos(lat2) * Math.cos(lng2)
    const y = a * Math.cos(lat1) * Math.sin(lng1) + b * Math.cos(lat2) * Math.sin(lng2)
    const z = a * Math.sin(lat1) + b * Math.sin(lat2)
    coords.push([toDeg(Math.atan2(y, x)), toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)))])
  }
  return coords
}

export function curvedLegPath(from: LatLng, to: LatLng, steps = 28): Array<[number, number]> {
  const path = greatCirclePath(from, to, steps)
  if (path.length < 3) return path
  const start = path[0]!
  const end = path[path.length - 1]!
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  const length = Math.hypot(dx, dy) || 1
  const bulge = Math.min(0.012, Math.max(0.0018, length * 0.12))
  const nx = -dy / length
  const ny = dx / length
  return path.map((point, index) => {
    if (index === 0 || index === path.length - 1) return point
    const t = index / (path.length - 1)
    const lift = Math.sin(Math.PI * t) * bulge
    return [point[0] + nx * lift, point[1] + ny * lift]
  })
}

export function pinPixelOffsets(stops: readonly DayStop[]): Map<string, [number, number]> {
  const offsets = new Map<string, [number, number]>()
  for (let left = 0; left < stops.length; left += 1) {
    for (let right = left + 1; right < stops.length; right += 1) {
      const km = haversineKm(stops[left]!, stops[right]!)
      if (km < DEDUP_KM || km >= 0.12) continue
      if (!offsets.has(stops[right]!.id)) offsets.set(stops[right]!.id, [16, -12])
    }
  }
  return offsets
}

function neighborhoodFrom(label: string, place?: MapPlace): string | undefined {
  const city = place?.city?.trim()
  if (city) return city
  const parts = label.split(",").map((part) => part.trim()).filter(Boolean)
  if (parts.length >= 2) return parts[0]
  return undefined
}

function categoryFrom(planType?: PlanType, travelMode?: TravelMode): string | undefined {
  if (travelMode === "walk") return "Walk"
  if (planType) return CATEGORY_LABEL[planType]
  return undefined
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

function draftsForItem(item: MapItem, date: string): DayStopDraft[] {
  if (!covering(item, date)) return []
  const extras = { startTime: item.startTime, planType: item.planType }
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
            ...extras,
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
            ...extras,
          },
        ]
      }
      return []
    }
    const local: DayStopDraft[] = []
    if (item.location.trim()) {
      local.push({
        id: `${item.id}-from`,
        itemId: item.id,
        label: item.location.trim(),
        title: item.title,
        location: item.location,
        place: item.place,
        ...extras,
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
        ...extras,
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
      ...extras,
    },
  ]
}

export function dayStopDrafts(items: readonly MapItem[], date: string): DayStopDraft[] {
  return items.flatMap((item) => draftsForItem(item, date))
}

function locateDraft(draft: DayStopDraft, geocoded?: LatLng | null): DayStop | null {
  const resolved = resolveCoordinates({ location: draft.location, place: draft.place })
  const point = resolved ?? (geocoded ? finiteCoord(geocoded.lat, geocoded.lng) : null)
  if (!point) return null
  const label = resolved?.label ?? draft.label
  return {
    id: draft.id,
    itemId: draft.itemId,
    n: 0,
    label,
    title: draft.title,
    lat: point.lat,
    lng: point.lng,
    source: resolved?.source ?? "geocode",
    startTime: draft.startTime,
    category: categoryFrom(draft.planType),
    neighborhood: neighborhoodFrom(label, draft.place),
  }
}

export function distinctStops(stops: readonly DayStop[]): DayStop[] {
  const kept: DayStop[] = []
  for (const stop of stops) {
    const duplicate = kept.some((prior) => {
      if (normalizePlaceName(prior.label) === normalizePlaceName(stop.label)) return true
      return haversineKm(prior, stop) < DEDUP_KM
    })
    if (!duplicate) kept.push(stop)
  }
  return kept.map((stop, index) => ({ ...stop, n: index + 1 }))
}

export function routeDistanceKm(stops: readonly DayStop[]): number | null {
  if (stops.length < 2) return null
  let distanceKm = 0
  for (let index = 1; index < stops.length; index += 1) {
    distanceKm += haversineKm(stops[index - 1]!, stops[index]!)
  }
  return distanceKm
}

export function dayRouteFromStops(stops: readonly DayStop[]): DayRoute {
  const distinct = distinctStops(stops)
  if (distinct.length < 2) return { kind: "hidden" }
  const distanceKm = routeDistanceKm(distinct)
  const distanceLabel = distanceKm == null ? null : formatDistanceKm(distanceKm)
  if (distanceKm == null || distanceLabel == null) return { kind: "hidden" }
  const legs = routeLegs(distinct)
  const routeCue = formatRouteCue(legs, distanceKm) ?? `~${distanceLabel}`
  return { kind: "route", stops: distinct, legs, distanceKm, distanceLabel, routeCue }
}

export function dayStops(items: readonly MapItem[], date: string): DayStop[] {
  return distinctStops(
    dayStopDrafts(items, date).flatMap((draft) => {
      const stop = locateDraft(draft)
      return stop ? [stop] : []
    }),
  )
}

export function dayRoute(items: readonly MapItem[], date: string): DayRoute {
  return dayRouteFromStops(dayStops(items, date))
}

function stopFromResolved(
  item: MapItem,
  resolved: ResolvedCoord,
  extras: { id: string; startTime?: string; place?: MapPlace },
): DayStop {
  return {
    id: extras.id,
    itemId: item.id,
    n: 1,
    label: resolved.label,
    title: item.title,
    lat: resolved.lat,
    lng: resolved.lng,
    source: resolved.source,
    startTime: extras.startTime ?? item.startTime,
    category: categoryFrom(item.planType, item.travelMode),
    neighborhood: neighborhoodFrom(resolved.label, extras.place),
  }
}

export function stopFromItem(item: MapItem): DayStop | null {
  const location = item.location.trim()
  const resolved = resolveCoordinates({
    location: location || item.place?.name,
    place: item.place,
  })
  if (!resolved) return null
  return stopFromResolved(item, resolved, { id: item.id, place: item.place })
}

export function stopsFromItem(item: MapItem): DayStop[] {
  const origin = stopFromItem(item)
  const destQuery = item.locationTo?.trim() || item.placeTo?.name?.trim() || ""
  if (!destQuery && !finiteCoord(item.placeTo?.lat, item.placeTo?.lng) && !item.placeTo?.code) {
    return origin ? [origin] : []
  }
  const destResolved = resolveCoordinates({
    location: destQuery || item.placeTo?.name,
    place: item.placeTo,
  })
  const dest = destResolved
    ? stopFromResolved(item, destResolved, {
        id: `${item.id}-to`,
        place: item.placeTo,
      })
    : null
  if (origin && dest) {
    const pair = distinctStops([
      { ...origin, id: `${item.id}-from` },
      dest,
    ])
    return pair
  }
  if (origin) return [origin]
  if (dest) return [{ ...dest, id: item.id, n: 1 }]
  return []
}

export function unresolvedItemQueries(item: MapItem): string[] {
  const queries: string[] = []
  const originQuery = item.location.trim() || item.place?.name?.trim() || ""
  if (originQuery && !resolveCoordinates({ location: originQuery, place: item.place })) {
    const safe = privacySafeGeocodeQuery(originQuery)
    if (safe) queries.push(safe)
  }
  const destQuery = item.locationTo?.trim() || item.placeTo?.name?.trim() || ""
  if (destQuery && !resolveCoordinates({ location: destQuery, place: item.placeTo })) {
    const safe = privacySafeGeocodeQuery(destQuery)
    if (safe) queries.push(safe)
  }
  return queries
}

export function stopMap(item: MapItem): StopMap | null {
  const stop = stopFromItem(item)
  if (!stop) return null
  return { stop }
}

export function locateDrafts(
  drafts: readonly DayStopDraft[],
  geocoded: ReadonlyMap<string, LatLng> = new Map(),
): DayStop[] {
  return distinctStops(
    drafts.flatMap((draft) => {
      const stop = locateDraft(draft, geocoded.get(normalizePlaceName(draft.location) || draft.location))
      return stop ? [stop] : []
    }),
  )
}

export function unresolvedQueries(drafts: readonly DayStopDraft[]): string[] {
  const seen = new Set<string>()
  const queries: string[] = []
  for (const draft of drafts) {
    if (resolveCoordinates({ location: draft.location, place: draft.place })) continue
    const query = privacySafeGeocodeQuery(draft.location)
    if (!query) continue
    const key = normalizePlaceName(query)
    if (!key || seen.has(key)) continue
    seen.add(key)
    queries.push(query)
  }
  return queries
}
