import { resolveAttendance } from "../../lib/attendees.ts"
import { resolvePlanType } from "../../lib/plan-form.ts"

export const MEMORY_ORIGIN = "https://jauntcal.app"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export type MemoryKind = "stay" | "travel" | "activity" | "note" | "idea" | "trip_note"
export type MemoryExportFormat = "json" | "text" | "ical"
export type IdeaStatus = "open" | "placed"

export type MemoryPerson = {
  userId: string
  displayName: string
}

export type MemoryMember = MemoryPerson & {
  role: "owner" | "partner" | "viewer"
}

export type MemoryPlan = {
  id: string
  tripId: string
  title: string
  notes?: string
  linkLabel?: string
  linkUrl?: string
  startDate: string
  endDate: string
  location: string
  locationTo?: string
  planType?: "stay" | "flight" | "place" | "note"
  travelMode?: string
  address?: string
  startTime?: string
  endTime?: string
  startTimeZone?: string
  endTimeZone?: string
  proposedBy?: string
  confirmedBy?: string
  createdBy: string
  attendeeIds?: string[]
}

export type MemoryIdea = {
  id: string
  tripId: string
  text: string
  linkUrl?: string
  suggestedBy: string
  goUserIds: string[]
  status: IdeaStatus
  suggestedDate?: string
}

export type MemoryNote = {
  id: string
  tripId: string
  content: string
  updatedBy?: string
}

export type MemoryTrip = {
  id: string
  name: string
  startDate: string
  endDate: string
  archivedAt?: number
}

export type MemorySource = {
  trip: MemoryTrip
  members: MemoryMember[]
  plans: MemoryPlan[]
  ideas: MemoryIdea[]
  note: MemoryNote | null
  packingItems: Array<{
    id: string
    label: string
    isChecked: boolean
    planId?: string
    assigneeUserId?: string
  }>
  gapClaims: Array<{
    gapId: string
    userId: string
    displayName: string
    claimedAt: number
  }>
}

export type MemoryMatch = {
  id: string
  tripId: string
  kind: MemoryKind
  title: string
  notes?: string
  startDate?: string
  endDate?: string
  startTime?: string
  endTime?: string
  place?: string
  placeTo?: string
  linkLabel?: string
  linkUrl?: string
  proposedBy?: MemoryPerson
  confirmedBy?: MemoryPerson
  attendees?: MemoryPerson[]
  status?: IdeaStatus
  glance_url: string
}

export type MemorySearchQuery = {
  tripId: string
  q?: string
  startDate?: string
  endDate?: string
  kind?: MemoryKind
  status?: IdeaStatus
  person?: string
}

export type MemoryExportQuery = {
  tripId: string
  format: MemoryExportFormat
}

export type MemoryExport = {
  tripId: string
  format: MemoryExportFormat
  memory: {
    trip: MemoryTrip
    members: MemoryMember[]
    plans: MemoryMatch[]
    ideas: MemoryMatch[]
    note: MemoryMatch | null
    packingItems: MemorySource["packingItems"]
    gapClaims: MemorySource["gapClaims"]
  }
  text: string
  ical: string
}

const KINDS = new Set<MemoryKind>(["stay", "travel", "activity", "note", "idea", "trip_note"])
const KIND_ALIASES: Record<string, MemoryKind> = {
  stay: "stay",
  stays: "stay",
  travel: "travel",
  flight: "travel",
  flights: "travel",
  activity: "activity",
  activities: "activity",
  place: "activity",
  places: "activity",
  note: "note",
  notes: "note",
  idea: "idea",
  ideas: "idea",
  trip_note: "trip_note",
}

export function planGlanceUrl(tripId: string, planId: string): string {
  return `${MEMORY_ORIGIN}/?trip=${encodeURIComponent(tripId)}&plan=${encodeURIComponent(planId)}`
}

export function tripGlanceUrl(tripId: string): string {
  return `${MEMORY_ORIGIN}/?trip=${encodeURIComponent(tripId)}`
}

