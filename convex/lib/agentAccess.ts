import { v } from "convex/values"

import type { Id } from "../_generated/dataModel"

export const agentScopeValidator = v.union(
  v.literal("read"),
  v.literal("propose"),
  v.literal("confirm"),
)

export type AgentScope = "read" | "propose" | "confirm"

export type AgentAccess = {
  scopes: AgentScope[]
  grantTripId?: Id<"trips"> | string
}

export const agentAccessValidator = {
  scopes: v.array(agentScopeValidator),
  grantTripId: v.optional(v.id("trips")),
}

export const DEFAULT_GRANT_SCOPES: AgentScope[] = ["read", "propose"]

export function personalScopes(confirmEnabled: boolean): AgentScope[] {
  return confirmEnabled ? ["read", "propose", "confirm"] : ["read", "propose"]
}

export function hasScope(scopes: readonly string[], scope: AgentScope): boolean {
  return scopes.includes(scope)
}

export function confirmEnabledFromScopes(scopes: readonly string[]): boolean {
  return hasScope(scopes, "confirm")
}

export function grantAllowsTrip(grantTripId: string | undefined, tripId: string): boolean {
  return grantTripId === undefined || grantTripId === tripId
}

export function scopesWithConfirm(scopes: readonly AgentScope[], confirm: boolean): AgentScope[] {
  const next: AgentScope[] = scopes.filter((scope) => scope !== "confirm")
  if (!next.includes("read")) {
    next.unshift("read")
  }
  if (!next.includes("propose")) {
    next.push("propose")
  }
  if (confirm) {
    next.push("confirm")
  }
  return next
}

export function parseAgentScopes(value: unknown): AgentScope[] | null {
  if (!Array.isArray(value)) {
    return null
  }
  const scopes: AgentScope[] = []
  for (const entry of value) {
    if (entry !== "read" && entry !== "propose" && entry !== "confirm") {
      return null
    }
    if (!scopes.includes(entry)) {
      scopes.push(entry)
    }
  }
  return scopes
}
