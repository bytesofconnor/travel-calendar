import assert from "node:assert/strict"
import { register } from "node:module"
import test from "node:test"

const registered = register(new URL("./resolveTsHook.mjs", import.meta.url), {
  parentURL: import.meta.url,
})
if (registered instanceof Promise) {
  await registered
}

const { parseCreateBody, parseJoinBody, parseThemeBody, parseUpdateBody } = await import(
  "../../convex/lib/agentTripBody.ts"
)
const { parseConfirmBody, parseItemBody, parseRejectBody } = await import("../../convex/lib/agentProposalBody.ts")
const { getTripBundleForUser } = await import("../../convex/lib/tripData.ts")
const { parseHost } = await import("../../convex/lib/proposalTransition.ts")
const { confirmAgent, propose, rejectAgent } = await import("../../convex/proposals.ts")
const { applyThemePack, joinByInvite } = await import("../../convex/trips.ts")
const { setGapClaim } = await import("../../convex/gapClaims.ts")
const { personalScopes, hasScope, grantAllowsTrip } = await import("../../convex/lib/agentAccess.ts")
const { sha256Hex } = await import("../../convex/lib/apiKeys.ts")
const {
  inviteMemberForAgent,
  listMembersForAgent,
  removeMemberForAgent,
  setMemberRoleForAgent,
  workspaceForAgent,
} = await import("../../convex/members.ts")
const {
  createGrantForAgent,
  listGrantsForAgent,
  revokeGrantForAgent,
  setGrantConfirmForAgent,
} = await import("../../convex/agentGrants.ts")
const { parsePublicRole } = await import("../../convex/lib/memberRole.ts")
const { buildTripHome } = await import("../../lib/trip-home/detect.ts")
const { parseGapClaimBody } = await import("../../convex/lib/gapClaimBody.ts")
const { exportMemoryForAgent, searchMemoryForAgent } = await import("../../convex/memory.ts")
const { parseMemoryExportQuery, parseMemorySearchQuery } = await import("../../convex/lib/tripMemory.ts")

process.env.TRAVEL_CALENDAR_SITE_URL = "https://example.convex.site"
process.env.TRAVEL_CALENDAR_API_KEY = "tc_test"

const {
  addItem,
  confirmItem,
  confirmTrip,
  createTrip,
  gapsClaim,
  gapsList,
  getTripBundle,
  memoryExport,
  memorySearch,
  membersInvite,
  membersList,
  membersRemove,
  membersRole,
  rejectTrip,
  removeItem,
  tripsJoin,
  tripsSetThemePack,
  updateItem,
  updateTrip,
  workspaceGet,
  agentsCreateGrant,
  agentsListGrants,
  agentsRevoke,
  agentsSetConfirm,
} = await import("./server.mjs")

type Key = {
  token: string
  userId: string
  confirmEnabled: boolean
}

type MemberSeed = {
  userId: string
  role: "owner" | "editor" | "partner" | "viewer"
  displayName: string
}

type ItemSeed = {
  title: string
  startDate: string
  endDate: string
  location: string
  createdBy: string
  locationTo?: string
  notes?: string
  planType?: "stay" | "flight" | "place" | "note"
  startTime?: string
  endTime?: string
  proposedBy?: string
  confirmedBy?: string
  attendeeIds?: string[]
  linkUrl?: string
}

type IdeaSeed = {
  text: string
  suggestedBy: string
  goUserIds?: string[]
  status?: "open" | "placed"
  suggestedDate?: string
}

type TripSeed = {
  name: string
  inviteCode: string
  startDate: string
  endDate: string
  createdBy: string
  themePack?: string
  members: MemberSeed[]
  items?: ItemSeed[]
  ideas?: IdeaSeed[]
  note?: string
}

type Stored = Record<string, unknown> & { _id: string; _creationTime: number }

const indexFields: Record<string, Record<string, readonly string[]>> = {
  trips: {
    by_invite_code: ["inviteCode"],
    by_created_by: ["createdBy"],
  },
  tripMembers: {
    by_user: ["userId"],
    by_trip: ["tripId"],
    by_trip_and_user: ["tripId", "userId"],
  },
  tripItems: {
    by_trip: ["tripId"],
    by_trip_and_start: ["tripId", "startDate"],
  },
  tripNotes: {
    by_trip: ["tripId"],
  },
  tripIdeas: {
    by_trip: ["tripId"],
    by_source: ["sourceItemId"],
  },
  tripPackingItems: {
    by_trip: ["tripId"],
    by_trip_checked_sort: ["tripId", "isChecked", "sortOrder"],
  },
  tripGapClaims: {
    by_trip: ["tripId"],
    by_trip_and_gap: ["tripId", "gapId"],
  },
  access: {
    by_user: ["userId"],
  },
  proposals: {
    by_trip_and_status: ["tripId", "status"],
    by_proposer_and_status: ["proposedBy", "status"],
  },
  agentApiKeys: {
    by_user: ["userId"],
    by_key_hash: ["keyHash"],
  },
  agentGrants: {
    by_trip: ["tripId"],
    by_key_hash: ["keyHash"],
    by_user: ["userId"],
  },
  calendarFeeds: {
    by_token_hash: ["tokenHash"],
    by_trip_and_user: ["tripId", "userId"],
  },
  users: {},
}

function definedFields(value: Record<string, unknown>) {
  const doc: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(value)) {
    if (field !== undefined) {
      doc[key] = field
    }
  }
  return doc
}

function compareField(left: unknown, right: unknown) {
  if (typeof left === "number" && typeof right === "number") {
    return left - right
  }
  return String(left ?? "").localeCompare(String(right ?? ""))
}

function createMemoryDb() {
  const tables = new Map<string, Map<string, Stored>>()
  let clock = 1

  function rows(tableName: string) {
    let table = tables.get(tableName)
    if (!table) {
      table = new Map()
      tables.set(tableName, table)
    }
    return table
  }

  function tableNameOf(id: string) {
    const splitAt = id.indexOf("_")
    if (splitAt <= 0) {
      return null
    }
    return id.slice(0, splitAt)
  }

  return {
    insert(tableName: string, value: Record<string, unknown>) {
      const id = `${tableName}_${clock}`
      const doc = { ...definedFields(value), _id: id, _creationTime: clock } as Stored
      clock += 1
      rows(tableName).set(id, doc)
      return id
    },
    get(id: string) {
      if (typeof id !== "string") {
        return null
      }
      const tableName = tableNameOf(id)
      if (!tableName) {
        return null
      }
      const doc = rows(tableName).get(id)
      return doc ? { ...doc } : null
    },
    patch(id: string, fields: Record<string, unknown>) {
      const tableName = typeof id === "string" ? tableNameOf(id) : null
      const doc = tableName ? rows(tableName).get(id) : undefined
      if (!doc) {
        throw new Error(`db.patch missing ${id}`)
      }
      for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) {
          delete doc[key]
        } else {
          doc[key] = value
        }
      }
    },
    delete(id: string) {
      const tableName = typeof id === "string" ? tableNameOf(id) : null
      const table = tableName ? rows(tableName) : undefined
      if (!table?.delete(id)) {
        throw new Error(`db.delete missing ${id}`)
      }
    },
    replace() {
      throw new Error("db.replace is not implemented")
    },
    normalizeId(tableName: string, id: string) {
      if (typeof id !== "string" || !id.startsWith(`${tableName}_`)) {
        return null
      }
      return id
    },
    query(tableName: string) {
      return {
        withIndex(indexName: string, build: (query: { eq: (field: string, value: unknown) => unknown }) => void) {
          const fields = indexFields[tableName]?.[indexName]
          if (!fields) {
            throw new Error(`db index ${tableName}.${indexName} is not implemented`)
          }
          const filters: Array<[string, unknown]> = []
          const chain = {
            eq(field: string, value: unknown) {
              filters.push([field, value])
              return chain
            },
          }
          build(chain)
          if (filters.length === 0 || filters.length > fields.length) {
            throw new Error(`db index ${tableName}.${indexName} eq count ${filters.length}`)
          }
          for (let index = 0; index < filters.length; index += 1) {
            if (filters[index]?.[0] !== fields[index]) {
              throw new Error(`db index ${tableName}.${indexName} field ${filters[index]?.[0]}`)
            }
          }
          const matched = () => {
            const found = [...rows(tableName).values()].filter((row) =>
              filters.every(([field, value]) => row[field] === value),
            )
            const rest = fields.slice(filters.length)
            found.sort((left, right) => {
              for (const field of rest) {
                const order = compareField(left[field], right[field])
                if (order !== 0) {
                  return order
                }
              }
              return left._creationTime - right._creationTime
            })
            return found.map((row) => ({ ...row }))
          }
          return {
            async unique() {
              const found = matched()
              if (found.length > 1) {
                throw new Error(`db.unique ${tableName}.${indexName} matched ${found.length}`)
              }
              return found[0] ?? null
            },
            async collect() {
              return matched()
            },
            first() {
              throw new Error("db.first is not implemented")
            },
            take() {
              throw new Error("db.take is not implemented")
            },
          }
        },
        filter() {
          throw new Error("db.query.filter is not implemented")
        },
        collect() {
          throw new Error("db.query.collect is not implemented")
        },
        unique() {
          throw new Error("db.query.unique is not implemented")
        },
      }
    },
  }
}

