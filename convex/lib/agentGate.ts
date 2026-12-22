import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { getMembership } from "./auth"
import {
  grantAllowsTrip,
  hasScope,
  type AgentAccess,
  type AgentScope,
} from "./agentAccess"
import { canManageMembers, isOwnerRole, isWriterRole } from "./memberRole"

type Ctx = QueryCtx | MutationCtx

export type AgentGateError =
  | "read_scope"
  | "propose_scope"
  | "trip_not_found"
  | "not_writer"
  | "forbidden"
  | "not_owner"

export async function gateAgentTrip(
  ctx: Ctx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  access: AgentAccess,
  need: AgentScope,
  extra?: "writer" | "manage" | "owner",
): Promise<{ ok: true; membership: Doc<"tripMembers"> } | { ok: false; error: AgentGateError }> {
  if (!hasScope(access.scopes, need)) {
    return { ok: false, error: need === "read" ? "read_scope" : "propose_scope" }
  }
  if (!grantAllowsTrip(access.grantTripId, tripId)) {
    return { ok: false, error: "trip_not_found" }
  }
  const membership = await getMembership(ctx, tripId, userId)
  if (!membership) {
    return { ok: false, error: "trip_not_found" }
  }
  if (extra === "writer" && !isWriterRole(membership.role)) {
    return { ok: false, error: "not_writer" }
  }
  if (extra === "manage" && !canManageMembers(membership.role)) {
    return { ok: false, error: "forbidden" }
  }
  if (extra === "owner" && !isOwnerRole(membership.role)) {
    return { ok: false, error: "not_owner" }
  }
  return { ok: true, membership }
}

export function accessFromArgs(args: {
  scopes: AgentScope[]
  grantTripId?: Id<"trips">
}): AgentAccess {
  return {
    scopes: args.scopes,
    ...(args.grantTripId ? { grantTripId: args.grantTripId } : {}),
  }
}
