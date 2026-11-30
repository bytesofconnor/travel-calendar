"use client"

import { Check } from "lucide-react"

import { Avatar } from "@/components/avatar"
import {
  attendanceLabel,
  attendanceSummary,
  faceInitials,
  resolveAttendance,
  toggleMember,
} from "@/lib/attendees"

export type AttendeeMember = {
  userId: string
  displayName: string
  image?: string | null
  joinedAt?: number
}

const CARD_FACES = 6

function peopleOn(attendeeIds: readonly string[] | undefined, members: readonly AttendeeMember[]): AttendeeMember[] {
  const attendance = resolveAttendance(
    attendeeIds,
    members.map((member) => member.userId),
  )
  return attendance.includedIds.flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member ? [member] : []
  })
}

export function visibleFaceLabel(
  attendeeIds: readonly string[] | undefined,
  members: readonly AttendeeMember[],
): string {
  if (!whoLine(attendeeIds, members)) return ""
  const attendance = resolveAttendance(
    attendeeIds,
    members.map((member) => member.userId),
  )
  const people = attendance.includedIds.flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member ? [member] : []
  })
  const shown = people.slice(0, 5)
  const extra = people.length - shown.length
  const parts = shown.map((member) => faceInitials(member.displayName))
  if (extra > 0) parts.push(`+${extra}`)
  return parts.join(" ")
}

export function whoLine(attendeeIds: readonly string[] | undefined, members: readonly AttendeeMember[]): string {
  if (members.length === 0) return ""
  const attendance = resolveAttendance(
    attendeeIds,
    members.map((member) => member.userId),
  )
  if (attendance.everyone) return ""
  const names = attendance.includedIds.flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member ? [member.displayName] : []
  })
  return names.length > 0 ? attendanceLabel(names, false) : ""
}

export function AttendeeStack({
  attendeeIds,
  members,
  inline = false,
}: {
  attendeeIds?: readonly string[]
  members: readonly AttendeeMember[]
  inline?: boolean
}) {
  const people = peopleOn(attendeeIds, members)
  if (people.length === 0) return null
  const shown = people.slice(0, CARD_FACES)
  const extra = people.length - shown.length

  return (
    <span className={inline ? "plan-faces plan-faces--inline" : "plan-faces"} aria-hidden="true">
      <span className="plan-faces__row">
        {shown.map((member, index) => (
          <span key={member.userId} className="relative inline-flex" style={{ marginLeft: index === 0 ? 0 : -6, zIndex: index + 1 }}>
            <Avatar person={member} roster={members} size="card" />
          </span>
        ))}
      </span>
      {extra > 0 ? (
        <span className="plan-faces__extra">
          +{extra}
          {"\u200B"}
        </span>
      ) : null}
    </span>
  )
}

export function AttendeeToggles({
  members,
  attendeeIds,
  onChange,
}: {
  members: readonly AttendeeMember[]
  attendeeIds?: readonly string[]
  onChange: (next: string[] | undefined) => void
}) {
  if (members.length === 0) return null
  const memberIds = members.map((member) => member.userId)
  const attendance = resolveAttendance(attendeeIds, memberIds)
  const summary = attendanceSummary(members, attendeeIds)

  return (
    <div role="group" aria-labelledby="plan-who-label" aria-describedby="plan-who-hint" data-who="in" className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p id="plan-who-label" className="text-sm font-semibold leading-tight text-foreground">
          Who&apos;s in
        </p>
        <p id="plan-who-status" aria-live="polite" className="text-sm font-semibold leading-tight text-foreground">
          {summary}
        </p>
      </div>
      <p id="plan-who-hint" className="text-sm font-medium leading-tight text-foreground">
        Tap a face to leave someone out
      </p>
      <div className="flex min-w-0 flex-wrap gap-1">
        {members.map((member) => {
          const included = attendance.includedIds.includes(member.userId)
          const given = member.displayName.trim().split(/\s+/)[0] || member.displayName
          return (
            <button
              key={member.userId}
              type="button"
              aria-pressed={included}
              aria-label={`${given}, ${included ? "included" : "not included"}, toggle`}
              data-included={included ? "true" : "false"}
              onClick={() => onChange(toggleMember(attendeeIds, memberIds, member.userId))}
              className="who-face"
            >
              <span className="who-face__portrait">
                <Avatar person={member} roster={members} size="toggle" />
                <span className={`who-face__mark ${included ? "who-face__mark--in" : "who-face__mark--out"}`}>
                  {included ? <Check className="size-[10px]" strokeWidth={3} aria-hidden="true" /> : null}
                </span>
              </span>
              <span className="who-face__name">{given}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