function header(init: RequestInit | undefined, name: string) {
  const headers = init?.headers
  if (!headers) {
    return null
  }
  if (headers instanceof Headers) {
    return headers.get(name)
  }
  if (Array.isArray(headers)) {
    const found = headers.find(([key]) => key.toLowerCase() === name.toLowerCase())
    return found?.[1] ?? null
  }
  const key = Object.keys(headers).find((entry) => entry.toLowerCase() === name.toLowerCase())
  return key ? headers[key] : null
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

async function readJson(init: RequestInit | undefined) {
  if (typeof init?.body !== "string") {
    return { ok: false as const, response: jsonResponse({ error: "Invalid JSON." }, 400) }
  }
  try {
    return { ok: true as const, body: JSON.parse(init.body) as unknown }
  } catch {
    return { ok: false as const, response: jsonResponse({ error: "Invalid JSON." }, 400) }
  }
}

export function createAgentBundleHarness(options: { keys: Key[]; trips?: TripSeed[] }) {
  const db = createMemoryDb()
  const tripIds: string[] = []
  const itemIds: string[] = []
  for (const trip of options.trips ?? []) {
    const tripId = db.insert("trips", {
      name: trip.name,
      inviteCode: trip.inviteCode,
      startDate: trip.startDate,
      endDate: trip.endDate,
      createdBy: trip.createdBy,
      ...(trip.themePack ? { themePack: trip.themePack } : {}),
    })
    tripIds.push(tripId)
    for (const member of trip.members) {
      db.insert("tripMembers", {
        tripId,
        userId: member.userId,
        role: member.role,
        displayName: member.displayName,
      })
    }
    db.insert("tripNotes", {
      tripId,
      content: trip.note ?? "",
      updatedBy: trip.createdBy,
    })
    for (const item of trip.items ?? []) {
      itemIds.push(
        db.insert("tripItems", {
          tripId,
          title: item.title,
          startDate: item.startDate,
          endDate: item.endDate,
          location: item.location,
          createdBy: item.createdBy,
          ...(item.locationTo ? { locationTo: item.locationTo } : {}),
          ...(item.notes ? { notes: item.notes } : {}),
          ...(item.planType ? { planType: item.planType } : {}),
          ...(item.startTime ? { startTime: item.startTime } : {}),
          ...(item.endTime ? { endTime: item.endTime } : {}),
          ...(item.proposedBy ? { proposedBy: item.proposedBy } : {}),
          ...(item.confirmedBy ? { confirmedBy: item.confirmedBy } : {}),
          ...(item.attendeeIds ? { attendeeIds: item.attendeeIds } : {}),
          ...(item.linkUrl ? { linkUrl: item.linkUrl } : {}),
        }),
      )
    }
    for (const idea of trip.ideas ?? []) {
      db.insert("tripIdeas", {
        tripId,
        text: idea.text,
        suggestedBy: idea.suggestedBy,
        goUserIds: idea.goUserIds ?? [],
        status: idea.status ?? "open",
        createdAt: 1,
        ...(idea.suggestedDate ? { suggestedDate: idea.suggestedDate } : {}),
      })
    }
  }

  const ctx = { db } as Parameters<typeof joinByInvite>[0]

  async function resolvePrincipal(token: string | undefined) {
    if (!token) {
      return null
    }
    const key = options.keys.find((entry) => entry.token === token)
    if (key) {
      return {
        kind: "personal" as const,
        userId: key.userId,
        scopes: personalScopes(key.confirmEnabled),
        confirmEnabled: key.confirmEnabled,
      }
    }
    if (!token.startsWith("tg_")) {
      return null
    }
    const keyHash = await sha256Hex(token)
    const grants = [...(await ctx.db.query("agentGrants").withIndex("by_key_hash", (q) => q.eq("keyHash", keyHash)).collect())]
    const grant = grants[0]
    if (!grant || grant.revokedAt !== undefined) {
      return null
    }
    const scopes = Array.isArray(grant.scopes) ? (grant.scopes as Array<"read" | "propose" | "confirm">) : ["read", "propose"]
    return {
      kind: "grant" as const,
      userId: String(grant.userId),
      grantId: String(grant._id),
      tripId: String(grant.tripId),
      scopes,
      confirmEnabled: scopes.includes("confirm"),
    }
  }

  async function fetch(input: RequestInfo | URL, init?: RequestInit) {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    const path = url.pathname.replace(/\/+$/, "")
    const method = init?.method ?? "GET"
    const hostHeader = header(init, "x-travel-calendar-host")
    const host = hostHeader === null ? null : parseHost(hostHeader)
    if (!host) {
      return jsonResponse({ error: "host_required" }, 400)
    }
    const authorization = header(init, "authorization")
    const match = authorization ? /^Bearer\s+(.+)$/i.exec(authorization.trim()) : null
    const token = match?.[1]?.trim()
    const principal = await resolvePrincipal(token)
    if (!principal) {
      return jsonResponse({ error: "Invalid API key" }, 401)
    }
    const userId = principal.userId
    const access = {
      scopes: principal.scopes,
      ...(principal.kind === "grant" ? { grantTripId: principal.tripId } : {}),
    }

    function scoped(body: Record<string, unknown>, scopeUsed: "read" | "propose" | "confirm") {
      return jsonResponse({ ...body, scope_used: scopeUsed })
    }

    function fail(error: string) {
      switch (error) {
        case "read_scope":
        case "propose_scope":
          return jsonResponse({ error }, 403)
        case "not_writer":
        case "viewer":
          return jsonResponse({ error: "Writer access required" }, 403)
        case "forbidden":
          return jsonResponse({ error: "Member admin access required" }, 403)
        case "not_owner":
          return jsonResponse({ error: "Owner access required" }, 403)
        case "last_owner":
          return jsonResponse({ error: "last_owner" }, 409)
        case "member_not_found":
          return jsonResponse({ error: "Member not found" }, 404)
        case "grant_not_found":
          return jsonResponse({ error: "Grant not found" }, 404)
        case "invalid_role":
          return jsonResponse({ error: "Invalid role." }, 400)
        case "invalid_search":
          return jsonResponse({ error: "Invalid search." }, 400)
        case "invalid_export":
          return jsonResponse({ error: "Invalid export." }, 400)
        default:
          return jsonResponse({ error: "Trip not found" }, 404)
      }
    }

    if (method === "POST" && path === "/agent/v1/join") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseJoinBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      if (!hasScope(access.scopes, "propose")) {
        return fail("propose_scope")
      }
      if (access.grantTripId) {
        const code = parsed.value.inviteCode.trim().toLowerCase()
        const trip = await ctx.db
          .query("trips")
          .withIndex("by_invite_code", (q) => q.eq("inviteCode", code))
          .unique()
        if (!trip || trip._id !== access.grantTripId) {
          return jsonResponse({ error: "Invite code not found." }, 404)
        }
      }
      const result = await joinByInvite(ctx, userId as never, parsed.value.inviteCode, parsed.value.displayName)
      if (!result.ok) {
        if (result.error === "payment_required") {
          return jsonResponse(
            {
              error: "payment_required",
              message: "Lifetime access required ($9.99 once).",
              paymentUrl: null,
            },
            402,
          )
        }
        if (result.error === "invite_not_found") {
          return jsonResponse({ error: "Invite code not found." }, 404)
        }
        return jsonResponse({ error: "Invite code and display name are required." }, 400)
      }
      return scoped(
        {
          tripId: result.tripId,
          joined: result.joined,
          role: result.role,
          displayName: result.displayName,
        },
        "propose",
      )
    }

    if (method === "POST" && path === "/agent/v1/theme") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseThemeBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      if (!hasScope(access.scopes, "propose")) {
        return fail("propose_scope")
      }
      const tripId = ctx.db.normalizeId("trips", parsed.value.tripId)
      if (!tripId || !grantAllowsTrip(access.grantTripId, tripId)) {
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      const result = await applyThemePack(ctx, userId as never, tripId, parsed.value.themePack)
      if (!result.ok) {
        if (result.error === "not_found") {
          return jsonResponse({ error: "Trip not found" }, 404)
        }
        if (result.error === "not_writer") {
          return fail("not_writer")
        }
        return jsonResponse({ error: "Invalid theme fields." }, 400)
      }
      return scoped({ tripId: result.tripId, themePack: result.themePack }, "propose")
    }

    if (method === "GET" && path === "/agent/v1/gaps") {
      if (!hasScope(access.scopes, "read")) return fail("read_scope")
      const tripId = url.searchParams.get("tripId")
      if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
      if (!grantAllowsTrip(access.grantTripId, tripId)) return jsonResponse({ error: "Trip not found" }, 404)
      const bundle = await getTripBundleForUser(ctx, tripId as never, userId as never)
      if (!bundle) return jsonResponse({ error: "Trip not found" }, 404)
      const home = buildTripHome({
        trip: { startDate: bundle.trip.startDate, endDate: bundle.trip.endDate },
        plans: bundle.items.map((item) => ({
          id: item._id,
          title: item.title,
          notes: item.notes,
          startDate: item.startDate,
          endDate: item.endDate,
          location: item.location,
          locationTo: item.locationTo,
          startTime: item.startTime,
          endTime: item.endTime,
          startTimeZone: item.startTimeZone,
          endTimeZone: item.endTimeZone,
        })),
        now: {
          instant: url.searchParams.get("now") ?? "2026-11-19T12:00:00.000Z",
          timeZone: url.searchParams.get("timeZone") ?? "UTC",
        },
      })
      return scoped({ ...home, gapClaims: bundle.gapClaims }, "read")
    }

    if (method === "POST" && path === "/agent/v1/gaps/claim") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const parsed = parseGapClaimBody(body.body)
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400)
      if (!hasScope(access.scopes, "propose")) return fail("propose_scope")
      if (!grantAllowsTrip(access.grantTripId, parsed.value.tripId)) {
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      const result = await setGapClaim(ctx, userId as never, parsed.value)
      if (!result.ok) {
        if (result.error === "invalid_gap") return jsonResponse({ error: "Invalid gap fields." }, 400)
        if (result.error === "not_writer") return fail("not_writer")
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      return scoped(result.response as unknown as Record<string, unknown>, "propose")
    }

    if (method === "GET" && path.startsWith("/agent/v1/trips/")) {
      if (!hasScope(access.scopes, "read")) return fail("read_scope")
      const tripId = path.split("/").pop()
      if (!tripId || tripId === "trips") {
        return jsonResponse({ error: "tripId required" }, 400)
      }
      if (!grantAllowsTrip(access.grantTripId, tripId)) {
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      const bundle = await getTripBundleForUser(ctx, tripId as never, userId as never)
      if (!bundle) {
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      return scoped(bundle as unknown as Record<string, unknown>, "read")
    }

    if (method === "POST" && path === "/agent/v1/trips") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseCreateBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      const result = await propose(ctx, {
        userId: userId as never,
        host,
        target: "trip",
        op: "add",
        name: parsed.value.name,
        startDate: parsed.value.startDate,
        endDate: parsed.value.endDate,
        displayName: parsed.value.displayName,
        access,
      })
      return proposalResponse(result)
    }

    if (method === "PUT" && path.startsWith("/agent/v1/trips/")) {
      const tripId = path.split("/").pop()
      if (!tripId || tripId === "trips") {
        return jsonResponse({ error: "tripId required" }, 400)
      }
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseUpdateBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      const result = await propose(ctx, {
        userId: userId as never,
        host,
        target: "trip",
        op: "update",
        tripId,
        name: parsed.value.name,
        startDate: parsed.value.startDate,
        endDate: parsed.value.endDate,
        access,
      })
      return proposalResponse(result)
    }

    if (method === "POST" && path === "/agent/v1/items") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseItemBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      const value = parsed.value
      const result = await propose(ctx, {
        userId: userId as never,
        host,
        target: "item",
        op: value.op,
        tripId: value.op === "update" ? undefined : value.tripId,
        itemId: value.op === "add" ? undefined : value.itemId,
        title: value.op === "remove" ? undefined : value.title,
        notes: value.op === "remove" ? undefined : value.notes,
        linkLabel: value.op === "remove" ? undefined : value.linkLabel,
        linkUrl: value.op === "remove" ? undefined : value.linkUrl,
        startDate: value.op === "remove" ? undefined : value.startDate,
        endDate: value.op === "remove" ? undefined : value.endDate,
        location: value.op === "remove" ? undefined : value.location,
        locationTo: value.op === "remove" ? undefined : value.locationTo,
        access,
      })
      return proposalResponse(result)
    }

    if (method === "POST" && path === "/agent/v1/confirm") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseConfirmBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      const result = await confirmAgent(ctx, {
        userId: userId as never,
        proposalId: parsed.value.proposalId as never,
        expected: parsed.value.target,
        displayName: parsed.value.displayName,
        host,
        confirmEnabled: principal.confirmEnabled,
        access,
      })
      return proposalResponse(result)
    }

    if (method === "POST" && path === "/agent/v1/reject") {
      const body = await readJson(init)
      if (!body.ok) {
        return body.response
      }
      const parsed = parseRejectBody(body.body)
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400)
      }
      const result = await rejectAgent(ctx, {
        userId: userId as never,
        proposalId: parsed.value.proposalId as never,
        host,
        confirmEnabled: principal.confirmEnabled,
        access,
      })
      return proposalResponse(result)
    }

    if (method === "GET" && path === "/agent/v1/memory/search") {
      const parsed = parseMemorySearchQuery({
        tripId: url.searchParams.get("tripId"),
        q: url.searchParams.get("q"),
        startDate: url.searchParams.get("startDate"),
        endDate: url.searchParams.get("endDate"),
        kind: url.searchParams.get("kind"),
        status: url.searchParams.get("status"),
        person: url.searchParams.get("person"),
      })
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400)
      const result = await searchMemoryForAgent(ctx, userId as never, parsed.query, access)
      if (!result.ok) return fail(result.error)
      return scoped({ tripId: result.tripId, matches: result.matches }, "read")
    }

    if (method === "GET" && path === "/agent/v1/memory/export") {
      const parsed = parseMemoryExportQuery({
        tripId: url.searchParams.get("tripId"),
        format: url.searchParams.get("format"),
      })
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400)
      const result = await exportMemoryForAgent(ctx, userId as never, parsed.query, access)
      if (!result.ok) return fail(result.error)
      return scoped(
        {
          tripId: result.tripId,
          format: result.format,
          memory: result.memory,
          text: result.text,
          ical: result.ical,
        },
        "read",
      )
    }

    if (method === "GET" && path === "/agent/v1/members") {
      const tripId = url.searchParams.get("tripId")
      if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
      const result = await listMembersForAgent(ctx, userId as never, tripId as never, access)
      if (!result.ok) return fail(result.error)
      return scoped({ members: result.members }, "read")
    }

    if (method === "POST" && path === "/agent/v1/members/invite") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const tripId = body.body && typeof body.body === "object" && "tripId" in body.body ? body.body.tripId : null
      if (typeof tripId !== "string") return jsonResponse({ error: "tripId required" }, 400)
      const result = await inviteMemberForAgent(ctx, userId as never, tripId as never, access)
      if (!result.ok) return fail(result.error)
      return scoped(
        {
          inviteCode: result.inviteCode,
          joinPath: result.joinPath,
          ...(result.inviteUrl ? { inviteUrl: result.inviteUrl } : {}),
        },
        "propose",
      )
    }

    if (method === "POST" && path === "/agent/v1/members/remove") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
      if (!record || typeof record.tripId !== "string" || typeof record.userId !== "string") {
        return jsonResponse({ error: "tripId and userId required" }, 400)
      }
      const result = await removeMemberForAgent(
        ctx as never,
        userId as never,
        record.tripId as never,
        record.userId as never,
        access,
      )
      if (!result.ok) return fail(result.error)
      return scoped({ userId: result.userId }, "propose")
    }

    if (method === "POST" && path === "/agent/v1/members/role") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
      if (!record || typeof record.tripId !== "string" || typeof record.userId !== "string" || typeof record.role !== "string") {
        return jsonResponse({ error: "tripId, userId, and role required" }, 400)
      }
      const role = parsePublicRole(record.role)
      if (!role) return fail("invalid_role")
      const result = await setMemberRoleForAgent(
        ctx as never,
        userId as never,
        record.tripId as never,
        record.userId as never,
        role,
        access,
      )
      if (!result.ok) return fail(result.error)
      return scoped({ userId: result.userId, role: result.role }, "propose")
    }

    if (method === "GET" && path === "/agent/v1/workspace") {
      if (!hasScope(access.scopes, "read")) return fail("read_scope")
      const tripId = url.searchParams.get("tripId")
      if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
      const result = await workspaceForAgent(ctx, userId as never, tripId as never, access, {
        kind: principal.kind,
        confirmEnabled: principal.confirmEnabled,
        ...(principal.kind === "grant" ? { grantId: principal.grantId as never } : {}),
      })
      if (!result.ok) return fail(result.error)
      return scoped(
        {
          trip: result.trip,
          role: result.role,
          scopes: result.scopes,
          confirmEnabled: result.confirmEnabled,
          kind: result.kind,
          ...(result.grantId ? { grantId: result.grantId } : {}),
        },
        "read",
      )
    }

    if (method === "GET" && path === "/agent/v1/agents/grants") {
      const tripId = url.searchParams.get("tripId")
      if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
      const result = await listGrantsForAgent(ctx, userId as never, tripId as never, access)
      if (!result.ok) return fail(result.error)
      return scoped({ grants: result.grants }, "propose")
    }

    if (method === "POST" && path === "/agent/v1/agents/grants") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
      if (!record || typeof record.tripId !== "string" || typeof record.name !== "string") {
        return jsonResponse({ error: "tripId and name required" }, 400)
      }
      const result = await createGrantForAgent(
        ctx as never,
        userId as never,
        record.tripId as never,
        record.name,
        access,
      )
      if (!result.ok) return fail(result.error)
      return scoped(
        {
          grantId: result.grantId,
          token: result.token,
          keyPrefix: result.keyPrefix,
          name: result.name,
          scopes: result.scopes,
          confirmEnabled: result.confirmEnabled,
        },
        "propose",
      )
    }

    if (method === "POST" && path === "/agent/v1/agents/revoke") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
      if (!record || typeof record.tripId !== "string" || typeof record.grantId !== "string") {
        return jsonResponse({ error: "tripId and grantId required" }, 400)
      }
      const result = await revokeGrantForAgent(
        ctx as never,
        userId as never,
        record.tripId as never,
        record.grantId as never,
        access,
      )
      if (!result.ok) return fail(result.error)
      return scoped({ grant: result.grant }, "propose")
    }

    if (method === "POST" && path === "/agent/v1/agents/confirm") {
      const body = await readJson(init)
      if (!body.ok) return body.response
      const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
      if (
        !record ||
        typeof record.tripId !== "string" ||
        typeof record.grantId !== "string" ||
        typeof record.confirm !== "boolean"
      ) {
        return jsonResponse({ error: "tripId, grantId, and confirm required" }, 400)
      }
      const result = await setGrantConfirmForAgent(
        ctx as never,
        userId as never,
        record.tripId as never,
        record.grantId as never,
        record.confirm,
        access,
      )
      if (!result.ok) return fail(result.error)
      return scoped({ grant: result.grant }, "propose")
    }

    return jsonResponse({ error: "Not found" }, 404)
  }

  return { fetch, tripIds, itemIds }
}

