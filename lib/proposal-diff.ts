import { formatPlanSpan } from "./format-dates.ts"
import { displayLink } from "./links.ts"
import { formatClock } from "./plan-when.ts"

export type ProposalKind =
  | "plan_add"
  | "plan_update"
  | "plan_remove"
  | "trip_add"
  | "trip_update"
  | "trip_archive"

export type ProposalSnapshot = {
  title?: string
  name?: string
  startDate?: string
  endDate?: string
  startTime?: string
  endTime?: string
  location?: string
  locationTo?: string
  linkUrl?: string
  linkLabel?: string
  notes?: string
  attendees?: string[]
}

export type ProposalDiffField = {
  key: "title" | "when" | "place" | "link" | "attendees" | "notes" | "trip"
  label: string
  before: string
  after: string
}

const FIELD_LABEL: Record<ProposalDiffField["key"], string> = {
  title: "Title",
  when: "When",
  place: "Place",
  link: "Link",
  attendees: "Who's in",
  notes: "Notes",
  trip: "Trip",
}

const PLAN_UPDATE_KEYS = ["title", "when", "place", "link", "attendees", "notes"] as const
const PLAN_CARD_KEYS = ["title", "when", "place", "link", "attendees", "notes"] as const
const TRIP_CARD_KEYS = ["trip", "when"] as const

function clean(value: string | undefined): string {
  return value?.trim() ?? ""
}

export function proposalKind(
  target: "trip" | "item",
  op: "add" | "update" | "remove" | "archive",
): ProposalKind {
  if (target === "trip" && op === "add") return "trip_add"
  if (target === "trip" && op === "update") return "trip_update"
  if (target === "trip") return "trip_archive"
  if (op === "add") return "plan_add"
  if (op === "update") return "plan_update"
  return "plan_remove"
}

export function displayWhen(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  const start = clean(snapshot.startDate)
  const end = clean(snapshot.endDate) || start
  const startClock = formatClock(snapshot.startTime)
  const endClock = formatClock(snapshot.endTime)
  const time = startClock && endClock ? `${startClock} to ${endClock}` : (startClock ?? endClock ?? "")
  if (!start) return time
  const span = formatPlanSpan(start, end)
  return time ? `${span} · ${time}` : span
}

export function displayPlace(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  const from = clean(snapshot.location)
  const to = clean(snapshot.locationTo)
  if (from && to) return `${from} to ${to}`
  return from || to
}

export function displayProposalLink(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  const url = clean(snapshot.linkUrl)
  const label = clean(snapshot.linkLabel)
  if (url) {
    const shown = displayLink(url, label)
    return shown?.text ?? (label || url)
  }
  return label
}

export function displayAttendees(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  const names = (snapshot.attendees ?? []).map((name) => name.trim()).filter(Boolean)
  if (names.length === 0) return snapshot.title || snapshot.startDate || snapshot.location ? "Everyone" : ""
  return names.join(", ")
}

export function displayNotes(snapshot: ProposalSnapshot | null): string {
  return snapshot ? clean(snapshot.notes) : ""
}

export function displayTitle(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  return clean(snapshot.title) || clean(snapshot.name)
}

export function displayTrip(snapshot: ProposalSnapshot | null): string {
  if (!snapshot) return ""
  const name = clean(snapshot.name) || clean(snapshot.title)
  const when = displayWhen({ startDate: snapshot.startDate, endDate: snapshot.endDate })
  if (name && when) return `${name} · ${when}`
  return name || when
}

function displayField(key: ProposalDiffField["key"], snapshot: ProposalSnapshot | null): string {
  if (key === "title") return displayTitle(snapshot)
  if (key === "when") return displayWhen(snapshot)
  if (key === "place") return displayPlace(snapshot)
  if (key === "link") return displayProposalLink(snapshot)
  if (key === "attendees") return displayAttendees(snapshot)
  if (key === "notes") return displayNotes(snapshot)
  return displayTrip(snapshot)
}

function field(key: ProposalDiffField["key"], before: string, after: string): ProposalDiffField {
  return { key, label: FIELD_LABEL[key], before, after }
}

export function proposalDiff(input: {
  kind: ProposalKind
  before: ProposalSnapshot | null
  after: ProposalSnapshot | null
}): ProposalDiffField[] {
  if (input.kind === "plan_update") {
    const diffs: ProposalDiffField[] = []
    for (const key of PLAN_UPDATE_KEYS) {
      const before = displayField(key, input.before)
      const after = displayField(key, input.after)
      if (before === after) continue
      diffs.push(field(key, before, after))
    }
    return diffs
  }

  const source = input.kind === "plan_remove" || input.kind === "trip_archive" ? (input.after ?? input.before) : input.after
  const keys = input.kind.startsWith("trip") ? TRIP_CARD_KEYS : PLAN_CARD_KEYS
  const diffs: ProposalDiffField[] = []
  for (const key of keys) {
    const after = displayField(key, source)
    if (!after) continue
    diffs.push(field(key, "", after))
  }
  return diffs
}

export function proposalListDate(input: {
  kind: ProposalKind
  before: ProposalSnapshot | null
  after: ProposalSnapshot | null
}): string | null {
  if (input.kind.startsWith("trip")) return null
  if (input.kind === "plan_add") return clean(input.after?.startDate) || null
  return clean(input.before?.startDate) || clean(input.after?.startDate) || null
}
