import { airportTimeZone } from "./calendar/airports.ts"
import { autoTitle, type PlanDraft } from "./plan-form.ts"
import type { TravelMode } from "./plan-types.ts"

export type PastePlanKind = "travel" | "stay" | "place"

export type ParsedPastePlan = {
  kind: PastePlanKind | null
  travelMode: TravelMode | null
  title: string
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  from: string
  to: string
  where: string
  address: string
  flightCode: string
  confirmation: string
  linkUrl: string
  notes: string
  confidence: "high" | "partial" | "none"
}

const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
}

const MONTH_NAME =
  "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec"

const EMPTY: ParsedPastePlan = {
  kind: null,
  travelMode: null,
  title: "",
  startDate: "",
  endDate: "",
  startTime: "",
  endTime: "",
  from: "",
  to: "",
  where: "",
  address: "",
  flightCode: "",
  confirmation: "",
  linkUrl: "",
  notes: "",
  confidence: "none",
}

export function parsePastePlan(text: string): ParsedPastePlan {
  try {
    return readPaste(typeof text === "string" ? text : "")
  } catch {
    return { ...EMPTY }
  }
}

export function draftFromPaste(parsed: ParsedPastePlan, current: PlanDraft): PlanDraft {
  const type =
    parsed.kind === "travel" ? "flight" : parsed.kind === "stay" ? "stay" : parsed.kind === "place" ? "place" : current.type
  const startDate = parsed.startDate || current.startDate
  const endDate = parsed.endDate || (parsed.startDate ? parsed.startDate : current.endDate)
  const mode = type === "flight" ? (parsed.travelMode ?? "flight") : current.mode
  const from = type === "flight" ? parsed.from : ""
  const to = type === "flight" ? parsed.to : ""
  const where =
    type === "flight" ? "" : type === "stay" ? parsed.where || parsed.title : parsed.where
  const name = type === "place" ? parsed.title || parsed.where : ""
  const flightCode = type === "flight" ? parsed.flightCode : ""
  const confirmation = type === "stay" ? parsed.confirmation : ""
  const notes = notesForDraft(type, parsed)
  const auto = autoTitle(type, { where, from, to, name, mode, carrier: flightCode })
  const parsedTitle = parsed.title.trim()
  const titleEdited =
    type !== "place" && Boolean(parsedTitle) && parsedTitle !== auto && parsedTitle !== where && parsedTitle !== name
  return {
    ...current,
    type,
    customTitle: titleEdited ? parsedTitle : "",
    titleEdited,
    name,
    where,
    wherePlace: null,
    from,
    fromPlace: null,
    to,
    toPlace: null,
    flightCode,
    mode,
    startDate,
    endDate: type === "place" ? startDate : endDate,
    startTime: parsed.startTime,
    endTime: type === "place" ? "" : parsed.endTime,
    startZone: type === "flight" && mode === "flight" ? (airportTimeZone(from) ?? "") : "",
    endZone: type === "flight" && mode === "flight" ? (airportTimeZone(to) ?? "") : "",
    notes,
    address: type === "stay" ? parsed.address : "",
    confirmation,
    linkUrl: parsed.linkUrl,
  }
}

function notesForDraft(type: PlanDraft["type"], parsed: ParsedPastePlan): string {
  if (type === "stay") return parsed.notes
  const code = parsed.confirmation.trim()
  if (!code) return parsed.notes
  const line = `Confirmation ${code}`
  if (!parsed.notes.trim()) return line
  if (parsed.notes.includes(code)) return parsed.notes
  return `${parsed.notes.trim()}\n${line}`
}