function proposalResponse(result: { ok: true; response: unknown } | { ok: false; error: string }) {
  if (result.ok) {
    return jsonResponse(result.response)
  }
  switch (result.error) {
    case "propose_scope":
    case "read_scope":
      return jsonResponse({ error: result.error }, 403)
    case "viewer":
      return jsonResponse({ error: "Writer access required" }, 403)
    case "self_confirm":
    case "no_partner":
    case "not_pending_for":
    case "wrong_tool":
    case "target_missing":
      return jsonResponse({ error: result.error }, 409)
    case "not_owner":
      return jsonResponse({ error: "Owner access required" }, 403)
    case "trip_not_found":
      return jsonResponse({ error: "Trip not found" }, 404)
    case "item_not_found":
      return jsonResponse({ error: "Item not found" }, 404)
    case "proposal_not_found":
      return jsonResponse({ error: "Proposal not found" }, 404)
    case "name_required":
      return jsonResponse({ error: "Trip name and display name are required." }, 400)
    case "trip_name_required":
      return jsonResponse({ error: "Trip name is required." }, 400)
    case "title_required":
      return jsonResponse({ error: "Title is required." }, 400)
    case "display_name_required":
      return jsonResponse({ error: "display_name_required" }, 400)
    case "payment_required":
      return jsonResponse(
        {
          error: "payment_required",
          message: "Lifetime access required ($9.99 once).",
          paymentUrl: null,
        },
        402,
      )
    case "host_required":
      return jsonResponse({ error: "host_required" }, 400)
    default:
      return jsonResponse({ error: "Invalid proposal." }, 400)
  }
}

