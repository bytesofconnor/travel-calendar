import { v } from "convex/values"

import { internalQuery } from "./_generated/server"
import { publicRoleValidator } from "./lib/memberRole"
import { bundleIdeaValidator, bundleItemValidator, getTripBundleForUser, listTripsForUser, tripValidator } from "./lib/tripData"

export const listTrips = internalQuery({
  args: { userId: v.id("users") },
  returns: v.array(tripValidator),
  handler: async (ctx, args) => {
    return await listTripsForUser(ctx, args.userId)
  },
})

export const getBundle = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
  },
  returns: v.union(
    v.object({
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
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    return await getTripBundleForUser(ctx, args.tripId, args.userId)
  },
})
