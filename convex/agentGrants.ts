import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, internalQuery } from "./_generated/server"
import type { MutationCtx, QueryCtx } from "./_generated/server"
import {
  agentAccessValidator,
  agentScopeValidator,
  confirmEnabledFromScopes,
  DEFAULT_GRANT_SCOPES,
  scopesWithConfirm,
  type AgentAccess,
  type AgentScope,
} from "./lib/agentAccess"
import { accessFromArgs, gateAgentTrip } from "./lib/agentGate"
import { apiKeyPrefix, generateGrantKey, sha256Hex } from "./lib/apiKeys"

type Ctx = QueryCtx | MutationCtx

const grantMeta = v.object({
  id: v.id("agentGrants"),
  name: v.string(),
  keyPrefix: v.string(),
  scopes: v.array(agentScopeValidator),
  confirmEnabled: v.boolean(),
  createdAt: v.number(),
  revokedAt: v.optional(v.number()),
})

function metaOf(grant: Doc<"agentGrants">) {
  return {
    id: grant._id,
    name: grant.name,
    keyPrefix: grant.keyPrefix,
    scopes: grant.scopes,
    confirmEnabled: confirmEnabledFromScopes(grant.scopes),
    createdAt: grant.createdAt,
    ...(grant.revokedAt !== undefined ? { revokedAt: grant.revokedAt } : {}),
  }
}

async function manageGate(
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
  return { ok: true as const, membership: gate.membership }
}

export async function listGrantsForAgent(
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
  const grants = await ctx.db
    .query("agentGrants")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()
  return {
    ok: true as const,
    grants: grants.map(metaOf).sort((left, right) => right.createdAt - left.createdAt),
  }
}

export async function createGrantForAgent(
  ctx: MutationCtx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  name: string,
  access: AgentAccess,
) {
  const gate = await manageGate(ctx, userId, tripId, access)
  if (!gate.ok) {
    return gate
  }
  const trimmed = name.trim()
  if (!trimmed) {
    return { ok: false as const, error: "name_required" as const }
  }
  const token = generateGrantKey()
  const keyHash = await sha256Hex(token)
  const grantId = await ctx.db.insert("agentGrants", {
    tripId,
    userId,
    name: trimmed,
    keyPrefix: apiKeyPrefix(token),
    keyHash,
    scopes: [...DEFAULT_GRANT_SCOPES],
    createdAt: Date.now(),
  })
  return {
    ok: true as const,
    grantId,
    token,
    keyPrefix: apiKeyPrefix(token),
    name: trimmed,
    scopes: [...DEFAULT_GRANT_SCOPES],
    confirmEnabled: false,
  }
}

export async function revokeGrantForAgent(
  ctx: MutationCtx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  grantId: Id<"agentGrants">,
  access: AgentAccess,
) {
  const gate = await manageGate(ctx, userId, tripId, access)
  if (!gate.ok) {
    return gate
  }
  const grant = await ctx.db.get(grantId)
  if (!grant || grant.tripId !== tripId) {
    return { ok: false as const, error: "grant_not_found" as const }
  }
  if (grant.revokedAt === undefined) {
    await ctx.db.patch(grantId, { revokedAt: Date.now() })
  }
  const saved = await ctx.db.get(grantId)
  if (!saved) {
    return { ok: false as const, error: "grant_not_found" as const }
  }
  return { ok: true as const, grant: metaOf(saved) }
}

export async function setGrantConfirmForAgent(
  ctx: MutationCtx,
  userId: Id<"users">,
  tripId: Id<"trips">,
  grantId: Id<"agentGrants">,
  confirm: boolean,
  access: AgentAccess,
) {
  const gate = await manageGate(ctx, userId, tripId, access)
  if (!gate.ok) {
    return gate
  }
  const grant = await ctx.db.get(grantId)
  if (!grant || grant.tripId !== tripId || grant.revokedAt !== undefined) {
    return { ok: false as const, error: "grant_not_found" as const }
  }
  const scopes = scopesWithConfirm(grant.scopes as AgentScope[], confirm)
  const same =
    scopes.length === grant.scopes.length && scopes.every((scope) => grant.scopes.includes(scope))
  if (!same) {
    await ctx.db.patch(grantId, { scopes })
  }
  const saved = await ctx.db.get(grantId)
  if (!saved) {
    return { ok: false as const, error: "grant_not_found" as const }
  }
  return { ok: true as const, grant: metaOf(saved) }
}

const grantError = v.union(
  v.literal("read_scope"),
  v.literal("propose_scope"),
  v.literal("trip_not_found"),
  v.literal("forbidden"),
  v.literal("name_required"),
  v.literal("grant_not_found"),
)

function tripIdOf(ctx: Ctx, raw: string) {
  return ctx.db.normalizeId("trips", raw)
}

function grantIdOf(ctx: Ctx, raw: string) {
  return ctx.db.normalizeId("agentGrants", raw)
}

export const listForAgent = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), grants: v.array(grantMeta) }),
    v.object({ ok: v.literal(false), error: grantError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return await listGrantsForAgent(ctx, args.userId, tripId, accessFromArgs(args))
  },
})

export const createForAgent = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    name: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      grantId: v.id("agentGrants"),
      token: v.string(),
      keyPrefix: v.string(),
      name: v.string(),
      scopes: v.array(agentScopeValidator),
      confirmEnabled: v.boolean(),
    }),
    v.object({ ok: v.literal(false), error: grantError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return await createGrantForAgent(ctx, args.userId, tripId, args.name, accessFromArgs(args))
  },
})

export const revokeForAgent = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    grantId: v.string(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), grant: grantMeta }),
    v.object({ ok: v.literal(false), error: grantError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    const grantId = grantIdOf(ctx, args.grantId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    if (!grantId) {
      return { ok: false as const, error: "grant_not_found" as const }
    }
    return await revokeGrantForAgent(ctx, args.userId, tripId, grantId, accessFromArgs(args))
  },
})

export const setConfirmForAgent = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    grantId: v.string(),
    confirm: v.boolean(),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), grant: grantMeta }),
    v.object({ ok: v.literal(false), error: grantError }),
  ),
  handler: async (ctx, args) => {
    const tripId = tripIdOf(ctx, args.tripId)
    const grantId = grantIdOf(ctx, args.grantId)
    if (!tripId) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    if (!grantId) {
      return { ok: false as const, error: "grant_not_found" as const }
    }
    return await setGrantConfirmForAgent(
      ctx,
      args.userId,
      tripId,
      grantId,
      args.confirm,
      accessFromArgs(args),
    )
  },
})

export const touchLastUsed = internalMutation({
  args: { grantId: v.id("agentGrants") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const grant = await ctx.db.get(args.grantId)
    if (grant && grant.revokedAt === undefined) {
      await ctx.db.patch(args.grantId, { lastUsedAt: Date.now() })
    }
    return null
  },
})
