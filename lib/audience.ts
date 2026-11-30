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
  if (count === 1) return "1 more for others"
  return `${count} more for others`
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
