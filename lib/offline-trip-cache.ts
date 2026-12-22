import type { IdeaRecord } from "@/lib/ideas"
import type { Trip, TripItem, TripMember, TripPackingItem } from "@/lib/kanban-store"

export const OFFLINE_TRIP_VERSION = 1
export const OFFLINE_DB_NAME = "jaunt-offline"
export const OFFLINE_STORE_NAME = "trips"
export const OFFLINE_LAST_TRIP_KEY = "jaunt:offline:last-trip-id"
export const OFFLINE_LOCAL_PREFIX = "jaunt:offline:v1:trip:"

const SECRET_KEY = /token|secret|password|authorization|refresh|jwt|cookie|session|credential/i

export type OfflineGapClaim = {
  gapId: string
  userId: string
  displayName: string
}

export type OfflineTripSnapshot = {
  version: typeof OFFLINE_TRIP_VERSION
  savedAt: number
  tripId: string
  viewerId: string
  trip: Trip
  trips: Trip[]
  members: TripMember[]
  items: TripItem[]
  ideas: IdeaRecord[]
  packingItems: TripPackingItem[]
  gapClaims: OfflineGapClaim[]
}

export type OfflineTripDraft = Omit<OfflineTripSnapshot, "version" | "savedAt"> & {
  savedAt?: number
}

export type OfflineTripStore = {
  get(tripId: string): Promise<unknown>
  put(tripId: string, value: unknown): Promise<void>
  deleteAll(): Promise<void>
  getLastTripId(): Promise<string | null>
  setLastTripId(tripId: string): Promise<void>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function stripSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecrets)
  if (!isRecord(value)) return value
  const next: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) continue
    next[key] = stripSecrets(entry)
  }
  return next
}

export function snapshotContainsSecret(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(snapshotContainsSecret)
  if (!isRecord(value)) return false
  for (const [key, entry] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) return true
    if (snapshotContainsSecret(entry)) return true
  }
  return false
}

function parseTrip(value: unknown): Trip | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== "string" || typeof value.name !== "string") return null
  if (typeof value.startDate !== "string" || typeof value.endDate !== "string") return null
  if (typeof value.inviteCode !== "string" || typeof value.createdBy !== "string") return null
  if (typeof value.createdAt !== "string") return null
  return {
    id: value.id,
    name: value.name,
    inviteCode: value.inviteCode,
    startDate: value.startDate,
    endDate: value.endDate,
    createdBy: value.createdBy,
    createdAt: value.createdAt,
    themePack: typeof value.themePack === "string" ? (value.themePack as Trip["themePack"]) : null,
    ...(typeof value.coverImageUrl === "string" ? { coverImageUrl: value.coverImageUrl } : {}),
    ...(typeof value.coverImagePhotographer === "string"
      ? { coverImagePhotographer: value.coverImagePhotographer }
      : {}),
    ...(typeof value.coverImageSourceUrl === "string" ? { coverImageSourceUrl: value.coverImageSourceUrl } : {}),
    ...(typeof value.coverImageQuery === "string" ? { coverImageQuery: value.coverImageQuery } : {}),
  }
}

function parseMember(value: unknown): TripMember | null {
  if (!isRecord(value)) return null
  if (typeof value.tripId !== "string" || typeof value.userId !== "string") return null
  if (typeof value.displayName !== "string") return null
  const role = value.role === "owner" || value.role === "partner" || value.role === "viewer" ? value.role : null
  if (!role) return null
  return {
    tripId: value.tripId,
    userId: value.userId,
    role,
    displayName: value.displayName,
    image: typeof value.image === "string" ? value.image : null,
    ...(typeof value.joinedAt === "number" ? { joinedAt: value.joinedAt } : {}),
  }
}

function parseItem(value: unknown): TripItem | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== "string" || typeof value.tripId !== "string" || typeof value.title !== "string") {
    return null
  }
  if (typeof value.startDate !== "string" || typeof value.endDate !== "string") return null
  if (typeof value.createdBy !== "string" || typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") {
    return null
  }
  const item: TripItem = {
    id: value.id,
    tripId: value.tripId,
    title: value.title,
    startDate: value.startDate,
    endDate: value.endDate,
    location: typeof value.location === "string" ? value.location : "",
    createdBy: value.createdBy,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
  if (typeof value.notes === "string") item.notes = value.notes
  if (isRecord(value.link) && typeof value.link.url === "string") {
    item.link = {
      label: typeof value.link.label === "string" ? value.link.label : "Link",
      url: value.link.url,
    }
  }
  if (typeof value.locationTo === "string") item.locationTo = value.locationTo
  if (typeof value.startTime === "string") item.startTime = value.startTime
  if (typeof value.endTime === "string") item.endTime = value.endTime
  if (typeof value.startTimeZone === "string") item.startTimeZone = value.startTimeZone
  if (typeof value.endTimeZone === "string") item.endTimeZone = value.endTimeZone
  if (typeof value.planType === "string") item.planType = value.planType as TripItem["planType"]
  if (typeof value.travelMode === "string") item.travelMode = value.travelMode as TripItem["travelMode"]
  if (typeof value.confirmation === "string") item.confirmation = value.confirmation
  if (typeof value.flightCode === "string") item.flightCode = value.flightCode
  if (typeof value.address === "string") item.address = value.address
  if (typeof value.authorName === "string") item.authorName = value.authorName
  if (typeof value.confirmLine === "string") item.confirmLine = value.confirmLine
  if (Array.isArray(value.attendeeIds) && value.attendeeIds.every((id) => typeof id === "string")) {
    item.attendeeIds = value.attendeeIds
  }
  if (isRecord(value.place) && typeof value.place.name === "string") {
    item.place = value.place as TripItem["place"]
  }
  if (isRecord(value.placeTo) && typeof value.placeTo.name === "string") {
    item.placeTo = value.placeTo as TripItem["placeTo"]
  }
  return item
}