export function parseMemorySearchQuery(params: {
  tripId?: string | null
  q?: string | null
  startDate?: string | null
  endDate?: string | null
  kind?: string | null
  status?: string | null
  person?: string | null
}): { ok: true; query: MemorySearchQuery } | { ok: false; error: "tripId required" | "Invalid search." } {
  const tripId = params.tripId?.trim() || ""
  if (!tripId) {
    return { ok: false, error: "tripId required" }
  }
  const startDate = params.startDate?.trim() || undefined
  const endDate = params.endDate?.trim() || undefined
  if ((startDate && !ISO_DATE.test(startDate)) || (endDate && !ISO_DATE.test(endDate))) {
    return { ok: false, error: "Invalid search." }
  }
  if (startDate && endDate && startDate > endDate) {
    return { ok: false, error: "Invalid search." }
  }
  const kindRaw = params.kind?.trim().toLowerCase() || undefined
  const kind = kindRaw ? KIND_ALIASES[kindRaw] : undefined
  if (kindRaw && (!kind || !KINDS.has(kind))) {
    return { ok: false, error: "Invalid search." }
  }
  const statusRaw = params.status?.trim().toLowerCase() || undefined
  if (statusRaw && statusRaw !== "open" && statusRaw !== "placed") {
    return { ok: false, error: "Invalid search." }
  }
  return {
    ok: true,
    query: {
      tripId,
      q: params.q?.trim() || undefined,
      startDate,
      endDate,
      kind,
      status: statusRaw === "open" || statusRaw === "placed" ? statusRaw : undefined,
      person: params.person?.trim() || undefined,
    },
  }
}

export function parseMemoryExportQuery(params: {
  tripId?: string | null
  format?: string | null
}): { ok: true; query: MemoryExportQuery } | { ok: false; error: "tripId required" | "Invalid export." } {
  const tripId = params.tripId?.trim() || ""
  if (!tripId) {
    return { ok: false, error: "tripId required" }
  }
  const formatRaw = params.format?.trim().toLowerCase() || "json"
  if (formatRaw !== "json" && formatRaw !== "text" && formatRaw !== "ical") {
    return { ok: false, error: "Invalid export." }
  }
  return { ok: true, query: { tripId, format: formatRaw } }
}

export function memoryKindForPlan(plan: MemoryPlan): Exclude<MemoryKind, "idea" | "trip_note"> {
  if (plan.travelMode && plan.travelMode !== "flight") {
    return "travel"
  }
  const stored = resolvePlanType({
    planType: plan.planType,
    travelMode: plan.travelMode as "flight" | "train" | "bus" | "shuttle" | "taxi" | "walk" | undefined,
    title: plan.title,
    notes: plan.notes,
    location: plan.location,
    locationTo: plan.locationTo,
    startDate: plan.startDate,
    endDate: plan.endDate,
  })
  if (stored === "stay") return "stay"
  if (stored === "note") return "note"
  if (stored === "flight") return "travel"
  return "activity"
}

function fold(value: string): string {
  return value.toLocaleLowerCase()
}

function personOf(members: readonly MemoryMember[], userId: string | undefined): MemoryPerson | undefined {
  if (!userId) return undefined
  const member = members.find((entry) => entry.userId === userId)
  return { userId, displayName: member?.displayName ?? "" }
}

function peopleOf(members: readonly MemoryMember[], userIds: readonly string[]): MemoryPerson[] {
  return userIds.map((userId) => personOf(members, userId) ?? { userId, displayName: "" })
}

function planAttendees(plan: MemoryPlan, members: readonly MemoryMember[]): MemoryPerson[] {
  const attendance = resolveAttendance(
    plan.attendeeIds,
    members.map((member) => member.userId),
  )
  return peopleOf(members, attendance.includedIds)
}

function overlaps(start: string, end: string, rangeStart?: string, rangeEnd?: string): boolean {
  if (rangeStart && end < rangeStart) return false
  if (rangeEnd && start > rangeEnd) return false
  return true
}

function textHit(haystacks: Array<string | undefined>, q: string | undefined): boolean {
  if (!q) return true
  const needle = fold(q)
  return haystacks.some((value) => value !== undefined && fold(value).includes(needle))
}

