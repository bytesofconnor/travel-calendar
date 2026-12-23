import { airportTimeZone, isIanaTimeZone } from "./calendar/airports.ts"
import { resolvePlanType } from "./plan-form.ts"
import type { GeoPlace, PlanType, TravelMode } from "./plan-types.ts"
import { guessTravelMode, readTravelMode } from "./travel-mode.ts"

export type TravelRouteMode = "flight" | "train" | "transit" | "ferry" | "drive"

export type TravelRouteArc = {
  origin: string
  destination: string
  originLabel?: string
  destinationLabel?: string
  mode: TravelRouteMode
  duration?: string
  timezoneShift?: string
}

export type TravelRouteSource = {
  title: string
  notes?: string
  location: string
  locationTo?: string
  planType?: PlanType
  travelMode?: TravelMode
  place?: Pick<GeoPlace, "name" | "label" | "code" | "city" | "timeZone" | "kind">
  placeTo?: Pick<GeoPlace, "name" | "label" | "code" | "city" | "timeZone" | "kind">
  startDate: string
  endDate: string
  startTime?: string
  endTime?: string
  startTimeZone?: string
  endTimeZone?: string
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const IATA = /^[A-Z]{3}$/
const PAREN_IATA = /\(([A-Za-z]{3})\)\s*$/
const SHORT_LABEL_MAX = 6
const PLACE_CODES: Record<string, string> = {
  "san francisco": "SFO",
  "san francisco international": "SFO",
  "rio de janeiro": "GIG",
  "washington": "WAS",
  "washington dc": "WAS",
  "washington d c": "WAS",
  "new york": "NYC",
  "new york city": "NYC",
  philadelphia: "PHL",
  lisbon: "LIS",
  porto: "OPO",
  minneapolis: "MSP",
  chicago: "ORD",
  "los angeles": "LAX",
  seattle: "SEA",
  boston: "BOS",
  miami: "MIA",
  london: "LHR",
  paris: "CDG",
  tokyo: "HND",
  hanoi: "HAN",
}

type Endpoint = {
  raw: string
  short: string
  label?: string
  timeZone?: string
}

function clean(value: string | undefined | null): string {
  return value?.trim().replace(/\s+/g, " ") ?? ""
}

function iataFrom(value: string): string | null {
  const upper = value.trim().toUpperCase()
  if (IATA.test(upper)) return upper
  const paren = PAREN_IATA.exec(value.trim())
  if (paren?.[1]) return paren[1].toUpperCase()
  return null
}

function normalizePlace(value: string): string {
  return clean(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function placeCode(value: string): string | null {
  const key = normalizePlace(value)
  if (!key) return null
  if (PLACE_CODES[key]) return PLACE_CODES[key]
  const stripped = key
    .replace(/\b(international|airport|intl)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return stripped && PLACE_CODES[stripped] ? PLACE_CODES[stripped] : null
}

function shortCity(value: string): string {
  const text = clean(value)
  if (text.length <= SHORT_LABEL_MAX) return text
  const words = text.split(" ").filter((word) => !/^(station|hall|international|airport|the)$/i.test(word))
  const pick = (words.length > 1 ? words[words.length - 1] : words[0]) ?? text
  if (pick.length <= SHORT_LABEL_MAX) return pick
  return pick.slice(0, SHORT_LABEL_MAX)
}

function endpoint(
  location: string | undefined,
  place: TravelRouteSource["place"],
  storedZone: string | undefined,
): Endpoint | null {
  const raw = clean(location) || clean(place?.code) || clean(place?.name) || clean(place?.label)
  if (!raw) return null
  const code =
    iataFrom(raw) ||
    iataFrom(place?.code ?? "") ||
    placeCode(raw) ||
    placeCode(place?.name ?? "") ||
    placeCode(place?.city ?? "") ||
    placeCode(place?.label ?? "")
  const short = code ?? shortCity(raw)
  if (!short) return null
  const labelSource = clean(place?.label) || clean(place?.name) || raw
  const label = labelSource && labelSource !== short ? labelSource : undefined
  const zone =
    validZone(storedZone) ||
    validZone(place?.timeZone) ||
    (code ? airportTimeZone(code) : undefined)
  return { raw, short, label, timeZone: zone }
}

function validZone(value: string | undefined): string | undefined {
  const zone = clean(value)
  return zone && isIanaTimeZone(zone) ? zone : undefined
}

function isTravel(item: TravelRouteSource): boolean {
  if (item.planType === "stay" || item.planType === "place" || item.planType === "note") return false
  return resolvePlanType(item) === "flight"
}

function routeMode(item: TravelRouteSource): TravelRouteMode {
  const haystack = `${item.title} ${item.notes ?? ""}`
  if (/\bferry\b/i.test(haystack)) return "ferry"
  const stored = readTravelMode(item.travelMode)
  const mode = stored ?? guessTravelMode(haystack)
  if (mode === "flight") return "flight"
  if (mode === "train") return "train"
  if (mode === "taxi") return "drive"
  return "transit"
}

function cleanTime(value: string | undefined): string | null {
  const time = value?.trim() ?? ""
  return TIME.test(time) ? time : null
}

function cleanDate(value: string | undefined): string | null {
  const date = value?.trim() ?? ""
  return DATE.test(date) ? date : null
}

function addDays(iso: string, days: number): string {
  const match = DATE.exec(iso)
  if (!match) return iso
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

function zonedParts(timeZone: string, utcMs: number) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
  const parts = Object.fromEntries(
    fmt
      .formatToParts(new Date(utcMs))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  )
  let year = Number(parts.year)
  let month = Number(parts.month)
  let day = Number(parts.day)
  let hour = Number(parts.hour)
  if (hour === 24) {
    hour = 0
    const next = new Date(Date.UTC(year, month - 1, day + 1))
    year = next.getUTCFullYear()
    month = next.getUTCMonth() + 1
    day = next.getUTCDate()
  }
  return {
    year,
    month,
    day,
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

function offsetMinutes(timeZone: string, utcMs: number): number {
  const parts = zonedParts(timeZone, utcMs)
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return Math.round((asUtc - utcMs) / 60000)
}

function utcFromZoned(date: string, time: string, timeZone: string): number | null {
  const dateMatch = DATE.exec(date)
  const timeMatch = TIME.exec(time)
  if (!dateMatch || !timeMatch) return null
  const year = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const day = Number(dateMatch[3])
  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])
  const target = Date.UTC(year, month - 1, day, hour, minute, 0)
  let utc = target
  for (let i = 0; i < 4; i += 1) {
    const parts = zonedParts(timeZone, utc)
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    const delta = asUtc - target
    if (delta === 0) return utc
    utc -= delta
  }
  return utc
}

function naiveUtc(date: string, time: string): number | null {
  const dateMatch = DATE.exec(date)
  const timeMatch = TIME.exec(time)
  if (!dateMatch || !timeMatch) return null
  return Date.UTC(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  )
}

export function formatRouteDuration(ms: number): string | undefined {
  if (!Number.isFinite(ms) || ms <= 0) return undefined
  const total = Math.round(ms / 60000)
  if (total <= 0) return undefined
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (hours && minutes) return `${hours}h ${minutes}m`
  if (hours) return `${hours}h`
  return `${minutes}m`
}

export function formatTimezoneShift(minutes: number): string | undefined {
  if (!Number.isFinite(minutes) || minutes === 0) return undefined
  const sign = minutes > 0 ? "+" : "-"
  const abs = Math.abs(Math.round(minutes))
  const hours = Math.floor(abs / 60)
  const rest = abs % 60
  if (hours && rest) return `${sign}${hours}h ${rest}m`
  if (hours) return `${sign}${hours}h`
  return `${sign}${rest}m`
}

function arriveDate(item: TravelRouteSource, startTime: string, endTime: string): string {
  const start = cleanDate(item.startDate)
  const end = cleanDate(item.endDate) ?? start
  if (!start || !end) return item.endDate || item.startDate
  if (end > start) return end
  if (endTime < startTime) return addDays(start, 1)
  return end
}

function durationMs(
  item: TravelRouteSource,
  startTime: string,
  endTime: string,
  startZone: string | undefined,
  endZone: string | undefined,
): number | null {
  const startDate = cleanDate(item.startDate)
  if (!startDate) return null
  const endDate = arriveDate(item, startTime, endTime)
  if (startZone && endZone) {
    const start = utcFromZoned(startDate, startTime, startZone)
    const end = utcFromZoned(endDate, endTime, endZone)
    if (start == null || end == null) return null
    return end - start
  }
  const start = naiveUtc(startDate, startTime)
  const end = naiveUtc(endDate, endTime)
  if (start == null || end == null) return null
  return end - start
}

function shiftMinutes(
  item: TravelRouteSource,
  startZone: string | undefined,
  endZone: string | undefined,
  startTime: string | null,
  endTime: string | null,
): number | null {
  if (!startZone || !endZone) return null
  const startDate = cleanDate(item.startDate)
  if (!startDate) return null
  const startClock = startTime ?? "12:00"
  const endClock = endTime ?? startClock
  const endDate = startTime && endTime ? arriveDate(item, startTime, endTime) : cleanDate(item.endDate) ?? startDate
  const startUtc = utcFromZoned(startDate, startClock, startZone)
  const endUtc = utcFromZoned(endDate, endClock, endZone)
  if (startUtc == null || endUtc == null) return null
  return offsetMinutes(endZone, endUtc) - offsetMinutes(startZone, startUtc)
}

export function travelRouteArc(item: TravelRouteSource): TravelRouteArc | null {
  if (!isTravel(item)) return null
  const origin = endpoint(item.location, item.place, item.startTimeZone)
  const destination = endpoint(item.locationTo, item.placeTo, item.endTimeZone)
  if (!origin || !destination) return null
  if (origin.short.toLowerCase() === destination.short.toLowerCase()) return null

  const startTime = cleanTime(item.startTime)
  const endTime = cleanTime(item.endTime)
  const duration =
    startTime && endTime
      ? formatRouteDuration(durationMs(item, startTime, endTime, origin.timeZone, destination.timeZone) ?? 0)
      : undefined
  const shift = formatTimezoneShift(
    shiftMinutes(item, origin.timeZone, destination.timeZone, startTime, endTime) ?? 0,
  )

  return {
    origin: origin.short,
    destination: destination.short,
    ...(origin.label ? { originLabel: origin.label } : {}),
    ...(destination.label ? { destinationLabel: destination.label } : {}),
    mode: routeMode(item),
    ...(duration ? { duration } : {}),
    ...(shift ? { timezoneShift: shift } : {}),
  }
}

export function travelRouteArcLabel(route: TravelRouteArc): string {
  const mode =
    route.mode === "flight"
      ? "Flight"
      : route.mode === "train"
        ? "Train"
        : route.mode === "ferry"
          ? "Ferry"
          : route.mode === "drive"
            ? "Drive"
            : "Transit"
  const from = route.originLabel ?? route.origin
  const to = route.destinationLabel ?? route.destination
  return [mode, `${from} to ${to}`, route.duration, route.timezoneShift].filter(Boolean).join(", ")
}