function parseIdea(value: unknown): IdeaRecord | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== "string" || typeof value.text !== "string" || typeof value.suggestedBy !== "string") {
    return null
  }
  if (!Array.isArray(value.goUserIds) || !value.goUserIds.every((id) => typeof id === "string")) return null
  if (value.status !== "open" && value.status !== "placed") return null
  return {
    id: value.id,
    text: value.text,
    suggestedBy: value.suggestedBy,
    goUserIds: value.goUserIds,
    status: value.status,
    ...(typeof value.linkUrl === "string" ? { linkUrl: value.linkUrl } : {}),
    ...(typeof value.suggestedDate === "string" ? { suggestedDate: value.suggestedDate } : {}),
    ...(typeof value.sourceItemId === "string" ? { sourceItemId: value.sourceItemId } : {}),
    ...(value.derived === true ? { derived: true } : {}),
  }
}

function parsePacking(value: unknown): TripPackingItem | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== "string" || typeof value.tripId !== "string" || typeof value.label !== "string") {
    return null
  }
  if (typeof value.isChecked !== "boolean" || typeof value.sortOrder !== "number") return null
  if (typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") return null
  return {
    id: value.id,
    tripId: value.tripId,
    label: value.label,
    isChecked: value.isChecked,
    sortOrder: value.sortOrder,
    planId: typeof value.planId === "string" ? value.planId : null,
    assigneeUserId: typeof value.assigneeUserId === "string" ? value.assigneeUserId : null,
    createdBy: typeof value.createdBy === "string" ? value.createdBy : null,
    updatedBy: typeof value.updatedBy === "string" ? value.updatedBy : null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    ...(typeof value.authorName === "string" ? { authorName: value.authorName } : {}),
  }
}

function parseClaim(value: unknown): OfflineGapClaim | null {
  if (!isRecord(value)) return null
  if (typeof value.gapId !== "string" || typeof value.userId !== "string" || typeof value.displayName !== "string") {
    return null
  }
  return { gapId: value.gapId, userId: value.userId, displayName: value.displayName }
}

export function parseOfflineTripSnapshot(raw: unknown): OfflineTripSnapshot | null {
  const value = stripSecrets(raw)
  if (!isRecord(value)) return null
  if (value.version !== OFFLINE_TRIP_VERSION) return null
  if (typeof value.savedAt !== "number" || !Number.isFinite(value.savedAt)) return null
  if (typeof value.tripId !== "string" || typeof value.viewerId !== "string") return null
  const trip = parseTrip(value.trip)
  if (!trip || trip.id !== value.tripId) return null
  if (!Array.isArray(value.members) || !Array.isArray(value.items) || !Array.isArray(value.ideas)) return null
  if (!Array.isArray(value.packingItems) || !Array.isArray(value.gapClaims) || !Array.isArray(value.trips)) return null
  const members = value.members.map(parseMember)
  const items = value.items.map(parseItem)
  const ideas = value.ideas.map(parseIdea)
  const packingItems = value.packingItems.map(parsePacking)
  const gapClaims = value.gapClaims.map(parseClaim)
  const trips = value.trips.map(parseTrip)
  if (members.some((entry) => !entry) || items.some((entry) => !entry) || ideas.some((entry) => !entry)) return null
  if (packingItems.some((entry) => !entry) || gapClaims.some((entry) => !entry) || trips.some((entry) => !entry)) {
    return null
  }
  return {
    version: OFFLINE_TRIP_VERSION,
    savedAt: value.savedAt,
    tripId: value.tripId,
    viewerId: value.viewerId,
    trip,
    trips: trips as Trip[],
    members: members as TripMember[],
    items: items as TripItem[],
    ideas: ideas as IdeaRecord[],
    packingItems: packingItems as TripPackingItem[],
    gapClaims: gapClaims as OfflineGapClaim[],
  }
}

