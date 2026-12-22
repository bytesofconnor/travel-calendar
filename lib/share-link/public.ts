import { parseThemePack, type ThemePackId } from "../theme-packs.ts"
import { isShareToken } from "./token.ts"

export type PublicShareMember = {
  displayName: string
  initials: string
}

export type PublicSharePlace = {
  name: string
  lat: number
  lng: number
  label?: string
  kind?: "city" | "airport" | "address" | "country" | "region"
  code?: string
  city?: string
  country?: string
  timeZone?: string
}

export type PublicShareItem = {
  id: string
  title: string
  startDate: string
  endDate: string
  location: string
  locationTo?: string
  planType?: "stay" | "flight" | "place"
  travelMode?: "flight" | "train" | "bus" | "shuttle" | "taxi" | "walk"
  place?: PublicSharePlace
  placeTo?: PublicSharePlace
  linkLabel?: string
  linkUrl?: string
  startTime?: string
  endTime?: string
  startTimeZone?: string
  endTimeZone?: string
  flightCode?: string
  address?: string
  going: string[]
}

export type PublicTripShare = {
  name: string
  startDate: string
  endDate: string
  themePack: ThemePackId | null
  coverImageUrl?: string
  members: PublicShareMember[]
  items: PublicShareItem[]
}

export type ShareLinkRecord = {
  token: string
  revokedAt?: number | null
}

type LooseRecord = Record<string, unknown>

const PLAN_TYPES = new Set(["stay", "flight", "place"])
const TRAVEL_MODES = new Set(["flight", "train", "bus", "shuttle", "taxi", "walk"])
const PLACE_KINDS = new Set(["city", "airport", "address", "country", "region"])

function asRecord(value: unknown): LooseRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as LooseRecord
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function initialsFor(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0]!.slice(0, 1).toUpperCase()
  return `${parts[0]!.slice(0, 1)}${parts[parts.length - 1]!.slice(0, 1)}`.toUpperCase()
}

function publicPlace(value: unknown): PublicSharePlace | undefined {
  const place = asRecord(value)
  if (!place) return undefined
  const name = asString(place.name)
  const lat = asNumber(place.lat)
  const lng = asNumber(place.lng)
  if (!name || lat === undefined || lng === undefined) return undefined
  const kind = asString(place.kind)
  return {
    name,
    lat,
    lng,
    ...(asString(place.label) ? { label: asString(place.label) } : {}),
    ...(kind && PLACE_KINDS.has(kind) ? { kind: kind as PublicSharePlace["kind"] } : {}),
    ...(asString(place.code) ? { code: asString(place.code) } : {}),
    ...(asString(place.city) ? { city: asString(place.city) } : {}),
    ...(asString(place.country) ? { country: asString(place.country) } : {}),
    ...(asString(place.timeZone) ? { timeZone: asString(place.timeZone) } : {}),
  }
}

function isUnconfirmed(item: LooseRecord): boolean {
  const status = asString(item.status)
  if (status === "pending" || status === "rejected" || status === "proposed") return true
  if (item.confirmed === false) return true
  if (item.unconfirmed === true) return true
  return false
}

function publicItem(item: LooseRecord, namesByUserId: Map<string, string>, memberNames: string[]): PublicShareItem | null {
  if (isUnconfirmed(item)) return null
  const planType = asString(item.planType)
  if (planType === "note") return null
  const id = asString(item.id) ?? asString(item._id)
  const title = asString(item.title)
  const startDate = asString(item.startDate)
  const endDate = asString(item.endDate) ?? startDate
  const location = asString(item.location) ?? ""
  if (!id || !title || !startDate || !endDate) return null

  const attendeeIds = Array.isArray(item.attendeeIds)
    ? item.attendeeIds.filter((value): value is string => typeof value === "string")
    : []
  const going =
    attendeeIds.length === 0
      ? memberNames
      : attendeeIds.flatMap((userId) => {
          const name = namesByUserId.get(userId)
          return name ? [name] : []
        })

  const travelMode = asString(item.travelMode)
  return {
    id,
    title,
    startDate,
    endDate,
    location,
    going: going.length > 0 ? going : memberNames,
    ...(asString(item.locationTo) ? { locationTo: asString(item.locationTo) } : {}),
    ...(planType && PLAN_TYPES.has(planType) ? { planType: planType as PublicShareItem["planType"] } : {}),
    ...(travelMode && TRAVEL_MODES.has(travelMode)
      ? { travelMode: travelMode as PublicShareItem["travelMode"] }
      : {}),
    ...(publicPlace(item.place) ? { place: publicPlace(item.place) } : {}),
    ...(publicPlace(item.placeTo) ? { placeTo: publicPlace(item.placeTo) } : {}),
    ...(asString(item.linkLabel) ? { linkLabel: asString(item.linkLabel) } : {}),
    ...(asString(item.linkUrl) ? { linkUrl: asString(item.linkUrl) } : {}),
    ...(asString(item.startTime) ? { startTime: asString(item.startTime) } : {}),
    ...(asString(item.endTime) ? { endTime: asString(item.endTime) } : {}),
    ...(asString(item.startTimeZone) ? { startTimeZone: asString(item.startTimeZone) } : {}),
    ...(asString(item.endTimeZone) ? { endTimeZone: asString(item.endTimeZone) } : {}),
    ...(asString(item.flightCode) ? { flightCode: asString(item.flightCode) } : {}),
    ...(asString(item.address) ? { address: asString(item.address) } : {}),
  }
}

export function sanitizePublicTripShare(input: {
  requestedToken: string
  link: ShareLinkRecord | null
  trip: LooseRecord | null
  members: unknown
  items: unknown
  ideas?: unknown
  proposals?: unknown
  notes?: unknown
  packingItems?: unknown
}): PublicTripShare | null {
  if (!isShareToken(input.requestedToken)) return null
  if (!input.link || input.link.revokedAt) return null
  if (input.link.token !== input.requestedToken) return null
  const trip = input.trip
  if (!trip || trip.archivedAt) return null
  const name = asString(trip.name)
  const startDate = asString(trip.startDate)
  const endDate = asString(trip.endDate)
  if (!name || !startDate || !endDate) return null

  const members = Array.isArray(input.members) ? input.members : []
  const namesByUserId = new Map<string, string>()
  const publicMembers: PublicShareMember[] = []
  for (const raw of members) {
    const member = asRecord(raw)
    if (!member) continue
    const displayName = asString(member.displayName)
    if (!displayName) continue
    publicMembers.push({ displayName, initials: initialsFor(displayName) })
    const userId = asString(member.userId)
    if (userId) namesByUserId.set(userId, displayName)
  }
  const memberNames = publicMembers.map((member) => member.displayName)

  const items = Array.isArray(input.items) ? input.items : []
  const publicItems: PublicShareItem[] = []
  for (const raw of items) {
    const item = asRecord(raw)
    if (!item) continue
    const next = publicItem(item, namesByUserId, memberNames)
    if (next) publicItems.push(next)
  }

  return {
    name,
    startDate,
    endDate,
    themePack: parseThemePack(trip.themePack),
    members: publicMembers,
    items: publicItems,
    ...(asString(trip.coverImageUrl) ? { coverImageUrl: asString(trip.coverImageUrl) } : {}),
  }
}
