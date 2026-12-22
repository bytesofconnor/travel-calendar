import { v } from "convex/values"

import { internalQuery } from "./_generated/server"
import { agentAccessValidator, grantAllowsTrip, hasScope } from "./lib/agentAccess"
import { accessFromArgs } from "./lib/agentGate"
import { publicRoleValidator } from "./lib/memberRole"
import { bundleIdeaValidator, bundleItemValidator, getTripBundleForUser, listTripsForUser, tripValidator } from "./lib/tripData"

const bundleValidator = v.object({
  trip: tripValidator,
  members: v.array(
    v.object({
      _id: v.id("tripMembers"),
      tripId: v.id("trips"),
      userId: v.id("users"),
      role: publicRoleValidator,
      displayName: v.string(),
      image: v.optional(v.string()),
    }),
  ),
  items: v.array(bundleItemValidator),
  ideas: v.array(bundleIdeaValidator),
  note: v.union(
    v.object({
      _id: v.id("tripNotes"),
      tripId: v.id("trips"),
      content: v.string(),
      updatedBy: v.optional(v.id("users")),
      _creationTime: v.number(),
    }),
    v.null(),
  ),
  packingItems: v.array(
    v.object({
      _id: v.id("tripPackingItems"),
      tripId: v.id("trips"),
      label: v.string(),
      isChecked: v.boolean(),
      sortOrder: v.number(),
      planId: v.optional(v.id("tripItems")),
      assigneeUserId: v.optional(v.id("users")),
      createdBy: v.optional(v.id("users")),
      updatedBy: v.optional(v.id("users")),
      _creationTime: v.number(),
    }),
  ),
  gapClaims: v.array(
    v.object({
      gapId: v.string(),
      userId: v.id("users"),
      displayName: v.string(),
      claimedAt: v.number(),
    }),
  ),
})

export const listTrips = internalQuery({
  args: {
    userId: v.id("users"),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), trips: v.array(tripValidator) }),
    v.object({ ok: v.literal(false), error: v.union(v.literal("read_scope"), v.literal("trip_not_found")) }),
  ),
  handler: async (ctx, args) => {
    const access = accessFromArgs(args)
    if (!hasScope(access.scopes, "read")) {
      return { ok: false as const, error: "read_scope" as const }
    }
    const trips = await listTripsForUser(ctx, args.userId)
    if (!access.grantTripId) {
      return { ok: true as const, trips }
    }
    return {
      ok: true as const,
      trips: trips.filter((trip) => grantAllowsTrip(access.grantTripId, trip._id)),
    }
  },
})

export const getBundle = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({ ok: v.literal(true), bundle: bundleValidator }),
    v.object({ ok: v.literal(false), error: v.union(v.literal("read_scope"), v.literal("trip_not_found")) }),
  ),
  handler: async (ctx, args) => {
    const access = accessFromArgs(args)
    if (!hasScope(access.scopes, "read")) {
      return { ok: false as const, error: "read_scope" as const }
    }
    if (!grantAllowsTrip(access.grantTripId, args.tripId)) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    const bundle = await getTripBundleForUser(ctx, args.tripId, args.userId)
    if (!bundle) {
      return { ok: false as const, error: "trip_not_found" as const }
    }
    return { ok: true as const, bundle }
  },
})
