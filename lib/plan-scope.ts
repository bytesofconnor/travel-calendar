import type { Audience } from "./audience.ts"

export type PlanScope = { kind: "mine" } | { kind: "everyone" } | { kind: "person"; userId: string }

export function planScope(
  audience: Audience,
  personId: string | null | undefined,
  viewerId: string | null | undefined,
): PlanScope {
  if (personId && viewerId && personId === viewerId) return { kind: "mine" }
  if (personId) return { kind: "person", userId: personId }
  return audience === "everyone" ? { kind: "everyone" } : { kind: "mine" }
}

export function chooseFace(current: PlanScope, userId: string, viewerId: string | null | undefined): PlanScope {
  if (viewerId && userId === viewerId) return { kind: "mine" }
  if (current.kind === "person" && current.userId === userId) return { kind: "everyone" }
  return { kind: "person", userId }
}

export function selectedUser(scope: PlanScope, viewerId: string | null | undefined): string | null {
  if (scope.kind === "everyone") return null
  if (scope.kind === "mine") return viewerId ?? null
  return scope.userId
}

export function scopeAudience(scope: PlanScope): Audience | null {
  if (scope.kind === "person") return null
  return scope.kind
}