function readPaste(raw: string): ParsedPastePlan {
  const text = normalize(raw)
  if (!text) return { ...EMPTY }

  const linkUrl = firstHttps(text)
  const confirmation = readConfirmation(text)
  const kind = readKind(text)
  const travelMode = kind === "travel" ? readTravelMode(text) : null
  const dates = readDates(text, kind)
  const times = readTimes(text, kind)
  const route = kind === "travel" ? readRoute(text) : { from: "", to: "" }
  const flightCode = kind === "travel" ? readFlightCode(text, travelMode) : ""
  const stay = kind === "stay" ? readStay(text) : { where: "", address: "" }
  const placeWhere = kind === "place" ? labeled(text, ["where", "location", "venue", "address"]) : ""
  const title = readTitle(text, kind, {
    where: stay.where,
    from: route.from,
    to: route.to,
    flightCode,
    confirmation,
    linkUrl,
  })
  const notes = confirmation && kind !== "stay" ? `Confirmation ${confirmation}` : ""
  const parsed: ParsedPastePlan = {
    kind,
    travelMode,
    title,
    startDate: dates.startDate,
    endDate: dates.endDate,
    startTime: times.startTime,
    endTime: times.endTime,
    from: route.from,
    to: route.to,
    where: stay.where || placeWhere,
    address: stay.address,
    flightCode,
    confirmation,
    linkUrl,
    notes,
    confidence: "none",
  }
  parsed.confidence = readConfidence(parsed)
  if (parsed.confidence === "none") return { ...EMPTY }
  return parsed
}

function normalize(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim()
}

function firstHttps(text: string): string {
  const match = /https:\/\/[^\s<>"']+/i.exec(text)
  if (!match?.[0]) return ""
  return match[0].replace(/[),.;]+$/g, "")
}

