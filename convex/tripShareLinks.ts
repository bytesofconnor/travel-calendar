import { v } from "convex/values"

import { sanitizePublicTripShare, type PublicTripShare } from "../lib/share-link/public"
import { hashShareToken, isShareToken, shareToken } from "../lib/share-link/token"
import { parseThemePack } from "../lib/theme-packs"
import type { Id } from "./_generated/dataModel"
import type { MutationCtx, QueryCtx } from "./_generated/server"
import { mutation, query } from "./_generated/server"
import { getCurrentUserId, requireWriter } from "./lib/auth"
import { geoPlaceValidator, travelModeValidator } from "./lib/place"
import { themePackValidator } from "./lib/themePack"

const publicPlace = geoPlaceValidator

const publicItem = v.object({
  id: v.string(),
  title: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  location: v.string(),
  locationTo: v.optional(v.string()),
  planType: v.optional(v.union(v.literal("stay"), v.literal("flight"), v.literal("place"))),
  travelMode: v.optional(travelModeValidator),
  place: v.optional(publicPlace),
  placeTo: v.optional(publicPlace),
  linkLabel: v.optional(v.string()),
  linkUrl: v.optional(v.string()),
  startTime: v.optional(v.string()),
  endTime: v.optional(v.string()),
  startTimeZone: v.optional(v.string()),
  endTimeZone: v.optional(v.string()),
  flightCode: v.optional(v.string()),
  address: v.optional(v.string()),
  going: v.array(v.string()),
})

const publicTrip = v.object({
  name: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  themePack: v.union(themePackValidator, v.null()),
  coverImageUrl: v.optional(v.string()),
  members: v.array(
    v.object({
      displayName: v.string(),
      initials: v.string(),
    }),
  ),
  items: v.array(publicItem),
})

const shareState = v.object({
  enabled: v.boolean(),
  token: v.union(v.string(), v.null()),
})

async function linkForTrip(ctx: QueryCtx | MutationCtx, tripId: Id<"trips">) {
  return await ctx.db
    .query("tripShareLinks")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .unique()
}

async function mintToken(
  ctx: MutationCtx,
  tripId: Id<"trips">,
  existing: { _id: Id<"tripShareLinks">; createdAt: number } | null,
) {
  const token = shareToken()
  const tokenHash = await hashShareToken(token)
  const now = Date.now()
  if (existing) {
    await ctx.db.patch(existing._id, {
      token,
      tokenHash,
      rotatedAt: now,
      revokedAt: undefined,
    })
  } else {
    await ctx.db.insert("tripShareLinks", {
      tripId,
      token,
      tokenHash,
      createdAt: now,
      rotatedAt: now,
    })
  }
  return { enabled: true as const, token }
}

export const current = query({
  args: { tripId: v.id("trips") },
  returns: shareState,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    await requireWriter(ctx, args.tripId, userId)
    const existing = await linkForTrip(ctx, args.tripId)
    if (!existing || existing.revokedAt !== undefined) {
      return { enabled: false, token: null }
    }
    return { enabled: true, token: existing.token }
  },
})

export const enable = mutation({
  args: { tripId: v.id("trips") },
  returns: shareState,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    await requireWriter(ctx, args.tripId, userId)
    const existing = await linkForTrip(ctx, args.tripId)
    if (existing && existing.revokedAt === undefined) {
      return { enabled: true, token: existing.token }
    }
    return await mintToken(ctx, args.tripId, existing)
  },
})

export const rotate = mutation({
  args: { tripId: v.id("trips") },
  returns: shareState,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    await requireWriter(ctx, args.tripId, userId)
    const existing = await linkForTrip(ctx, args.tripId)
    return await mintToken(ctx, args.tripId, existing)
  },
})

export const revoke = mutation({
  args: { tripId: v.id("trips") },
  returns: shareState,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    await requireWriter(ctx, args.tripId, userId)
    const existing = await linkForTrip(ctx, args.tripId)
    if (existing && existing.revokedAt === undefined) {
      await ctx.db.patch(existing._id, { revokedAt: Date.now() })
    }
    return { enabled: false, token: null }
  },
})

export const getByShareToken = query({
  args: { token: v.string() },
  returns: v.union(publicTrip, v.null()),
  handler: async (ctx, args): Promise<PublicTripShare | null> => {
    if (!isShareToken(args.token)) return null
    const tokenHash = await hashShareToken(args.token)
    const link = await ctx.db
      .query("tripShareLinks")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique()
    if (!link) return null
    const trip = await ctx.db.get(link.tripId)
    if (!trip) return null
    const members = await ctx.db
      .query("tripMembers")
      .withIndex("by_trip", (q) => q.eq("tripId", link.tripId))
      .collect()
    const items = await ctx.db
      .query("tripItems")
      .withIndex("by_trip_and_start", (q) => q.eq("tripId", link.tripId))
      .collect()
    const ideas = await ctx.db
      .query("tripIdeas")
      .withIndex("by_trip", (q) => q.eq("tripId", link.tripId))
      .collect()
    const proposals = await ctx.db
      .query("proposals")
      .withIndex("by_trip_and_status", (q) => q.eq("tripId", link.tripId).eq("status", "pending"))
      .collect()
    const notes = await ctx.db
      .query("tripNotes")
      .withIndex("by_trip", (q) => q.eq("tripId", link.tripId))
      .unique()

    const memberRows = []
    for (const member of members) {
      const user = await ctx.db.get(member.userId)
      memberRows.push({
        userId: member.userId,
        displayName: member.displayName,
        email: user?.email,
        role: member.role,
      })
    }

    return sanitizePublicTripShare({
      requestedToken: args.token,
      link: { token: link.token, revokedAt: link.revokedAt },
      trip: {
        name: trip.name,
        startDate: trip.startDate,
        endDate: trip.endDate,
        themePack: parseThemePack(trip.themePack),
        coverImageUrl: trip.coverImageUrl,
        archivedAt: trip.archivedAt,
        inviteCode: trip.inviteCode,
      },
      members: memberRows,
      items: items.map((item) => ({
        ...item,
        id: item._id,
      })),
      ideas,
      proposals,
      notes,
    })
  },
})
