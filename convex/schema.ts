import { defineSchema, defineTable } from "convex/server"
import { authTables } from "@convex-dev/auth/server"
import { v } from "convex/values"

import { agentScopeValidator } from "./lib/agentAccess"
import { storedRoleValidator } from "./lib/memberRole"
import { geoPlaceValidator, planTypeValidator, travelModeValidator } from "./lib/place"
import { themePackValidator } from "./lib/themePack"

export default defineSchema({
  ...authTables,

  trips: defineTable({
    name: v.string(),
    inviteCode: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    createdBy: v.id("users"),
    archivedAt: v.optional(v.number()),
    proposedBy: v.optional(v.id("users")),
    confirmedBy: v.optional(v.id("users")),
    coverImageUrl: v.optional(v.string()),
    coverImagePhotographer: v.optional(v.string()),
    coverImageSourceUrl: v.optional(v.string()),
    coverImageQuery: v.optional(v.string()),
    themePack: v.optional(themePackValidator),
    updatedAt: v.optional(v.number()),
  })
    .index("by_invite_code", ["inviteCode"])
    .index("by_created_by", ["createdBy"]),

  tripMembers: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    role: storedRoleValidator,
    displayName: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_trip", ["tripId"])
    .index("by_trip_and_user", ["tripId", "userId"]),

  tripItems: defineTable({
    tripId: v.id("trips"),
    title: v.string(),
    notes: v.optional(v.string()),
    linkLabel: v.optional(v.string()),
    linkUrl: v.optional(v.string()),
    startDate: v.string(),
    endDate: v.string(),
    location: v.string(),
    locationTo: v.optional(v.string()),
    planType: v.optional(planTypeValidator),
    travelMode: v.optional(travelModeValidator),
    place: v.optional(geoPlaceValidator),
    placeTo: v.optional(geoPlaceValidator),
    confirmation: v.optional(v.string()),
    flightCode: v.optional(v.string()),
    address: v.optional(v.string()),
    startTime: v.optional(v.string()),
    endTime: v.optional(v.string()),
    startTimeZone: v.optional(v.string()),
    endTimeZone: v.optional(v.string()),
    updatedAt: v.optional(v.number()),
    revision: v.optional(v.number()),
    createdBy: v.id("users"),
    proposedBy: v.optional(v.id("users")),
    confirmedBy: v.optional(v.id("users")),
    attendeeIds: v.optional(v.array(v.id("users"))),
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_and_start", ["tripId", "startDate"]),

  tripNotes: defineTable({
    tripId: v.id("trips"),
    content: v.string(),
    updatedBy: v.optional(v.id("users")),
    updatedAt: v.optional(v.number()),
  }).index("by_trip", ["tripId"]),

  tripIdeas: defineTable({
    tripId: v.id("trips"),
    text: v.string(),
    linkUrl: v.optional(v.string()),
    suggestedBy: v.id("users"),
    goUserIds: v.array(v.id("users")),
    status: v.union(v.literal("open"), v.literal("placed")),
    suggestedDate: v.optional(v.string()),
    placedItemId: v.optional(v.id("tripItems")),
    sourceItemId: v.optional(v.id("tripItems")),
    createdAt: v.number(),
  })
    .index("by_trip", ["tripId"])
    .index("by_source", ["sourceItemId"]),

  calendarFeeds: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    token: v.string(),
    tokenHash: v.string(),
    createdAt: v.number(),
    rotatedAt: v.number(),
    revokedAt: v.optional(v.number()),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_trip_and_user", ["tripId", "userId"]),

  tripShareLinks: defineTable({
    tripId: v.id("trips"),
    token: v.string(),
    tokenHash: v.string(),
    createdAt: v.number(),
    rotatedAt: v.number(),
    revokedAt: v.optional(v.number()),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_trip", ["tripId"]),

  tripGapClaims: defineTable({
    tripId: v.id("trips"),
    gapId: v.string(),
    userId: v.id("users"),
    claimedAt: v.number(),
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_and_gap", ["tripId", "gapId"]),

  tripPackingItems: defineTable({
    tripId: v.id("trips"),
    label: v.string(),
    isChecked: v.boolean(),
    sortOrder: v.number(),
    planId: v.optional(v.id("tripItems")),
    assigneeUserId: v.optional(v.id("users")),
    createdBy: v.optional(v.id("users")),
    updatedBy: v.optional(v.id("users")),
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_checked_sort", ["tripId", "isChecked", "sortOrder"]),

  access: defineTable({
    userId: v.id("users"),
    grantedAt: v.number(),
    method: v.union(v.literal("stripe"), v.literal("code")),
  }).index("by_user", ["userId"]),

  agentApiKeys: defineTable({
    userId: v.id("users"),
    name: v.string(),
    keyPrefix: v.string(),
    keyHash: v.string(),
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    confirmEnabled: v.optional(v.boolean()),
  })
    .index("by_user", ["userId"])
    .index("by_key_hash", ["keyHash"]),

  agentGrants: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    name: v.string(),
    keyPrefix: v.string(),
    keyHash: v.string(),
    scopes: v.array(agentScopeValidator),
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  })
    .index("by_trip", ["tripId"])
    .index("by_key_hash", ["keyHash"])
    .index("by_user", ["userId"]),

  proposals: defineTable({
    status: v.union(v.literal("pending"), v.literal("confirmed"), v.literal("rejected")),
    target: v.union(v.literal("trip"), v.literal("item")),
    op: v.union(v.literal("add"), v.literal("update"), v.literal("archive"), v.literal("remove")),
    tripId: v.optional(v.id("trips")),
    itemId: v.optional(v.id("tripItems")),
    proposedBy: v.id("users"),
    host: v.string(),
    summary: v.string(),
    ownerDisplayName: v.optional(v.string()),
    name: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    displayName: v.optional(v.string()),
    title: v.optional(v.string()),
    notes: v.optional(v.string()),
    linkLabel: v.optional(v.string()),
    linkUrl: v.optional(v.string()),
    location: v.optional(v.string()),
    locationTo: v.optional(v.string()),
    confirmedBy: v.optional(v.id("users")),
    appliedTripId: v.optional(v.id("trips")),
    appliedItemId: v.optional(v.id("tripItems")),
  })
    .index("by_trip_and_status", ["tripId", "status"])
    .index("by_proposer_and_status", ["proposedBy", "status"]),

  geoCache: defineTable({
    key: v.string(),
    payload: v.string(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
})