const keys = [
  { token: "tc_ada", userId: "users_ada", confirmEnabled: false },
  { token: "tc_bea", userId: "users_bea", confirmEnabled: true },
  { token: "tc_cam", userId: "users_cam", confirmEnabled: false },
]

function lisbonTrip(): TripSeed {
  return {
    name: "Lisbon",
    inviteCode: "abc",
    startDate: "2026-05-01",
    endDate: "2026-05-08",
    createdBy: "users_ada",
    themePack: "golden-hour",
    members: [{ userId: "users_ada", role: "owner", displayName: "Ada" }],
  }
}

type Bundle = {
  trip: { name: string; themePack: string | null }
  members: Array<{ userId: string; role: string; displayName: string }>
}

async function withFetch(token: string, run: (tripId: string) => Promise<void>) {
  const previous = process.env.TRAVEL_CALENDAR_API_KEY
  process.env.TRAVEL_CALENDAR_API_KEY = token
  const harness = createAgentBundleHarness({ keys, trips: [lisbonTrip()] })
  const original = globalThis.fetch
  globalThis.fetch = harness.fetch as typeof fetch
  try {
    const tripId = harness.tripIds[0]
    assert.ok(tripId)
    await run(tripId)
  } finally {
    globalThis.fetch = original
    if (previous === undefined) {
      delete process.env.TRAVEL_CALENDAR_API_KEY
    } else {
      process.env.TRAVEL_CALENDAR_API_KEY = previous
    }
  }
}

