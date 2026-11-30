export type Attendance = {
  everyone: boolean
  includedIds: string[]
}

function unique<T extends string>(ids: readonly T[]): T[] {
  const seen = new Set<T>()
  const list: T[] = []
  for (const id of ids) {
    if (seen.has(id)) continue
    seen.add(id)
    list.push(id)
  }
  return list
}

export function resolveAttendance<T extends string>(
  stored: readonly T[] | undefined,
  memberIds: readonly T[],
): { everyone: boolean; includedIds: T[] } {
  const members = unique(memberIds)
  if (!stored || stored.length === 0) {
    return { everyone: true, includedIds: members }
  }
  const allowed = new Set(stored)
  const included = members.filter((id) => allowed.has(id))
  if (included.length === 0 || included.length === members.length) {
    return { everyone: true, includedIds: members }
  }
  return { everyone: false, includedIds: included }
}

export function storedAttendeeIds<T extends string>(
  requested: readonly T[] | undefined,
  memberIds: readonly T[],
): T[] | undefined {
  const attendance = resolveAttendance(requested, memberIds)
  return attendance.everyone ? undefined : attendance.includedIds
}

export function toggleMember<T extends string>(
  stored: readonly T[] | undefined,
  memberIds: readonly T[],
  memberId: T,
): T[] | undefined {
  const members = unique(memberIds)
  if (!members.includes(memberId)) return storedAttendeeIds(stored, members)
  const current = resolveAttendance(stored, members)
  if (current.includedIds.includes(memberId) && current.includedIds.length === 1) {
    return current.includedIds
  }
  const next = current.includedIds.includes(memberId)
    ? current.includedIds.filter((id) => id !== memberId)
    : [...current.includedIds, memberId]
  return storedAttendeeIds(next, members)
}

function givenName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts[0] || "Someone"
}

export function attendanceSummary(
  members: readonly { userId: string; displayName: string }[],
  stored: readonly string[] | undefined,
): string {
  const attendance = resolveAttendance(
    stored,
    members.map((member) => member.userId),
  )
  if (attendance.everyone) return "Everyone"
  const out = members
    .filter((member) => !attendance.includedIds.includes(member.userId))
    .map((member) => givenName(member.displayName))
  const count = `${attendance.includedIds.length} of ${members.length}`
  if (out.length === 0) return count
  return `${count} · not ${nameList(out)}`
}

function nameList(names: readonly string[]): string {
  if (names.length === 1) return names[0] ?? ""
  if (names.length === 2) return `${names[0]} or ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, or ${names[names.length - 1]}`
}

export function goingLine(
  stored: readonly string[] | undefined,
  members: readonly { userId: string; displayName: string }[],
): string {
  if (members.length === 0) return ""
  const attendance = resolveAttendance(
    stored,
    members.map((member) => member.userId),
  )
  const names = attendance.includedIds.flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member?.displayName ? [member.displayName] : []
  })
  if (names.length === 0) return ""
  return `Going: ${attendanceLabel(names, false)}`
}

export function attendanceLabel(names: readonly string[], everyone: boolean): string {
  if (everyone || names.length === 0) return "Everyone"
  if (names.length === 1) return names[0] ?? "Everyone"
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}

export function faceInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  const first = parts[0] ?? ""
  if (parts.length === 1) return first.charAt(0).toUpperCase() || "?"
  const second = parts[1] ?? ""
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase()
}
