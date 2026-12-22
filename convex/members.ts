import { v } from "convex/values"

import type { Id } from "./_generated/dataModel"
import { internalMutation, internalQuery } from "./_generated/server"
import type { MutationCtx, QueryCtx } from "./_generated/server"
import { revokeCalendarFeed } from "./calendarFeeds"
import { agentAccessValidator, type AgentAccess } from "./lib/agentAccess"
import { accessFromArgs, gateAgentTrip } from "./lib/agentGate"
import { getMembership } from "./lib/auth"
import {
  inviteJoinPath,
  inviteUrlFor,
  isOwnerRole,
  ownerCount,
  parsePublicRole,
  publicRole,
  publicRoleValidator,
  type PublicRole,
} from "./lib/memberRole"

type Ctx = QueryCtx | MutationCtx

const memberRow = v.object({
  userId: v.id("users"),
  displayName: v.string(),
  role: publicRoleValidator,
  joinedAt: v.number(),
})

async function tripMembers(ctx: Ctx, tripId: Id<"trips">) {
  return await ctx.db
    .query("tripMembers")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()
}

export async function listMembersForAgent(
  ctx: Ctx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  access: AgentAccess,
) {
  const gate = await gateAgentTrip(ctx, userId, tripId, access, "read")
  if (!gate.ok) {
    return { ok: false as const, error: gate.error === "read_scope" ? "read_scope" as const : "trip_not_found" as const }
  }
  const members = await tripMembers(ctx, tripId)
  return {
    ok: true as const,
    members: members
      .map((member) => ({
        userId: member.userId,
        displayName: member.displayName,
        role: publicRole(member.role),
        joinedAt: member._creationTime,
      }))
      .sort((left, right) => left.joinedAt - right.joinedAt),
  }
}

export async function inviteMemberForAgent(
  ctx: Ctx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  access: AgentAccess,
) {
  const gate = await gateAgentTrip(ctx, userId, tripId, access, "propose", "manage")
  if (!gate.ok) {
    if (gate.error === "propose_scope") {
      return { ok: false as const, error: "propose_scope" as const }
    }
    if (gate.error === "forbidden" || gate.error === "not_writer") {
      return { ok: false as const, error: "forbidden" as const }
    }
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const trip = await ctx.db.get(tripId)
  if (!trip) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const joinPath = inviteJoinPath(trip.inviteCode)
  const inviteUrl = inviteUrlFor(trip.inviteCode, process.env.SITE_URL)
  return {
    ok: true as const,
    inviteCode: trip.inviteCode,
    joinPath,
    ...(inviteUrl ? { inviteUrl } : {}),
  }
}

async function dropMemberClaims(ctx: MutationCtx, tripId: Id<"trips">, userId: Id<"users">) {
  await revokeCalendarFeed(ctx, tripId, userId)
  const claims = await ctx.db
    .query("tripGapClaims")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()
  for (const claim of claims) {
    if (claim.userId === userId) {
      await ctx.db.delete(claim._id)
    }
  }
}

export async function removeMemberForAgent(
  ctx: MutationCtx,
  actorId: Id<"users">,
  tripId: Id<"trips">,
  targetId: Id<"users">,
  access: AgentAccess,
) {
  const gate = await gateAgentTrip(ctx, actorId, tripId, access, "propose", "owner")
  if (!gate.ok) {
    if (gate.error === "propose_scope") {
      return { ok: false as const, error: "propose_scope" as const }
    }
    if (gate.error === "not_owner") {
      return { ok: false as const, error: "not_owner" as const }
    }
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const target = await getMembership(ctx, tripId, targetId)
  if (!target) {
    return { ok: false as const, error: "member_not_found" as const }
  }
  const members = await tripMembers(ctx, tripId)
  if (isOwnerRole(target.role) && ownerCount(members) < 2) {
    return { ok: false as const, error: "last_owner" as const }
  }
  await ctx.db.delete(target._id)
  await dropMemberClaims(ctx, tripId, targetId)
  return { ok: true as const, userId: targetId }
}

export async function setMemberRoleForAgent(
  ctx: MutationCtx,
  actorId: Id<"users">,
  tripId: Id<"trips">,
  targetId: Id<"users">,
  role: PublicRole,
  access: AgentAccess,
) {
  const gate = await gateAgentTrip(ctx, actorId, tripId, access, "propose", "owner")
  if (!gate.ok) {
    if (gate.error === "propose_scope") {
      return { ok: false as const, error: "propose_scope" as const }
    }
    if (gate.error === "not_owner") {
      return { ok: false as const, error: "not_owner" as const }
    }
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const target = await getMembership(ctx, tripId, targetId)
  if (!target) {
    return { ok: false as const, error: "member_not_found" as const }
  }
  if (publicRole(target.role) === role) {
    return { ok: true as const, userId: targetId, role }
  }
  const members = await tripMembers(ctx, tripId)
  if (isOwnerRole(target.role) && role !== "owner" && ownerCount(members) < 2) {
    return { ok: false as const, error: "last_owner" as const }
  }
  await ctx.db.patch(target._id, { role })
  return { ok: true as const, userId: targetId, role }
}

export async function workspaceForAgent(
  ctx: Ctx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  access: AgentAccess,
  principal: {
    kind: "personal" | "grant"
    confirmEnabled: boolean
    grantId?: Id<"agentGrants">
  },
) {
  const gate = await gateAgentTrip(ctx, userId, tripId, access, "read")
  if (!gate.ok) {
    return { ok: false as const, error: gate.error === "read_scope" ? "read_scope" as const : "trip_not_found" as const }
  }
  const trip = await ctx.db.get(tripId)
  if (!trip) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  return {
    ok: true as const,
    trip: {
      tripId: trip._id,
      name: trip.name,
      startDate: trip.startDate,
      endDate: trip.endDate,
      inviteCode: trip.inviteCode,
    },
    role: publicRole(gate.membership.role),
    scopes: access.scopes,
    confirmEnabled: principal.confirmEnabled,
    kind: principal.kind,
    ...(principal.grantId ? { grantId: principal.grantId } : {}),
  }
}

const memberError = v.union(
  v.literal("read_scope"),
  v.literal("propose_scope"),
  v.literal("trip_not_found"),
  v.literal("forbidden"),
  v.literal("not_owner"),
  v.literal("last_owner"),
  v.literal("invalid_role"),
  v.literal("member_not_found"),
)

function tripIdOf(ctx: Ctx, raw: string) {
  return ctx.db.normalizeId("trips", raw)
}

function userIdOf(ctx: Ctx, raw: string) {
  return ctx.db.normalizeId("users", raw)
}

export const listForAgent = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), members: v.array(memberRow) }),
    v.object({ ok: v.literal(false), error: memberError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return await listMembersForAgent(ctx, args.userId, tripId, accessFromArgs(args))
  },
})