function personHit(people: readonly MemoryPerson[], person: string | undefined): boolean {
  if (!person) return true
  const needle = fold(person)
  return people.some((entry) => entry.userId === person || fold(entry.displayName) === needle)
}

function planMatch(plan: MemoryPlan, members: readonly MemoryMember[]): MemoryMatch {
  const attendees = planAttendees(plan, members)
  return {
    id: plan.id,
    tripId: plan.tripId,
    kind: memoryKindForPlan(plan),
    title: plan.title,
    ...(plan.notes ? { notes: plan.notes } : {}),
    startDate: plan.startDate,
    endDate: plan.endDate,
    ...(plan.startTime ? { startTime: plan.startTime } : {}),
    ...(plan.endTime ? { endTime: plan.endTime } : {}),
    place: plan.location,
    ...(plan.locationTo ? { placeTo: plan.locationTo } : {}),
    ...(plan.linkLabel ? { linkLabel: plan.linkLabel } : {}),
    ...(plan.linkUrl ? { linkUrl: plan.linkUrl } : {}),
    proposedBy: personOf(members, plan.proposedBy ?? plan.createdBy),
    ...(personOf(members, plan.confirmedBy) ? { confirmedBy: personOf(members, plan.confirmedBy) } : {}),
    attendees,
    glance_url: planGlanceUrl(plan.tripId, plan.id),
  }
}

function ideaMatch(idea: MemoryIdea, members: readonly MemoryMember[]): MemoryMatch {
  return {
    id: idea.id,
    tripId: idea.tripId,
    kind: "idea",
    title: idea.text,
    ...(idea.suggestedDate ? { startDate: idea.suggestedDate, endDate: idea.suggestedDate } : {}),
    ...(idea.linkUrl ? { linkUrl: idea.linkUrl } : {}),
    proposedBy: personOf(members, idea.suggestedBy),
    attendees: peopleOf(members, idea.goUserIds),
    status: idea.status,
    glance_url: tripGlanceUrl(idea.tripId),
  }
}

function noteMatch(note: MemoryNote, members: readonly MemoryMember[]): MemoryMatch {
  return {
    id: note.id,
    tripId: note.tripId,
    kind: "trip_note",
    title: "Trip note",
    notes: note.content,
    ...(personOf(members, note.updatedBy) ? { proposedBy: personOf(members, note.updatedBy) } : {}),
    glance_url: tripGlanceUrl(note.tripId),
  }
}

function kindAllowed(kind: MemoryKind, filter: MemoryKind | undefined): boolean {
  if (!filter) return true
  if (filter === "note") return kind === "note" || kind === "trip_note"
  return kind === filter
}

export function searchTripMemory(source: MemorySource, query: MemorySearchQuery): MemoryMatch[] {
  const matches: MemoryMatch[] = []
  if (!query.status) {
    for (const plan of source.plans) {
      const match = planMatch(plan, source.members)
      if (!kindAllowed(match.kind, query.kind)) continue
      if (!overlaps(plan.startDate, plan.endDate, query.startDate, query.endDate)) continue
      if (!textHit([plan.title, plan.notes, plan.location, plan.locationTo, plan.address, plan.linkLabel, plan.linkUrl], query.q)) {
        continue
      }
      if (!personHit(match.attendees ?? [], query.person)) continue
      matches.push(match)
    }
    if (source.note && source.note.content.trim()) {
      const match = noteMatch(source.note, source.members)
      const notePeople = match.proposedBy ? [match.proposedBy] : source.members
      if (
        kindAllowed(match.kind, query.kind) &&
        !query.startDate &&
        !query.endDate &&
        textHit([source.note.content], query.q) &&
        personHit(notePeople, query.person)
      ) {
        matches.push(match)
      }
    }
  }
  for (const idea of source.ideas) {
    const match = ideaMatch(idea, source.members)
    if (!kindAllowed(match.kind, query.kind)) continue
    if (query.status && idea.status !== query.status) continue
    if (query.startDate || query.endDate) {
      if (!idea.suggestedDate || !overlaps(idea.suggestedDate, idea.suggestedDate, query.startDate, query.endDate)) {
        continue
      }
    }
    if (!textHit([idea.text, idea.linkUrl], query.q)) continue
    const ideaPeople = [
      ...(match.proposedBy ? [match.proposedBy] : []),
      ...(match.attendees ?? []),
    ]
    if (!personHit(ideaPeople, query.person)) continue
    matches.push(match)
  }
  return matches
}