function editorsNamed(bundle: Bundle, userId: string) {
  return bundle.members.filter((member) => member.userId === userId)
}

test("trips_join then get_trip_bundle shows the new partner once", async () => {
  await withFetch("tc_bea", async (tripId) => {
    const joined = await tripsJoin({ host: "grok", inviteCode: "AbC", displayName: "Bea" })
    assert.equal(joined.joined, "inserted")
    assert.equal(joined.role, "partner")
    assert.equal(joined.displayName, "Bea")
    assert.equal(joined.tripId, tripId)
    assert.equal(Object.hasOwn(joined, "proposed_by"), false)
    assert.equal(Object.hasOwn(joined, "confirmed_by"), false)
    assert.equal(Object.hasOwn(joined, "pending_for"), false)
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle
    const bea = editorsNamed(bundle, "users_bea")
    assert.equal(bea.length, 1)
    assert.equal(bea[0]?.role, "partner")
    assert.equal(bea[0]?.displayName, "Bea")
    assert.equal(bundle.members.length, 2)
  })
})

test("a second trips_join keeps the stored name, role, and one membership", async () => {
  await withFetch("tc_bea", async (tripId) => {
    await tripsJoin({ host: "grok", inviteCode: "abc", displayName: "Bea" })
    const again = await tripsJoin({ host: "grok", inviteCode: "abc", displayName: "Cam" })
    assert.equal(again.joined, "already_member")
    assert.equal(again.role, "partner")
    assert.equal(again.displayName, "Bea")
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle
    const bea = editorsNamed(bundle, "users_bea")
    assert.equal(bea.length, 1)
    assert.equal(bea[0]?.role, "partner")
    assert.equal(bea[0]?.displayName, "Bea")
    assert.equal(bundle.members.length, 2)
  })
})

test("trips_set_theme_pack then get_trip_bundle shows the pack", async () => {
  await withFetch("tc_ada", async (tripId) => {
    const updated = await tripsSetThemePack({ host: "grok", tripId, themePack: "dusk-rose" })
    assert.deepEqual(updated, { tripId, themePack: "dusk-rose", scope_used: "propose" })
    assert.equal(Object.hasOwn(updated, "proposed_by"), false)
    assert.equal(Object.hasOwn(updated, "confirmed_by"), false)
    assert.equal(Object.hasOwn(updated, "pending_for"), false)
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle
    assert.equal(bundle.trip.themePack, "dusk-rose")
  })
})

test("trips_set_theme_pack null clears the pack in get_trip_bundle", async () => {
  await withFetch("tc_ada", async (tripId) => {
    await tripsSetThemePack({ host: "grok", tripId, themePack: "coastal-infra" })
    const cleared = await tripsSetThemePack({ host: "grok", tripId, themePack: null })
    assert.deepEqual(cleared, { tripId, themePack: null, scope_used: "propose" })
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle
    assert.equal(bundle.trip.themePack, null)
  })
})

type Plan = Bundle & {
  items: Array<{ title: string; startDate: string; endDate: string; location: string }>
}

function useKey(token: string) {
  process.env.TRAVEL_CALENDAR_API_KEY = token
}

function coupleTrip(items?: ItemSeed[]): TripSeed {
  return {
    ...lisbonTrip(),
    members: [
      { userId: "users_ada", role: "owner", displayName: "Ada" },
      { userId: "users_bea", role: "editor", displayName: "Bea" },
    ],
    ...(items ? { items } : {}),
  }
}

const dinner: ItemSeed = {
  title: "Dinner",
  startDate: "2026-05-02",
  endDate: "2026-05-02",
  location: "Lisbon",
  createdBy: "users_ada",
}

async function withTrips(trips: TripSeed[], run: (ids: { tripId: string; itemIds: string[] }) => Promise<void>) {
  const previous = process.env.TRAVEL_CALENDAR_API_KEY
  const harness = createAgentBundleHarness({ keys, trips })
  const original = globalThis.fetch
  globalThis.fetch = harness.fetch as typeof fetch
  try {
    await run({ tripId: harness.tripIds[0] ?? "", itemIds: harness.itemIds })
  } finally {
    globalThis.fetch = original
    if (previous === undefined) {
      delete process.env.TRAVEL_CALENDAR_API_KEY
    } else {
      process.env.TRAVEL_CALENDAR_API_KEY = previous
    }
  }
}

test("create_trip stays out of get_trip_bundle until a different person confirms", async () => {
  await withTrips([], async () => {
    useKey("tc_ada")
    const proposed = await createTrip({
      host: "grok",
      name: "Lisbon",
      startDate: "2026-05-01",
      endDate: "2026-05-08",
      displayName: "Ada",
    })
    assert.equal(proposed.status, "pending")
    assert.equal(proposed.tripId, null)
    useKey("tc_bea")
    const confirmed = await confirmTrip({
      host: "grok",
      proposalId: proposed.proposalId,
      displayName: "Bea",
    })
    assert.equal(confirmed.status, "confirmed")
    assert.equal(typeof confirmed.tripId, "string")
    useKey("tc_ada")
    const bundle = (await getTripBundle({ host: "grok", tripId: confirmed.tripId })) as Plan
    assert.equal(bundle.trip.name, "Lisbon")
    assert.equal(bundle.trip.startDate, "2026-05-01")
    assert.equal(bundle.trip.endDate, "2026-05-08")
    const ada = bundle.members.find((member) => member.userId === "users_ada")
    const bea = bundle.members.find((member) => member.userId === "users_bea")
    assert.equal(ada?.role, "owner")
    assert.equal(ada?.displayName, "Ada")
    assert.equal(bea?.role, "partner")
    assert.equal(bea?.displayName, "Bea")
    assert.equal(bundle.members.length, 2)
  })
})

test("update_trip changes get_trip_bundle only after a different person confirms", async () => {
  await withTrips([coupleTrip()], async ({ tripId }) => {
    useKey("tc_ada")
    const before = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(before.trip.name, "Lisbon")
    const proposed = await updateTrip({
      host: "grok",
      tripId,
      name: "Porto",
      startDate: "2026-06-01",
      endDate: "2026-06-04",
    })
    assert.equal(proposed.status, "pending")
    const pending = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(pending.trip.name, "Lisbon")
    assert.equal(pending.trip.startDate, before.trip.startDate)
    assert.equal(pending.trip.endDate, before.trip.endDate)
    useKey("tc_bea")
    const confirmed = await confirmTrip({ host: "grok", proposalId: proposed.proposalId })
    assert.equal(confirmed.status, "confirmed")
    useKey("tc_ada")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.trip.name, "Porto")
    assert.equal(after.trip.startDate, "2026-06-01")
    assert.equal(after.trip.endDate, "2026-06-04")
  })
})

