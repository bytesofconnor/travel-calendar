import { resolveAttendance } from "./attendees.ts"

export type Audience = "mine" | "everyone"

const KEY = "tc-audience:"

export function includesViewer(
  attendeeIds: readonly string[] | undefined,
  userId: string | null | undefined,
  memberIds: readonly string[],
): boolean {
  if (!userId || !memberIds.includes(userId)) return true
  const attendance = resolveAttendance(attendeeIds, memberIds)
  return attendance.everyone || attendance.includedIds.includes(userId)
}

export function plansForAudience<T extends { attendeeIds?: readonly string[] | undefined }>(
  items: readonly T[],
  audience: Audience,
  userId: string | null | undefined,
  memberIds: readonly string[],
): T[] {
  if (audience === "everyone") return [...items]
  return items.filter((item) => includesViewer(item.attendeeIds, userId, memberIds))
}

export function hiddenFromViewer<T extends { attendeeIds?: readonly string[] | undefined }>(
  items: readonly T[],
  userId: string | null | undefined,
  memberIds: readonly string[],
): number {
  if (!userId || !memberIds.includes(userId)) return 0
  return items.filter((item) => !includesViewer(item.attendeeIds, userId, memberIds)).length
}

export function othersLabel(count: number): string {
  const noun = count === 1 ? "plan" : "plans"
  return `${count} ${noun} hidden (only for others)`
}

export function othersShowName(count: number): string {
  const noun = count === 1 ? "plan" : "plans"
  const verb = count === 1 ? "includes" : "include"
  return `Show ${count} ${noun} that only ${verb} others`
}

export function readAudience(tripId: string): Audience {
  if (typeof window === "undefined") return "mine"
  try {
    return window.localStorage.getItem(KEY + tripId) === "everyone" ? "everyone" : "mine"
  } catch {
    return "mine"
  }
}

export function writeAudience(tripId: string, audience: Audience) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(KEY + tripId, audience)
  } catch {
    /* private mode */
  }
}