function readConfirmation(text: string): string {
  const pattern =
    /(?:confirmation(?:\s+(?:code|number|#))?|record\s+locator|pnr|reservation\s+(?:code|number|#))\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{3,15})/gi
  for (const match of text.matchAll(pattern)) {
    const value = match[1]?.toUpperCase() ?? ""
    if (!value || /^(CODE|NUMBER|CONFIRMED|RESERVATION|LOCATOR)$/.test(value)) continue
    return value
  }
  return ""
}

function readKind(text: string): PastePlanKind | null {
  if (/\b(hotel|airbnb|hostel|check-?in|check-?out|listing|lodging)\b/i.test(text)) return "stay"
  if (
    /\b(flight|airline|boarding|aircraft|train|rail)\b/i.test(text) ||
    /\b[A-Z]{3}\s*(?:to|→|->)\s*[A-Z]{3}\b/.test(text) ||
    /\b[A-Z]{2}\s*\d{1,4}\b/.test(text)
  ) {
    return "travel"
  }
  if (/\b(restaurant|dinner|lunch|brunch|reservation|table for|taberna|cafe|museum|activity)\b/i.test(text)) {
    return "place"
  }
  if (firstHttps(text) || readDates(text, "place").startDate) {
    const line = firstContentLine(text)
    if (line) return "place"
  }
  return null
}

function readTravelMode(text: string): TravelMode {
  if (/\b(train|rail)\b/i.test(text)) return "train"
  if (/\bbus\b/i.test(text)) return "bus"
  if (/\bshuttle\b/i.test(text)) return "shuttle"
  if (/\b(taxi|uber|lyft|cab)\b/i.test(text)) return "taxi"
  if (/\bwalk(ing)?\b/i.test(text)) return "walk"
  return "flight"
}

function readDates(text: string, kind: PastePlanKind | null): { startDate: string; endDate: string } {
  const checkIn = labeledDate(text, ["check-in", "check in", "arrival date", "arrive date"])
  const checkOut = labeledDate(text, ["check-out", "check out", "departure date"])
  const depart = labeledDate(text, ["depart", "departure", "leaves"])
  const arrive = labeledDate(text, ["arrive", "arrival", "lands"])
  const found = allDates(text)

  if (kind === "stay") {
    const startDate = checkIn || found[0] || ""
    const endDate = checkOut || found[1] || startDate
    return { startDate, endDate }
  }
  if (kind === "travel") {
    const startDate = depart || found[0] || ""
    const endDate = arrive || found[1] || startDate
    return { startDate, endDate }
  }
  const startDate = found[0] || ""
  return { startDate, endDate: startDate }
}

function labeledDate(text: string, labels: string[]): string {
  const line = labeled(text, labels)
  if (!line) return ""
  return allDates(line)[0] ?? ""
}

function allDates(text: string): string[] {
  const hits: { index: number; iso: string }[] = []
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g
  for (const match of text.matchAll(iso)) {
    const value = isoDate(Number(match[1]), Number(match[2]), Number(match[3]))
    if (value) hits.push({ index: match.index ?? 0, iso: value })
  }
  const monthFirst = new RegExp(`\\b(${MONTH_NAME})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{2}|\\d{4})\\b`, "gi")
  for (const match of text.matchAll(monthFirst)) {
    const month = MONTHS[match[1]?.toLowerCase() ?? ""]
    const value = month ? isoDate(fullYear(match[3] ?? ""), month, Number(match[2])) : ""
    if (value) hits.push({ index: match.index ?? 0, iso: value })
  }
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME}),?\\s+(\\d{2}|\\d{4})\\b`, "gi")
  for (const match of text.matchAll(dayFirst)) {
    const month = MONTHS[match[2]?.toLowerCase() ?? ""]
    const value = month ? isoDate(fullYear(match[3] ?? ""), month, Number(match[1])) : ""
    if (value) hits.push({ index: match.index ?? 0, iso: value })
  }
  const slash = /\b(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})\b/g
  for (const match of text.matchAll(slash)) {
    const first = Number(match[1])
    const second = Number(match[2])
    const year = fullYear(match[3] ?? "")
    const month = first > 12 ? second : first
    const day = first > 12 ? first : second
    const value = isoDate(year, month, day)
    if (value) hits.push({ index: match.index ?? 0, iso: value })
  }
  hits.sort((a, b) => a.index - b.index)
  const ordered: string[] = []
  for (const hit of hits) {
    if (!ordered.includes(hit.iso)) ordered.push(hit.iso)
  }
  return ordered
}

function fullYear(raw: string): number {
  const year = Number(raw)
  if (!Number.isFinite(year)) return 0
  return year < 100 ? 2000 + year : year
}

function isoDate(year: number, month: number, day: number): string {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return ""
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ""
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function readTimes(text: string, kind: PastePlanKind | null): { startTime: string; endTime: string } {
  const labeledStart = labeledTime(text, ["depart", "departure", "check-in", "check in", "leaves"])
  const labeledEnd = labeledTime(text, ["arrive", "arrival", "check-out", "check out", "lands"])
  const found = allTimes(text)
  if (kind === "place") {
    return { startTime: labeledStart || found[0] || "", endTime: "" }
  }
  return {
    startTime: labeledStart || found[0] || "",
    endTime: labeledEnd || found[1] || "",
  }
}

function labeledTime(text: string, labels: string[]): string {
  for (const label of labels) {
    const pattern = new RegExp(`${label}[^\\n]{0,40}`, "i")
    const match = pattern.exec(text)
    if (!match?.[0]) continue
    const time = allTimes(match[0])[0]
    if (time) return time
  }
  return ""
}

function allTimes(text: string): string[] {
  const hits: { index: number; time: string }[] = []
  const clock = /\b(\d{1,2}):(\d{2})\s*(AM|PM)?\b/gi
  for (const match of text.matchAll(clock)) {
    const time = clockTime(Number(match[1]), Number(match[2]), match[3])
    if (time) hits.push({ index: match.index ?? 0, time })
  }
  const hourOnly = /\b(\d{1,2})\s*(AM|PM)\b/gi
  for (const match of text.matchAll(hourOnly)) {
    const time = clockTime(Number(match[1]), 0, match[2])
    if (time) hits.push({ index: match.index ?? 0, time })
  }
  hits.sort((a, b) => a.index - b.index)
  const ordered: string[] = []
  for (const hit of hits) {
    if (!ordered.includes(hit.time)) ordered.push(hit.time)
  }
  return ordered
}

function clockTime(hour: number, minute: number, suffix?: string): string {
  if (minute > 59) return ""
  let next = hour
  const ampm = suffix?.toUpperCase()
  if (ampm) {
    if (hour < 1 || hour > 12) return ""
    if (ampm === "AM") next = hour === 12 ? 0 : hour
    else next = hour === 12 ? 12 : hour + 12
  } else if (hour > 23) {
    return ""
  }
  return `${String(next).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

function readRoute(text: string): { from: string; to: string } {
  const labeledFrom = preferPlace(labeled(text, ["from", "origin", "departing"]))
  const labeledTo = preferPlace(labeled(text, ["to", "destination", "arriving"]))
  if (labeledFrom && labeledTo) return { from: labeledFrom, to: labeledTo }
  const iata = /\b([A-Z]{3})\s*(?:to|→|->)\s*([A-Z]{3})\b/.exec(text)
  if (iata?.[1] && iata[2]) return { from: iata[1], to: iata[2] }
  const spoken = /\bfrom\s+(.+?)\s+to\s+(.+?)(?:\n|$)/i.exec(text)
  if (spoken?.[1] && spoken[2]) return { from: preferPlace(spoken[1]), to: preferPlace(spoken[2]) }
  for (const line of text.split("\n")) {
    if (/check-?in|confirmation|https:\/\//i.test(line)) continue
    const pair = /^(.+?)\s+to\s+(.+)$/i.exec(line.trim())
    if (pair?.[1] && pair[2] && pair[1].length < 48 && pair[2].length < 48) {
      return { from: preferPlace(pair[1]), to: preferPlace(pair[2]) }
    }
  }
  return { from: labeledFrom, to: labeledTo }
}

function preferPlace(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim()
  const paren = /\(([A-Z]{3})\)/.exec(trimmed)
  if (paren?.[1]) return paren[1]
  if (/^[A-Za-z]{3}$/.test(trimmed)) return trimmed.toUpperCase()
  return trimmed
}

function readFlightCode(text: string, mode: TravelMode | null): string {
  const labeledCode = labeled(text, ["flight", "flight number", "train", "train number"])
  const fromLabel = codeFrom(labeledCode)
  if (fromLabel) return fromLabel
  if (mode === "train") {
    const train = /\b((?:IC|AP|IR|R)\s*\d{1,4})\b/i.exec(text)
    if (train?.[1]) return train[1].replace(/\s+/g, " ").toUpperCase().replace(/^([A-Z]+)\s*/, "$1 ")
  }
  const flight = /\b(?:flight|flt)\s*[:#]?\s*([A-Z]{2}\s*\d{1,4})\b/i.exec(text)
  if (flight?.[1]) return normalizeCode(flight[1])
  const bare = /\b([A-Z]{2})\s+(\d{1,4})\b/.exec(text)
  if (bare?.[1] && bare[2]) return `${bare[1]} ${bare[2]}`
  return ""
}

function codeFrom(value: string): string {
  const match = /\b([A-Z]{2,3}\s*\d{1,4}|[A-Z]{2}\s*\d{1,4})\b/i.exec(value)
  return match?.[1] ? normalizeCode(match[1]) : ""
}

function normalizeCode(value: string): string {
  const match = /^([A-Z]{2,3})\s*(\d{1,4})$/i.exec(value.replace(/\s+/g, " ").trim())
  if (!match?.[1] || !match[2]) return value.trim().toUpperCase()
  return `${match[1].toUpperCase()} ${match[2]}`
}

function readStay(text: string): { where: string; address: string } {
  const where =
    labeled(text, ["listing", "hotel", "property", "stay", "accommodation"]) || firstStayName(text)
  const address = labeled(text, ["address"]) || streetAddress(text, where)
  return { where, address }
}

function firstStayName(text: string): string {
  for (const line of text.split("\n")) {
    const value = line.trim()
    if (!value) continue
    if (/^(airbnb|hotel|hostel)\b/i.test(value) && /confirm|reservation/i.test(value)) continue
    if (/^(check-?in|check-?out|confirmation|address|listing|guest|host|https:)/i.test(value)) continue
    if (allDates(value).length > 0 && value.length < 24) continue
    return value
  }
  return ""
}

function streetAddress(text: string, where: string): string {
  for (const line of text.split("\n")) {
    const value = line.trim()
    if (!value || value === where) continue
    if (/^(check-?in|check-?out|confirmation|listing|guest|host|https:)/i.test(value)) continue
    if (/\b(rua|street|st\.|avenue|ave\.|road|rd\.|boulevard|blvd)\b/i.test(value) || /^\d{1,5}\s+\S+/.test(value)) {
      return value
    }
  }
  return ""
}

function readTitle(
  text: string,
  kind: PastePlanKind | null,
  fields: { where: string; from: string; to: string; flightCode: string; confirmation: string; linkUrl: string },
): string {
  let title = ""
  if (kind === "stay") title = fields.where
  else if (kind === "travel") title = travelTitleFrom(text, fields)
  else if (kind === "place") title = placeTitle(text)
  return cleanTitle(title, fields.confirmation, fields.linkUrl)
}

function travelTitleFrom(
  text: string,
  fields: { from: string; to: string; flightCode: string },
): string {
  const carrier = carrierName(text)
  const route = fields.from && fields.to ? `${fields.from} → ${fields.to}` : ""
  const title = [carrier, fields.flightCode, route].filter(Boolean).join(" ")
  return title || firstContentLine(text)
}

function carrierName(text: string): string {
  const line = firstContentLine(text)
  if (!line) return ""
  if (/\b(hotel|airbnb|hostel|taberna|restaurant|museum)\b/i.test(line)) return ""
  return line.replace(/\s+(Air Lines|Airlines|Airways|Air Portugal)$/i, "").trim()
}

function placeTitle(text: string): string {
  const name = firstContentLine(text)
  if (!name) return ""
  if (/\bdinner\b/i.test(text) && !/^dinner\b/i.test(name)) return `Dinner at ${name}`
  if (/\blunch\b/i.test(text) && !/^lunch\b/i.test(name)) return `Lunch at ${name}`
  return name
}

function firstContentLine(text: string): string {
  for (const line of text.split("\n")) {
    const value = line.trim()
    if (!value) continue
    if (/https:\/\//i.test(value)) continue
    if (/^(confirmation|record locator|pnr|passenger|guest|host|party of|check-?in|check-?out|from|to|depart|arrive|flight|date)\b/i.test(value)) {
      continue
    }
    if (/reservation confirmed|train ticket/i.test(value) && value.split(" ").length <= 4) continue
    if (allDates(value).length > 0 && !/[A-Za-z]{4,}/.test(value.replace(new RegExp(MONTH_NAME, "gi"), ""))) continue
    return value
  }
  return ""
}

function cleanTitle(title: string, confirmation: string, linkUrl: string): string {
  let next = title.trim()
  if (linkUrl) next = next.replace(linkUrl, "").trim()
  if (confirmation) next = next.replace(new RegExp(`\\b${confirmation}\\b`, "ig"), "").trim()
  next = next.replace(/https:\/\/\S+/gi, "").replace(/\s+/g, " ").trim()
  return next
}

function labeled(text: string, labels: string[]): string {
  const names = labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
  const pattern = new RegExp(`(?:^|\\n)\\s*(?:${names})\\s*[:\\-]\\s*(.+)`, "i")
  const match = pattern.exec(text)
  return match?.[1]?.trim() ?? ""
}

function readConfidence(parsed: ParsedPastePlan): ParsedPastePlan["confidence"] {
  const useful = [
    parsed.kind,
    parsed.title,
    parsed.startDate,
    parsed.from,
    parsed.to,
    parsed.where,
    parsed.confirmation,
    parsed.linkUrl,
  ].filter(Boolean)
  if (useful.length === 0) return "none"
  const structured =
    Boolean(parsed.kind) &&
    Boolean(parsed.startDate || parsed.where || (parsed.from && parsed.to) || parsed.title) &&
    Boolean(parsed.startDate || parsed.confirmation || parsed.linkUrl || (parsed.from && parsed.to))
  return structured ? "high" : "partial"
}