test("rejecting an update leaves get_trip_bundle unchanged", async () => {
  await withTrips([coupleTrip()], async ({ tripId }) => {
    useKey("tc_ada")
    const before = (await getTripBundle({ host: "grok", tripId })) as Plan
    const proposed = await updateTrip({
      host: "grok",
      tripId,
      name: "Porto",
      startDate: "2026-06-01",
      endDate: "2026-06-04",
    })
    useKey("tc_bea")
    const rejected = await rejectTrip({ host: "grok", proposalId: proposed.proposalId })
    assert.equal(rejected.status, "rejected")
    useKey("tc_ada")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.trip.name, before.trip.name)
    assert.equal(after.trip.startDate, before.trip.startDate)
    assert.equal(after.trip.endDate, before.trip.endDate)
  })
})

test("items_add shows in get_trip_bundle only after a different person confirms", async () => {
  await withTrips([coupleTrip()], async ({ tripId }) => {
    useKey("tc_ada")
    const before = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(before.items.length, 0)
    const proposed = await addItem({
      host: "grok",
      tripId,
      title: "Dinner",
      startDate: "2026-05-02",
      endDate: "2026-05-02",
      location: "Lisbon",
    })
    assert.equal(proposed.status, "pending")
    const pending = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(pending.items.length, 0)
    useKey("tc_bea")
    const confirmed = await confirmItem({ host: "grok", proposalId: proposed.proposalId })
    assert.equal(confirmed.status, "confirmed")
    useKey("tc_ada")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.items.length, 1)
    assert.equal(after.items[0]?.title, "Dinner")
    assert.equal(after.items[0]?.startDate, "2026-05-02")
    assert.equal(after.items[0]?.endDate, "2026-05-02")
    assert.equal(after.items[0]?.location, "Lisbon")
  })
})

test("items_update changes get_trip_bundle only after a different person confirms", async () => {
  await withTrips([coupleTrip([dinner])], async ({ tripId, itemIds }) => {
    const itemId = itemIds[0]
    assert.ok(itemId)
    useKey("tc_ada")
    const before = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(before.items[0]?.title, "Dinner")
    const proposed = await updateItem({
      host: "grok",
      itemId,
      title: "Lunch",
      startDate: "2026-05-03",
      endDate: "2026-05-03",
      location: "Porto",
    })
    assert.equal(proposed.status, "pending")
    const pending = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(pending.items[0]?.title, "Dinner")
    assert.equal(pending.items[0]?.location, "Lisbon")
    useKey("tc_bea")
    const confirmed = await confirmItem({ host: "grok", proposalId: proposed.proposalId })
    assert.equal(confirmed.status, "confirmed")
    useKey("tc_ada")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.items.length, 1)
    assert.equal(after.items[0]?.title, "Lunch")
    assert.equal(after.items[0]?.startDate, "2026-05-03")
    assert.equal(after.items[0]?.location, "Porto")
  })
})

test("items_remove drops the item from get_trip_bundle only after a different person confirms", async () => {
  await withTrips([coupleTrip([dinner])], async ({ tripId, itemIds }) => {
    const itemId = itemIds[0]
    assert.ok(itemId)
    useKey("tc_ada")
    const proposed = await removeItem({ host: "grok", tripId, itemId })
    assert.equal(proposed.status, "pending")
    const pending = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(pending.items.length, 1)
    assert.equal(pending.items[0]?.title, "Dinner")
    useKey("tc_bea")
    const confirmed = await confirmItem({ host: "grok", proposalId: proposed.proposalId })
    assert.equal(confirmed.status, "confirmed")
    useKey("tc_ada")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.items.length, 0)
  })
})

test("a non-member trips_set_theme_pack leaves the pack and surfaces Trip not found", async () => {
  await withFetch("tc_cam", async (tripId) => {
    await assert.rejects(() => tripsSetThemePack({ host: "grok", tripId, themePack: "sage-coast" }), {
      message: "Trip not found",
    })
    process.env.TRAVEL_CALENDAR_API_KEY = "tc_ada"
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle
    assert.equal(bundle.trip.themePack, "golden-hour")
    assert.equal(bundle.trip.name, "Lisbon")
  })
})

test("gaps_claim is member-only and the bundle shows who has the hole", async () => {
  await withFetch("tc_ada", async (tripId) => {
    const home = (await gapsList({
      host: "grok",
      tripId,
      now: "2026-04-01T12:00:00.000Z",
      timeZone: "UTC",
    })) as { gaps: unknown[]; gapClaims: unknown[] }
    assert.ok(Array.isArray(home.gaps))
    assert.deepEqual(home.gapClaims, [])
    const claimed = (await gapsClaim({
      host: "grok",
      tripId,
      gapId: "night:2026-05-01",
      claimed: true,
    })) as { claimed: boolean; displayName: string; gapId: string }
    assert.equal(claimed.claimed, true)
    assert.equal(claimed.displayName, "Ada")
    assert.equal(claimed.gapId, "night:2026-05-01")
    const again = (await gapsClaim({
      host: "grok",
      tripId,
      gapId: "night:2026-05-01",
      claimed: true,
    })) as { claimed: boolean }
    assert.equal(again.claimed, true)
    const bundle = (await getTripBundle({ host: "grok", tripId })) as {
      gapClaims: Array<{ gapId: string; displayName: string; userId: string }>
    }
    assert.equal(bundle.gapClaims.length, 1)
    assert.equal(bundle.gapClaims[0]?.gapId, "night:2026-05-01")
    assert.equal(bundle.gapClaims[0]?.displayName, "Ada")
    assert.equal(bundle.gapClaims[0]?.userId, "users_ada")
    const released = (await gapsClaim({
      host: "grok",
      tripId,
      gapId: "night:2026-05-01",
      claimed: false,
    })) as { claimed: boolean }
    assert.equal(released.claimed, false)
    const after = (await getTripBundle({ host: "grok", tripId })) as { gapClaims: unknown[] }
    assert.deepEqual(after.gapClaims, [])
  })
})

test("a non-member cannot claim a hole", async () => {
  await withFetch("tc_bea", async (tripId) => {
    await assert.rejects(
      () => gapsClaim({ host: "grok", tripId, gapId: "night:2026-05-01", claimed: true }),
      { message: "Trip not found" },
    )
  })
})

const lisbonKeys = [
  { token: "tc_blake", userId: "users_blake", confirmEnabled: true },
  { token: "tc_marcus", userId: "users_marcus", confirmEnabled: true },
  { token: "tc_gus", userId: "users_gus", confirmEnabled: false },
  { token: "tc_tilly", userId: "users_tilly", confirmEnabled: true },
]

function lisbon26(members?: MemberSeed[]): TripSeed {
  return {
    name: "Lisbon '26",
    inviteCode: "lisbon26",
    startDate: "2026-05-01",
    endDate: "2026-05-08",
    createdBy: "users_blake",
    note: "Meet at the apartment after landing.",
    members: members ?? [
      { userId: "users_blake", role: "owner", displayName: "Blake Noodleman" },
      { userId: "users_marcus", role: "editor", displayName: "Marcus Pringle" },
      { userId: "users_gus", role: "partner", displayName: "Gus Butterfield" },
      { userId: "users_tilly", role: "viewer", displayName: "Tilly Fizz" },
    ],
    items: [
      {
        title: "TAP to Lisbon",
        startDate: "2026-05-01",
        endDate: "2026-05-01",
        location: "EWR",
        locationTo: "LIS",
        planType: "flight",
        startTime: "21:30",
        createdBy: "users_blake",
        proposedBy: "users_blake",
        confirmedBy: "users_marcus",
      },
      {
        title: "Alfama apartment",
        startDate: "2026-05-01",
        endDate: "2026-05-05",
        location: "Lisbon",
        planType: "stay",
        createdBy: "users_marcus",
        proposedBy: "users_marcus",
        confirmedBy: "users_blake",
        linkUrl: "https://example.com/alfama",
      },
      {
        title: "Tram 28",
        startDate: "2026-05-03",
        endDate: "2026-05-03",
        location: "Lisbon",
        planType: "place",
        createdBy: "users_gus",
        attendeeIds: ["users_gus", "users_tilly"],
      },
    ],
    ideas: [
      {
        text: "Pastéis in Belém",
        suggestedBy: "users_marcus",
        goUserIds: ["users_blake"],
        status: "open",
        suggestedDate: "2026-05-04",
      },
    ],
  }
}

