import { v } from "convex/values"

import type { Id } from "./_generated/dataModel"
import { internalQuery } from "./_generated/server"
import type { QueryCtx } from "./_generated/server"
import { agentAccessValidator, type AgentAccess } from "./lib/agentAccess"
import { accessFromArgs, gateAgentTrip } from "./lib/agentGate"
import { publicRole } from "./lib/memberRole"
import { getTripBundleForUser } from "./lib/tripData"
import {
  exportTripMemory,
  parseMemoryExportQuery,
  parseMemorySearchQuery,
  searchTripMemory,
  type MemorySource,
} from "./lib/tripMemory"

const personValidator = v.object({
  userId: v.string(),
  displayName: v.string(),
})

const matchValidator = v.object({
  id: v.string(),
  tripId: v.string(),
  kind: v.union(
    v.literal("stay"),
    v.literal("travel"),
    v.literal("activity"),
    v.literal("note"),
    v.literal("idea"),
    v.literal("trip_note"),
  ),
  title: v.string(),
  notes: v.optional(v.string()),
  startDate: v.optional(v.string()),
  endDate: v.optional(v.string()),
  startTime: v.optional(v.string()),
  endTime: v.optional(v.string()),
  place: v.optional(v.string()),
  placeTo: v.optional(v.string()),
  linkLabel: v.optional(v.string()),
  linkUrl: v.optional(v.string()),
  proposedBy: v.optional(personValidator),
  confirmedBy: v.optional(personValidator),
  attendees: v.optional(v.array(personValidator)),
  status: v.optional(v.union(v.literal("open"), v.literal("placed"))),
  glance_url: v.string(),
})

const memberValidator = v.object({
  userId: v.string(),
  displayName: v.string(),
  role: v.union(v.literal("owner"), v.literal("partner"), v.literal("viewer")),
})

const tripValidator = v.object({
  id: v.string(),
  name: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  archivedAt: v.optional(v.number()),
})

function sourceFromBundle(bundle: NonNullable<Awaited<ReturnType<typeof getTripBundleForUser>>>): MemorySource {
  return {
    trip: {
      id: bundle.trip._id,
      name: bundle.trip.name,
      startDate: bundle.trip.startDate,
      endDate: bundle.trip.endDate,
      ...(bundle.trip.archivedAt !== undefined ? { archivedAt: bundle.trip.archivedAt } : {}),
    },
    members: bundle.members.map((member) => ({
      userId: member.userId,
      displayName: member.displayName,
      role: publicRole(member.role),
    })),
    plans: bundle.items.map((item) => ({
      id: item._id,
      tripId: item.tripId,
      title: item.title,
      notes: item.notes,
      linkLabel: item.linkLabel,
      linkUrl: item.linkUrl,
      startDate: item.startDate,
      endDate: item.endDate,
      location: item.location,
      locationTo: item.locationTo,
      planType: item.planType,
      travelMode: item.travelMode,
      address: item.address,
      startTime: item.startTime,
      endTime: item.endTime,
      startTimeZone: item.startTimeZone,
      endTimeZone: item.endTimeZone,
      proposedBy: item.proposedBy,
      confirmedBy: item.confirmedBy,
      createdBy: item.createdBy,
      attendeeIds: item.attendeeIds,
    })),
    ideas: bundle.ideas.map((idea) => ({
      id: idea._id,
      tripId: idea.tripId,
      text: idea.text,
      linkUrl: idea.linkUrl,
      suggestedBy: idea.suggestedBy,
      goUserIds: idea.goUserIds,
      status: idea.status,
      suggestedDate: idea.suggestedDate,
    })),
    note: bundle.note
      ? {
          id: bundle.note._id,
          tripId: bundle.note.tripId,
          content: bundle.note.content,
          updatedBy: bundle.note.updatedBy,
        }
      : null,
    packingItems: bundle.packingItems.map((item) => ({
      id: item._id,
      label: item.label,
      isChecked: item.isChecked,
      ...(item.planId ? { planId: item.planId } : {}),
      ...(item.assigneeUserId ? { assigneeUserId: item.assigneeUserId } : {}),
    })),
    gapClaims: bundle.gapClaims,
  }
}