function escapeIcal(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,")
}

function compactDate(iso: string): string {
  return iso.replaceAll("-", "")
}

function nextDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

export function memoryIcal(source: MemorySource): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jaunt Calendar//jauntcal.app//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcal(source.trip.name)}`,
  ]
  for (const plan of source.plans) {
    const end = plan.endDate > plan.startDate ? plan.endDate : nextDate(plan.startDate)
    lines.push(
      "BEGIN:VEVENT",
      `UID:${plan.id}@travelcalendar.space`,
      `SUMMARY:${escapeIcal(plan.title)}`,
      `DTSTART;VALUE=DATE:${compactDate(plan.startDate)}`,
      `DTEND;VALUE=DATE:${compactDate(end)}`,
    )
    if (plan.location.trim()) {
      lines.push(`LOCATION:${escapeIcal(plan.location)}`)
    }
    const description = [plan.notes, plan.linkUrl, planGlanceUrl(plan.tripId, plan.id)].filter(Boolean).join("\n")
    if (description) {
      lines.push(`DESCRIPTION:${escapeIcal(description)}`)
    }
    lines.push("END:VEVENT")
  }
  lines.push("END:VCALENDAR")
  return `${lines.join("\r\n")}\r\n`
}

function lineForMatch(match: MemoryMatch): string {
  const when = match.startDate
    ? match.endDate && match.endDate !== match.startDate
      ? `${match.startDate} to ${match.endDate}`
      : match.startDate
    : ""
  const time = [match.startTime, match.endTime].filter(Boolean).join(" to ")
  const place = [match.place, match.placeTo].filter(Boolean).join(" to ")
  const who = match.proposedBy?.displayName ? `proposed by ${match.proposedBy.displayName}` : ""
  const confirmed = match.confirmedBy?.displayName ? `confirmed by ${match.confirmedBy.displayName}` : ""
  return ["-", match.kind, match.title, when, time, place, who, confirmed].filter(Boolean).join(" · ")
}

function memoryTextFromExport(source: MemorySource, exported: Omit<MemoryExport, "text" | "ical">): string {
  const lines = [
    source.trip.name,
    `${source.trip.startDate} to ${source.trip.endDate}`,
    `Members: ${source.members.map((member) => `${member.displayName} (${member.role})`).join(", ")}`,
    "",
    "Plans",
    ...exported.memory.plans.map(lineForMatch),
  ]
  if (exported.memory.ideas.length > 0) {
    lines.push("", "Ideas", ...exported.memory.ideas.map(lineForMatch))
  }
  if (exported.memory.note) {
    lines.push("", "Trip note", exported.memory.note.notes ?? "")
  }
  if (source.packingItems.length > 0) {
    lines.push("", "Must-haves", ...source.packingItems.map((item) => `- ${item.label}${item.isChecked ? " (got it)" : ""}`))
  }
  return `${lines.join("\n")}\n`
}

export function exportTripMemory(source: MemorySource, query: MemoryExportQuery): MemoryExport {
  const exported = {
    tripId: source.trip.id,
    format: query.format,
    memory: {
      trip: source.trip,
      members: source.members,
      plans: source.plans.map((plan) => planMatch(plan, source.members)),
      ideas: source.ideas.map((idea) => ideaMatch(idea, source.members)),
      note: source.note && source.note.content.trim() ? noteMatch(source.note, source.members) : null,
      packingItems: source.packingItems,
      gapClaims: source.gapClaims,
    },
  }
  return {
    ...exported,
    text: memoryTextFromExport(source, exported),
    ical: memoryIcal(source),
  }
}