export function buildOfflineTripSnapshot(draft: OfflineTripDraft): OfflineTripSnapshot {
  const members = draft.members.map((member) => ({
    tripId: member.tripId,
    userId: member.userId,
    role: member.role,
    displayName: member.displayName,
    image: member.image ?? null,
    ...(typeof member.joinedAt === "number" ? { joinedAt: member.joinedAt } : {}),
  }))
  const snapshot: OfflineTripSnapshot = {
    version: OFFLINE_TRIP_VERSION,
    savedAt: draft.savedAt ?? Date.now(),
    tripId: draft.tripId,
    viewerId: draft.viewerId,
    trip: draft.trip,
    trips: draft.trips,
    members,
    items: draft.items,
    ideas: draft.ideas,
    packingItems: draft.packingItems,
    gapClaims: draft.gapClaims,
  }
  const parsed = parseOfflineTripSnapshot(stripSecrets(snapshot))
  if (!parsed) {
    throw new Error("Offline trip snapshot is incomplete.")
  }
  return parsed
}

export function formatOfflineSavedAt(savedAt: number): string {
  return new Date(savedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
}

export function offlineBannerText(savedAt: number): string {
  return `Offline — saved ${formatOfflineSavedAt(savedAt)}`
}

export function createMemoryOfflineTripStore(): OfflineTripStore {
  const rows = new Map<string, unknown>()
  let lastTripId: string | null = null
  return {
    async get(tripId) {
      return rows.get(tripId) ?? null
    },
    async put(tripId, value) {
      rows.set(tripId, value)
    },
    async deleteAll() {
      rows.clear()
      lastTripId = null
    },
    async getLastTripId() {
      return lastTripId
    },
    async setLastTripId(tripId) {
      lastTripId = tripId
    },
  }
}

function localKey(tripId: string) {
  return OFFLINE_LOCAL_PREFIX + tripId
}

function createLocalStorageStore(): OfflineTripStore {
  return {
    async get(tripId) {
      const raw = window.localStorage.getItem(localKey(tripId))
      if (!raw) return null
      try {
        return JSON.parse(raw) as unknown
      } catch {
        return null
      }
    },
    async put(tripId, value) {
      window.localStorage.setItem(localKey(tripId), JSON.stringify(value))
    },
    async deleteAll() {
      const keys: string[] = []
      for (let index = 0; index < window.localStorage.length; index += 1) {
        const key = window.localStorage.key(index)
        if (key?.startsWith(OFFLINE_LOCAL_PREFIX)) keys.push(key)
      }
      for (const key of keys) window.localStorage.removeItem(key)
      window.localStorage.removeItem(OFFLINE_LAST_TRIP_KEY)
    },
    async getLastTripId() {
      return window.localStorage.getItem(OFFLINE_LAST_TRIP_KEY)
    },
    async setLastTripId(tripId) {
      window.localStorage.setItem(OFFLINE_LAST_TRIP_KEY, tripId)
    },
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
        db.createObjectStore(OFFLINE_STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable"))
  })
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"))
  })
}

function createIndexedDbStore(): OfflineTripStore {
  const fallback = createLocalStorageStore()
  return {
    async get(tripId) {
      try {
        const db = await openOfflineDb()
        const value = await idbRequest(db.transaction(OFFLINE_STORE_NAME, "readonly").objectStore(OFFLINE_STORE_NAME).get(tripId))
        db.close()
        if (value !== undefined) return value
      } catch {
        return fallback.get(tripId)
      }
      return fallback.get(tripId)
    },
    async put(tripId, value) {
      try {
        const db = await openOfflineDb()
        await idbRequest(db.transaction(OFFLINE_STORE_NAME, "readwrite").objectStore(OFFLINE_STORE_NAME).put(value, tripId))
        db.close()
      } catch {
        await fallback.put(tripId, value)
      }
    },
    async deleteAll() {
      try {
        const db = await openOfflineDb()
        await idbRequest(db.transaction(OFFLINE_STORE_NAME, "readwrite").objectStore(OFFLINE_STORE_NAME).clear())
        db.close()
      } catch {
        await fallback.deleteAll()
        return
      }
      await fallback.deleteAll()
    },
    async getLastTripId() {
      return fallback.getLastTripId()
    },
    async setLastTripId(tripId) {
      await fallback.setLastTripId(tripId)
    },
  }
}

let browserStore: OfflineTripStore | null = null

export function getBrowserOfflineTripStore(): OfflineTripStore {
  if (typeof window === "undefined") return createMemoryOfflineTripStore()
  if (!browserStore) {
    browserStore = typeof indexedDB === "undefined" ? createLocalStorageStore() : createIndexedDbStore()
  }
  return browserStore
}

export async function saveTripSnapshot(draft: OfflineTripDraft, store = getBrowserOfflineTripStore()) {
  const snapshot = buildOfflineTripSnapshot(draft)
  await store.put(snapshot.tripId, snapshot)
  await store.setLastTripId(snapshot.tripId)
  return snapshot
}

export async function readTripSnapshot(tripId: string, store = getBrowserOfflineTripStore()) {
  return parseOfflineTripSnapshot(await store.get(tripId))
}

export async function readLastTripSnapshot(store = getBrowserOfflineTripStore()) {
  const tripId = await store.getLastTripId()
  if (!tripId) return null
  const snapshot = await readTripSnapshot(tripId, store)
  if (!snapshot) {
    await store.deleteAll()
    return null
  }
  return snapshot
}

export async function clearTripSnapshots(store = getBrowserOfflineTripStore()) {
  await store.deleteAll()
}