async function withLisbon(
  trips: TripSeed[],
  run: (ids: { tripId: string; tripIds: string[] }) => Promise<void>,
) {
  const previous = process.env.TRAVEL_CALENDAR_API_KEY
  const harness = createAgentBundleHarness({ keys: lisbonKeys, trips })
  const original = globalThis.fetch
  globalThis.fetch = harness.fetch as typeof fetch
  try {
    const tripId = harness.tripIds[0]
    assert.ok(tripId)
    await run({ tripId, tripIds: harness.tripIds })
  } finally {
    globalThis.fetch = original
    if (previous === undefined) {
      delete process.env.TRAVEL_CALENDAR_API_KEY
    } else {
      process.env.TRAVEL_CALENDAR_API_KEY = previous
    }
  }
}

test("members.list and workspace.get emit public roles and scope_used", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_tilly")
    const listed = (await membersList({ host: "grok", tripId })) as {
      members: Array<{ userId: string; role: string; displayName: string }>
      scope_used: string
    }
    assert.equal(listed.scope_used, "read")
    assert.deepEqual(
      listed.members.map((member) => [member.displayName, member.role]),
      [
        ["Blake Noodleman", "owner"],
        ["Marcus Pringle", "partner"],
        ["Gus Butterfield", "partner"],
        ["Tilly Fizz", "viewer"],
      ],
    )
    const workspace = (await workspaceGet({ host: "grok", tripId })) as {
      role: string
      scopes: string[]
      confirmEnabled: boolean
      kind: string
      trip: { name: string }
      scope_used: string
    }
    assert.equal(workspace.scope_used, "read")
    assert.equal(workspace.role, "viewer")
    assert.equal(workspace.kind, "personal")
    assert.equal(workspace.trip.name, "Lisbon '26")
    assert.deepEqual(workspace.scopes, ["read", "propose", "confirm"])
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle & { scope_used: string }
    assert.equal(bundle.scope_used, "read")
    assert.equal(bundle.members.find((member) => member.userId === "users_marcus")?.role, "partner")
  })
})

test("a partner can invite, and trips_join still inserts a partner", async () => {
  await withLisbon(
    [lisbon26([{ userId: "users_blake", role: "owner", displayName: "Blake Noodleman" }])],
    async ({ tripId }) => {
      useKey("tc_blake")
      const invite = (await membersInvite({ host: "grok", tripId })) as {
        inviteCode: string
        joinPath: string
        scope_used: string
      }
      assert.equal(invite.scope_used, "propose")
      assert.equal(invite.inviteCode, "lisbon26")
      assert.equal(invite.joinPath, "/?join=lisbon26")
      useKey("tc_marcus")
      const joined = (await tripsJoin({
        host: "grok",
        inviteCode: invite.inviteCode,
        displayName: "Marcus Pringle",
      })) as { joined: string; role: string; displayName: string; scope_used: string }
      assert.equal(joined.joined, "inserted")
      assert.equal(joined.role, "partner")
      assert.equal(joined.displayName, "Marcus Pringle")
      assert.equal(joined.scope_used, "propose")
      const listed = (await membersList({ host: "grok", tripId })) as {
        members: Array<{ displayName: string; role: string }>
      }
      assert.equal(listed.members.some((member) => member.displayName === "Marcus Pringle" && member.role === "partner"), true)
    },
  )
})

test("a viewer cannot invite, mutate a plan, or confirm", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_marcus")
    const proposed = (await addItem({
      host: "grok",
      tripId,
      title: "Pastéis",
      startDate: "2026-05-02",
      endDate: "2026-05-02",
      location: "Lisbon",
    })) as { proposalId: string; scope_used: string }
    assert.equal(proposed.scope_used, "propose")
    useKey("tc_tilly")
    await assert.rejects(() => membersInvite({ host: "grok", tripId }), {
      message: "Member admin access required",
    })
    await assert.rejects(
      () =>
        addItem({
          host: "grok",
          tripId,
          title: "Viewer plan",
          startDate: "2026-05-03",
          endDate: "2026-05-03",
          location: "Lisbon",
        }),
      { message: "Writer access required" },
    )
    await assert.rejects(() => tripsSetThemePack({ host: "grok", tripId, themePack: "dusk-rose" }), {
      message: "Writer access required",
    })
    await assert.rejects(() => confirmItem({ host: "grok", proposalId: proposed.proposalId }), {
      message: "Writer access required",
    })
  })
})

test("the last owner cannot be removed or demoted", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    await assert.rejects(() => membersRemove({ host: "grok", tripId, userId: "users_blake" }), {
      message: "last_owner",
    })
    await assert.rejects(
      () => membersRole({ host: "grok", tripId, userId: "users_blake", role: "partner" }),
      { message: "last_owner" },
    )
    const again = (await membersRole({
      host: "grok",
      tripId,
      userId: "users_marcus",
      role: "partner",
    })) as { role: string; scope_used: string }
    assert.equal(again.role, "partner")
    assert.equal(again.scope_used, "propose")
    const removed = (await membersRemove({ host: "grok", tripId, userId: "users_tilly" })) as {
      userId: string
      scope_used: string
    }
    assert.equal(removed.userId, "users_tilly")
    assert.equal(removed.scope_used, "propose")
    const listed = (await membersList({ host: "grok", tripId })) as {
      members: Array<{ userId: string }>
    }
    assert.equal(listed.members.some((member) => member.userId === "users_tilly"), false)
  })
})

test("a third-party grant can read and propose, and confirm only after a member enables it", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    const created = (await agentsCreateGrant({ host: "grok", tripId, name: "Lisbon bot" })) as {
      grantId: string
      token: string
      scopes: string[]
      confirmEnabled: boolean
      scope_used: string
    }
    assert.equal(created.scope_used, "propose")
    assert.equal(created.token.startsWith("tg_"), true)
    assert.deepEqual(created.scopes, ["read", "propose"])
    assert.equal(created.confirmEnabled, false)
    const listed = (await agentsListGrants({ host: "grok", tripId })) as {
      grants: Array<{ id: string; name: string; keyPrefix: string; scopes: string[]; confirmEnabled: boolean }>
      scope_used: string
    }
    assert.equal(listed.scope_used, "propose")
    assert.equal(listed.grants.length, 1)
    assert.equal(listed.grants[0]?.id, created.grantId)
    assert.equal(listed.grants[0]?.name, "Lisbon bot")
    assert.equal(Object.hasOwn(listed.grants[0] ?? {}, "token"), false)

    useKey("tc_marcus")
    const proposed = (await addItem({
      host: "grok",
      tripId,
      title: "Tram 28",
      startDate: "2026-05-03",
      endDate: "2026-05-03",
      location: "Lisbon",
    })) as { proposalId: string }

    useKey(created.token)
    const bundle = (await getTripBundle({ host: "grok", tripId })) as Bundle & { scope_used: string }
    assert.equal(bundle.scope_used, "read")
    assert.equal(bundle.trip.name, "Lisbon '26")
    const grantPropose = (await addItem({
      host: "grok",
      tripId,
      title: "Grant plan",
      startDate: "2026-05-04",
      endDate: "2026-05-04",
      location: "Lisbon",
    })) as { scope_used: string }
    assert.equal(grantPropose.scope_used, "propose")
    await assert.rejects(() => confirmItem({ host: "grok", proposalId: proposed.proposalId }), {
      message: "propose_scope",
    })

    useKey("tc_gus")
    const enabled = (await agentsSetConfirm({
      host: "grok",
      tripId,
      grantId: created.grantId,
      confirm: true,
    })) as { grant: { confirmEnabled: boolean; scopes: string[] }; scope_used: string }
    assert.equal(enabled.scope_used, "propose")
    assert.equal(enabled.grant.confirmEnabled, true)
    assert.equal(enabled.grant.scopes.includes("confirm"), true)

    useKey(created.token)
    const confirmed = (await confirmItem({ host: "grok", proposalId: proposed.proposalId })) as {
      status: string
      scope_used: string
    }
    assert.equal(confirmed.status, "confirmed")
    assert.equal(confirmed.scope_used, "confirm")
    const after = (await getTripBundle({ host: "grok", tripId })) as Plan
    assert.equal(after.items.some((item) => item.title === "Tram 28"), true)
  })
})