export async function searchMemoryForAgent(
  ctx: QueryCtx,
  userId: Id<"users">,
  args: {
    tripId: string
    q?: string
    startDate?: string
    endDate?: string
    kind?: string
    status?: string
    person?: string
  },
  access: AgentAccess,
) {
  const parsed = parseMemorySearchQuery(args)
  if (!parsed.ok) {
    return { ok: false as const, error: "invalid_search" as const }
  }
  const tripId = ctx.db.normalizeId("trips", parsed.query.tripId)
  if (!tripId) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const gate = await gateAgentTrip(ctx, userId, tripId, access, "read")
  if (!gate.ok) {
    return {
      ok: false as const,
      error: gate.error === "read_scope" ? ("read_scope" as const) : ("trip_not_found" as const),
    }
  }
  const bundle = await getTripBundleForUser(ctx, tripId, userId)
  if (!bundle) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  return {
    ok: true as const,
    tripId,
    matches: searchTripMemory(sourceFromBundle(bundle), parsed.query),
  }
}

export async function exportMemoryForAgent(
  ctx: QueryCtx,
  userId: Id<"users">,
  args: { tripId: string; format?: string },
  access: AgentAccess,
) {
  const parsed = parseMemoryExportQuery(args)
  if (!parsed.ok) {
    return { ok: false as const, error: "invalid_export" as const }
  }
  const tripId = ctx.db.normalizeId("trips", parsed.query.tripId)
  if (!tripId) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  const gate = await gateAgentTrip(ctx, userId, tripId, access, "read")
  if (!gate.ok) {
    return {
      ok: false as const,
      error: gate.error === "read_scope" ? ("read_scope" as const) : ("trip_not_found" as const),
    }
  }
  const bundle = await getTripBundleForUser(ctx, tripId, userId)
  if (!bundle) {
    return { ok: false as const, error: "trip_not_found" as const }
  }
  return { ok: true as const, ...exportTripMemory(sourceFromBundle(bundle), parsed.query) }
}

export const searchForAgent = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    q: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    kind: v.optional(v.string()),
    status: v.optional(v.string()),
    person: v.optional(v.string()),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      tripId: v.string(),
      matches: v.array(matchValidator),
    }),
    v.object({
      ok: v.literal(false),
      error: v.union(v.literal("read_scope"), v.literal("trip_not_found"), v.literal("invalid_search")),
    }),
  ),
  handler: async (ctx, args) => {
    return await searchMemoryForAgent(ctx, args.userId, args, accessFromArgs(args))
  },
})

export const exportForAgent = internalQuery({
  args: {
    userId: v.id("users"),
    tripId: v.string(),
    format: v.optional(v.string()),
    ...agentAccessValidator,
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      tripId: v.string(),
      format: v.union(v.literal("json"), v.literal("text"), v.literal("ical")),
      memory: v.object({
        trip: tripValidator,
        members: v.array(memberValidator),
        plans: v.array(matchValidator),
        ideas: v.array(matchValidator),
        note: v.union(matchValidator, v.null()),
        packingItems: v.array(
          v.object({
            id: v.string(),
            label: v.string(),
            isChecked: v.boolean(),
            planId: v.optional(v.string()),
            assigneeUserId: v.optional(v.string()),
          }),
        ),
        gapClaims: v.array(
          v.object({
            gapId: v.string(),
            userId: v.string(),
            displayName: v.string(),
            claimedAt: v.number(),
          }),
        ),
      }),
      text: v.string(),
      ical: v.string(),
    }),
    v.object({
      ok: v.literal(false),
      error: v.union(v.literal("read_scope"), v.literal("trip_not_found"), v.literal("invalid_export")),
    }),
  ),
  handler: async (ctx, args) => {
    return await exportMemoryForAgent(ctx, args.userId, args, accessFromArgs(args))
  },
})