export const inviteForAgent = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      inviteCode: v.string(),
      joinPath: v.string(),
      inviteUrl: v.optional(v.string()),
    }),
    v.object({ ok: v.literal(false), error: memberError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return await inviteMemberForAgent(ctx, args.userId, tripId, accessFromArgs(args))
  },
})

export const removeForAgent = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    targetUserId: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), userId: v.id("users") }),
    v.object({ ok: v.literal(false), error: memberError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    const targetUserId = userIdOf(ctx, args.targetUserId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    if (!targetUserId) {
      return { ok: false as const, error: "member_not_found" as const }
    }
    return await removeMemberForAgent(ctx, args.userId, tripId, targetUserId, accessFromArgs(args))
  },
})

export const roleForAgent = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    targetUserId: v.string(),
    role: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), userId: v.id("users"), role: publicRoleValidator }),
    v.object({ ok: v.literal(false), error: memberError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    const targetUserId = userIdOf(ctx, args.targetUserId)
    const role = parsePublicRole(args.role)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    if (!targetUserId) {
      return { ok: false as const, error: "member_not_found" as const }
    }
    if (!role) {
      return { ok: false as const, error: "invalid_role" as const }
    }
    return await setMemberRoleForAgent(ctx, args.userId, tripId, targetUserId, role, accessFromArgs(args))
  },
})

export const workspaceForAgentQuery = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    kind: v.union(v.literal("personal"), v.literal("grant")),
    confirmEnabled: v.boolean(),
    grantId: v.optional(v.id("agentGrants")),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      trip: v.object({
        tripId: v.id("trips"),
        name: v.string(),
        startDate: v.string(),
        endDate: v.string(),
        inviteCode: v.string(),
      }),
      role: publicRoleValidator,
      scopes: agentAccessValidator.scopes,
      confirmEnabled: v.boolean(),
      kind: v.union(v.literal("personal"), v.literal("grant")),
      grantId: v.optional(v.id("agentGrants")),
    }),
    v.object({ ok: v.literal(false), error: memberError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return await workspaceForAgent(ctx, args.userId, tripId, accessFromArgs(args), {
      kind: args.kind,
      confirmEnabled: args.confirmEnabled,
      ...(args.grantId ? { grantId: args.grantId } : {}),
    })
  },
})
