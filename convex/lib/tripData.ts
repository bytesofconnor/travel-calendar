import { v } from "convex/values"

import type { Doc, Id } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"
import { parseThemePack } from "../../lib/theme-packs"
import { publicRole, publicRoleValidator } from "./memberRole"
import { geoPlaceValidator, planTypeValidator, travelModeValidator } from "./place"
import { themePackValidator } from "./themePack"

export const tripValidator = v.object({
  _id: v.id("trips"),
  name: v.string(),
  inviteCode: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  createdBy: v.id("users"),
  _creationTime: v.number(),
  coverImageUrl: v.optional(v.string()),
  coverImagePhotographer: v.optional(v.string()),
  coverImageSourceUrl: v.optional(v.string()),
  coverImageQuery: v.optional(v.string()),
  themePack: v.union(themePackValidator, v.null()),
  archivedAt: v.optional(v.number()),
  proposedBy: v.optional(v.id("users")),
  confirmedBy: v.optional(v.id("users")),
})

export const bundleIdeaValidator = v.object({
  _id: v.id("tripIdeas"),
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

export const bundleItemValidator = v.object({
  _id: v.id("tripItems"),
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
  _creationTime: v.number(),
  proposedBy: v.optional(v.id("users")),
  confirmedBy: v.optional(v.id("users")),
  attendeeIds: v.optional(v.array(v.id("users"))),
})

export function serializeTrip(trip: Doc<"trips">) {
  return {
    _id: trip._id,
    name: trip.name,
    inviteCode: trip.inviteCode,
    startDate: trip.startDate,
    endDate: trip.endDate,
    createdBy: trip.createdBy,
    _creationTime: trip._creationTime,
    coverImageUrl: trip.coverImageUrl,
    coverImagePhotographer: trip.coverImagePhotographer,
    coverImageSourceUrl: trip.coverImageSourceUrl,
    coverImageQuery: trip.coverImageQuery,
    themePack: parseThemePack(trip.themePack),
    ...(trip.archivedAt !== undefined ? { archivedAt: trip.archivedAt } : {}),
    ...(trip.proposedBy ? { proposedBy: trip.proposedBy } : {}),
    ...(trip.confirmedBy ? { confirmedBy: trip.confirmedBy } : {}),
  }
}

export function serializeItem(item: Doc<"tripItems">) {
  return {
    _id: item._id,
    tripId: item.tripId,
    title: item.title,
    notes: item.notes,
    linkLabel: item.linkLabel,
    linkUrl: item.linkUrl,
    startDate: item.startDate,
    endDate: item.endDate,
    location: item.location,
    locationTo: item.locationTo,
    ...(item.planType ? { planType: item.planType } : {}),
    ...(item.travelMode ? { travelMode: item.travelMode } : {}),
    ...(item.place ? { place: item.place } : {}),
    ...(item.placeTo ? { placeTo: item.placeTo } : {}),
    ...(item.confirmation ? { confirmation: item.confirmation } : {}),
    ...(item.flightCode ? { flightCode: item.flightCode } : {}),
    ...(item.address ? { address: item.address } : {}),
    startTime: item.startTime,
    endTime: item.endTime,
    startTimeZone: item.startTimeZone,
    endTimeZone: item.endTimeZone,
    updatedAt: item.updatedAt,
    revision: item.revision,
    createdBy: item.createdBy,
    _creationTime: item._creationTime,
    ...(item.proposedBy ? { proposedBy: item.proposedBy } : {}),
    ...(item.confirmedBy ? { confirmedBy: item.confirmedBy } : {}),
    ...(item.attendeeIds && item.attendeeIds.length > 0 ? { attendeeIds: item.attendeeIds } : {}),
  }
}

export async function listTripsForUser(ctx: QueryCtx, userId: Id<"users">) {
  const memberships = await ctx.db
    .query("tripMembers")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()

  const trips: Array<ReturnType<typeof serializeTrip>> = []
  for (const membership of memberships) {
    const trip = await ctx.db.get(membership.tripId)
    if (trip && trip.archivedAt === undefined) {
      trips.push(serializeTrip(trip))
    }
  }

  trips.sort((a, b) => a.startDate.localeCompare(b.startDate))
  return trips
}

export async function getTripBundleForUser(
  ctx: QueryCtx,
  tripId: Id<"trips">,
  userId: Id<"users">,
) {
  const membership = await ctx.db
    .query("tripMembers")
    .withIndex("by_trip_and_user", (q) => q.eq("tripId", tripId).eq("userId", userId))
    .unique()

  if (!membership) {
    return null
  }

  const trip = await ctx.db.get(tripId)
  if (!trip) {
    return null
  }

  const members = await ctx.db
    .query("tripMembers")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()

  const items = await ctx.db
    .query("tripItems")
    .withIndex("by_trip_and_start", (q) => q.eq("tripId", tripId))
    .collect()

  const note = await ctx.db
    .query("tripNotes")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .unique()

  const packingItems = await ctx.db
    .query("tripPackingItems")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()

  const ideas = await ctx.db
    .query("tripIdeas")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()

  const claims = await ctx.db
    .query("tripGapClaims")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()

  const membersOut = []
  const byJoin = [...members].sort((left, right) => left._creationTime - right._creationTime)
  for (const member of byJoin) {
    const user = await ctx.db.get(member.userId)
    const image = user && typeof user.image === "string" && user.image ? user.image : undefined
    membersOut.push({
      _id: member._id,
      tripId: member.tripId,
      userId: member.userId,
      role: publicRole(member.role),
      displayName: member.displayName,
      joinedAt: member._creationTime,
      ...(image ? { image } : {}),
    })
  }

  return {
    trip: serializeTrip(trip),
    members: membersOut,
    items: items.map((item) => serializeItem(item)),
    note: note
      ? {
          _id: note._id,
          tripId: note.tripId,
          content: note.content,
          updatedBy: note.updatedBy,
          _creationTime: note._creationTime,
        }
      : null,
    ideas: ideas
      .map((idea) => ({
        _id: idea._id,
        tripId: idea.tripId,
        text: idea.text,
        ...(idea.linkUrl ? { linkUrl: idea.linkUrl } : {}),
        suggestedBy: idea.suggestedBy,
        goUserIds: idea.goUserIds,
        status: idea.status,
        ...(idea.suggestedDate ? { suggestedDate: idea.suggestedDate } : {}),
        ...(idea.placedItemId ? { placedItemId: idea.placedItemId } : {}),
        ...(idea.sourceItemId ? { sourceItemId: idea.sourceItemId } : {}),
        createdAt: idea.createdAt,
      }))
      .sort((a, b) => a.createdAt - b.createdAt),
    packingItems: packingItems.map((item) => ({
      _id: item._id,
      tripId: item.tripId,
      label: item.label,
      isChecked: item.isChecked,
      sortOrder: item.sortOrder,
      ...(item.planId ? { planId: item.planId } : {}),
      ...(item.assigneeUserId ? { assigneeUserId: item.assigneeUserId } : {}),
      createdBy: item.createdBy,
      updatedBy: item.updatedBy,
      _creationTime: item._creationTime,
    })),
    gapClaims: claims
      .flatMap((claim) => {
        const member = members.find((entry) => entry.userId === claim.userId)
        if (!member) return []
        return [
          {
            gapId: claim.gapId,
            userId: claim.userId,
            displayName: member.displayName,
            claimedAt: claim.claimedAt,
          },
        ]
      })
      .sort((a, b) => a.gapId.localeCompare(b.gapId)),
  }
}