test("a revoked grant cannot read or write", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    const created = (await agentsCreateGrant({ host: "grok", tripId, name: "Temp bot" })) as {
      grantId: string
      token: string
    }
    const revoked = (await agentsRevoke({ host: "grok", tripId, grantId: created.grantId })) as {
      grant: { revokedAt?: number }
      scope_used: string
    }
    assert.equal(revoked.scope_used, "propose")
    assert.equal(typeof revoked.grant.revokedAt, "number")
    const again = (await agentsRevoke({ host: "grok", tripId, grantId: created.grantId })) as {
      grant: { revokedAt?: number }
    }
    assert.equal(again.grant.revokedAt, revoked.grant.revokedAt)
    useKey(created.token)
    await assert.rejects(() => getTripBundle({ host: "grok", tripId }), { message: "Invalid API key" })
    await assert.rejects(
      () =>
        addItem({
          host: "grok",
          tripId,
          title: "After revoke",
          startDate: "2026-05-05",
          endDate: "2026-05-05",
          location: "Lisbon",
        }),
      { message: "Invalid API key" },
    )
  })
})

test("a grant cannot read another trip", async () => {
  await withLisbon(
    [
      lisbon26(),
      {
        name: "New York '27",
        inviteCode: "ny27",
        startDate: "2027-04-01",
        endDate: "2027-04-08",
        createdBy: "users_blake",
        members: [{ userId: "users_blake", role: "owner", displayName: "Blake Noodleman" }],
      },
    ],
    async ({ tripIds }) => {
      const lisbonId = tripIds[0]
      const yorkId = tripIds[1]
      assert.ok(lisbonId)
      assert.ok(yorkId)
      useKey("tc_blake")
      const created = (await agentsCreateGrant({
        host: "grok",
        tripId: lisbonId,
        name: "Lisbon only",
      })) as { token: string }
      useKey(created.token)
      await assert.rejects(() => getTripBundle({ host: "grok", tripId: yorkId }), {
        message: "Trip not found",
      })
    },
  )
})

test("a viewer cannot create or revoke a grant", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    const created = (await agentsCreateGrant({ host: "grok", tripId, name: "Keep" })) as { grantId: string }
    useKey("tc_tilly")
    await assert.rejects(() => agentsCreateGrant({ host: "grok", tripId, name: "Nope" }), {
      message: "Member admin access required",
    })
    await assert.rejects(() => agentsRevoke({ host: "grok", tripId, grantId: created.grantId }), {
      message: "Member admin access required",
    })
    await assert.rejects(() => agentsListGrants({ host: "grok", tripId }), {
      message: "Member admin access required",
    })
  })
})

test("memory.search returns matching plans from the shared trip and filters cleanly", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    const all = (await memorySearch({ host: "grok", tripId })) as {
      tripId: string
      matches: Array<{
        title: string
        kind: string
        proposedBy?: { displayName: string }
        confirmedBy?: { displayName: string }
        glance_url: string
        startTime?: string
      }>
      scope_used: string
    }
    assert.equal(all.scope_used, "read")
    assert.equal(all.tripId, tripId)
    assert.equal(all.matches.some((match) => match.title === "Alfama apartment"), true)
    const flight = all.matches.find((match) => match.title === "TAP to Lisbon")
    assert.equal(flight?.kind, "travel")
    assert.equal(flight?.proposedBy?.displayName, "Blake Noodleman")
    assert.equal(flight?.confirmedBy?.displayName, "Marcus Pringle")
    assert.equal(flight?.startTime, "21:30")
    assert.match(flight?.glance_url ?? "", /plan=/)

    const stay = (await memorySearch({ host: "grok", tripId, kind: "stay" })) as {
      matches: Array<{ title: string }>
      scope_used: string
    }
    assert.equal(stay.scope_used, "read")
    assert.deepEqual(
      stay.matches.map((match) => match.title),
      ["Alfama apartment"],
    )

    const dated = (await memorySearch({
      host: "grok",
      tripId,
      startDate: "2026-05-03",
      endDate: "2026-05-03",
      kind: "activity",
    })) as { matches: Array<{ title: string }> }
    assert.deepEqual(
      dated.matches.map((match) => match.title),
      ["Tram 28"],
    )

    const person = (await memorySearch({ host: "grok", tripId, person: "Tilly Fizz", kind: "activity" })) as {
      matches: Array<{ title: string }>
    }
    assert.deepEqual(
      person.matches.map((match) => match.title),
      ["Tram 28"],
    )

    useKey("tc_tilly")
    const viewer = (await memorySearch({ host: "grok", tripId, q: "alfama" })) as {
      matches: Array<{ title: string }>
      scope_used: string
    }
    assert.equal(viewer.scope_used, "read")
    assert.deepEqual(
      viewer.matches.map((match) => match.title),
      ["Alfama apartment"],
    )
  })
})

test("memory.export returns the shared trip memory without an external calendar write", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_marcus")
    const exported = (await memoryExport({ host: "grok", tripId, format: "ical" })) as {
      format: string
      memory: { trip: { name: string }; plans: Array<{ title: string }> }
      text: string
      ical: string
      scope_used: string
    }
    assert.equal(exported.scope_used, "read")
    assert.equal(exported.format, "ical")
    assert.equal(exported.memory.trip.name, "Lisbon '26")
    assert.equal(exported.memory.plans.some((plan) => plan.title === "Alfama apartment"), true)
    assert.match(exported.text, /Lisbon '26/)
    assert.match(exported.ical, /BEGIN:VCALENDAR/)
    assert.match(exported.ical, /Alfama apartment/)
    const bundle = (await getTripBundle({ host: "grok", tripId })) as { items: Array<{ title: string }> }
    assert.equal(bundle.items.some((item) => item.title === "Alfama apartment"), true)
  })
})

test("a trip grant can search and export, and a revoked grant cannot", async () => {
  await withLisbon([lisbon26()], async ({ tripId }) => {
    useKey("tc_blake")
    const created = (await agentsCreateGrant({ host: "grok", tripId, name: "Memory bot" })) as {
      grantId: string
      token: string
    }
    useKey(created.token)
    const searched = (await memorySearch({ host: "grok", tripId, q: "TAP" })) as {
      matches: Array<{ title: string }>
      scope_used: string
    }
    assert.equal(searched.scope_used, "read")
    assert.deepEqual(
      searched.matches.map((match) => match.title),
      ["TAP to Lisbon"],
    )
    const exported = (await memoryExport({ host: "grok", tripId })) as { scope_used: string; ical: string }
    assert.equal(exported.scope_used, "read")
    assert.match(exported.ical, /BEGIN:VCALENDAR/)

    useKey("tc_blake")
    await agentsRevoke({ host: "grok", tripId, grantId: created.grantId })
    useKey(created.token)
    await assert.rejects(() => memorySearch({ host: "grok", tripId }), { message: "Invalid API key" })
    await assert.rejects(() => memoryExport({ host: "grok", tripId }), { message: "Invalid API key" })
  })
})
