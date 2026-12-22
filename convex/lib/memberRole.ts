import { v } from "convex/values"

export const storedRoleValidator = v.union(
  v.literal("owner"),
  v.literal("editor"),
  v.literal("partner"),
  v.literal("viewer"),
)

export const publicRoleValidator = v.union(
  v.literal("owner"),
  v.literal("partner"),
  v.literal("viewer"),
)

export type StoredRole = "owner" | "editor" | "partner" | "viewer"
export type PublicRole = "owner" | "partner" | "viewer"

export function publicRole(stored: string | undefined | null): PublicRole {
  if (stored === "owner") {
    return "owner"
  }
  if (stored === "viewer") {
    return "viewer"
  }
  return "partner"
}

export function isOwnerRole(stored: string | undefined | null): boolean {
  return stored === "owner"
}

export function isWriterRole(stored: string | undefined | null): boolean {
  return publicRole(stored) !== "viewer"
}

export function canManageMembers(stored: string | undefined | null): boolean {
  const role = publicRole(stored)
  return role === "owner" || role === "partner"
}

export function parsePublicRole(value: unknown): PublicRole | null {
  if (value === "owner" || value === "partner" || value === "viewer") {
    return value
  }
  return null
}

export function ownerCount(members: ReadonlyArray<{ role?: string | null }>): number {
  return members.filter((member) => isOwnerRole(member.role)).length
}

export function inviteJoinPath(code: string): string {
  return `/?join=${code}`
}

export function inviteUrlFor(code: string, siteUrl: string | undefined): string | undefined {
  const base = siteUrl?.trim().replace(/\/$/, "")
  if (!base) {
    return undefined
  }
  return `${base}${inviteJoinPath(code)}`
}
