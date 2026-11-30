"use client"

import { faceInitials } from "@/lib/attendees"
import { hueFor, type HueMember } from "@/lib/person-hue"

export type AvatarPerson = {
  userId: string
  displayName: string
  image?: string | null
}

export type AvatarSize = "header" | "card" | "detail" | "toggle" | "claim"

const SAFE_HTTPS = /^https:\/\/[^\s"'()\\]+$/
const SAFE_PATH = /^\/(?!\/)[A-Za-z0-9/_.-]+$/

export function portraitUrl(image: string | null | undefined): string | null {
  if (!image) return null
  if (SAFE_HTTPS.test(image) || SAFE_PATH.test(image)) return image
  return null
}

export function Avatar({
  person,
  roster,
  size,
}: {
  person: AvatarPerson
  roster: readonly HueMember[]
  size: AvatarSize
}) {
  const photo = portraitUrl(person.image)
  return (
    <span
      aria-hidden="true"
      data-avatar=""
      data-person={person.userId}
      data-hue={hueFor(person.userId, roster)}
      data-size={size}
      data-initials={photo ? undefined : faceInitials(person.displayName)}
      className="avatar"
    >
      {photo ? <span className="avatar__photo" style={{ backgroundImage: `url("${photo.replaceAll('"', "")}")` }} /> : null}
    </span>
  )
}
