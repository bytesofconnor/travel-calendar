import { httpRouter } from "convex/server"

import { internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { httpAction } from "./_generated/server"
import type { ActionCtx } from "./_generated/server"
import { paymentUrlForUser } from "./access"
import { auth } from "./auth"
import {
  parseArchiveBody,
  parseConfirmBody,
  parseItemBody,
  parseRejectBody,
} from "./lib/agentProposalBody"
import { parseCreateBody, parseJoinBody, parseThemeBody, parseUpdateBody } from "./lib/agentTripBody"
import { parseGapClaimBody } from "./lib/gapClaimBody"
import { buildTripHome } from "../lib/trip-home/detect.ts"
import { parseHost } from "./lib/proposalTransition"
import { parseSearchQuery } from "./lib/tripSearch"
import { parseMemoryExportQuery, parseMemorySearchQuery } from "./lib/tripMemory"
import { verifyStripeSignature } from "./lib/stripeWebhook"

const http = httpRouter()

auth.addHttpRoutes(http)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Travel-Calendar-Host",
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  })
}

function extractBearer(request: Request): string | null {
  const header = request.headers.get("Authorization")
  if (!header) {
    return null
  }
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match?.[1]?.trim() ?? null
}

function paymentRequired(userId: Id<"users">) {
  return jsonResponse(
    {
      error: "payment_required",
      message: "Lifetime access required ($9.99 once).",
      paymentUrl: paymentUrlForUser(userId),
    },
    402,
  )
}

async function resolveAgent(ctx: ActionCtx, request: Request) {
  const token = extractBearer(request)
  if (!token) {
    return { ok: false as const, response: jsonResponse({ error: "Missing Bearer token" }, 401) }
  }

  const resolved = await ctx.runQuery(internal.agentKeys.resolveBearer, {
    bearerToken: token,
  })
  if (!resolved) {
    return { ok: false as const, response: jsonResponse({ error: "Invalid API key" }, 401) }
  }

  if (resolved.kind === "personal") {
    await ctx.runMutation(internal.agentKeys.touchLastUsed, {
      keyId: resolved.keyId,
    })
  } else {
    await ctx.runMutation(internal.agentGrants.touchLastUsed, {
      grantId: resolved.grantId,
    })
  }

  return { ok: true as const, principal: resolved }
}

function agentCall(principal: {
  userId: Id<"users">
  scopes: Array<"read" | "propose" | "confirm">
  kind: "personal" | "grant"
  tripId?: Id<"trips">
}) {
  return {
    userId: principal.userId,
    scopes: principal.scopes,
    ...(principal.kind === "grant" && principal.tripId ? { grantTripId: principal.tripId } : {}),
  }
}

function scopedJson(body: Record<string, unknown>, scopeUsed: "read" | "propose" | "confirm") {
  return jsonResponse({ ...body, scope_used: scopeUsed })
}

function agentError(error: string, userId: Id<"users">) {
  switch (error) {
    case "read_scope":
      return jsonResponse({ error: "read_scope" }, 403)
    case "propose_scope":
      return jsonResponse({ error: "propose_scope" }, 403)
    case "not_writer":
    case "viewer":
      return jsonResponse({ error: "Writer access required" }, 403)
    case "forbidden":
      return jsonResponse({ error: "Member admin access required" }, 403)
    case "not_owner":
      return jsonResponse({ error: "Owner access required" }, 403)
    case "last_owner":
      return jsonResponse({ error: "last_owner" }, 409)
    case "trip_not_found":
    case "not_found":
      return jsonResponse({ error: "Trip not found" }, 404)
    case "item_not_found":
      return jsonResponse({ error: "Item not found" }, 404)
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
    case "name_required":
      return jsonResponse({ error: "Name is required." }, 400)
    case "payment_required":
      return paymentRequired(userId)
    default:
      return jsonResponse({ error }, 400)
  }
}

function lastSegment(request: Request) {
  const segment = new URL(request.url).pathname.replace(/\/+$/, "").split("/").pop()
  if (!segment) {
    return null
  }
  return segment
}

function options(path: string) {
  http.route({
    path,
    method: "OPTIONS",
    handler: httpAction(async () => {
      return new Response(null, { status: 204, headers: corsHeaders })
    }),
  })
}

function optionsPrefix(pathPrefix: string) {
  http.route({
    pathPrefix,
    method: "OPTIONS",
    handler: httpAction(async () => {
      return new Response(null, { status: 204, headers: corsHeaders })
    }),
  })
}

async function openAgent(ctx: ActionCtx, request: Request) {
  const header = request.headers.get("X-Travel-Calendar-Host")
  const host = header === null ? null : parseHost(header)
  if (!host) {
    return { ok: false as const, response: jsonResponse({ error: "host_required" }, 400) }
  }
  const resolved = await resolveAgent(ctx, request)
  if (!resolved.ok) {
    return resolved
  }
  return { ok: true as const, host, principal: resolved.principal }
}

async function openPaidAgent(ctx: ActionCtx, request: Request) {
  const opened = await openAgent(ctx, request)
  if (!opened.ok) {
    return opened
  }
  const access = await ctx.runQuery(internal.access.checkForUser, {
    userId: opened.principal.userId,
  })
  if (!access.granted) {
    return { ok: false as const, response: paymentRequired(opened.principal.userId) }
  }
  return opened
}

async function readJson(request: Request) {
  try {
    return { ok: true as const, body: await request.json() }
  } catch {
    return { ok: false as const, response: jsonResponse({ error: "Invalid JSON." }, 400) }
  }
}

function definedArgs<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter((entry) => entry[1] !== undefined)) as T
}

function shellResponse(
  result: { ok: true; response: unknown } | { ok: false; error: string },
  userId: Id<"users">,
) {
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
      return paymentRequired(userId)
    case "host_required":
      return jsonResponse({ error: "host_required" }, 400)
    default:
      return jsonResponse({ error: "Invalid proposal." }, 400)
  }
}

http.route({
  path: "/stripe/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
    if (!webhookSecret) {
      return jsonResponse({ error: "Stripe not configured." }, 503)
    }

    let rawBody: string
    try {
      rawBody = await request.text()
    } catch {
      return jsonResponse({ error: "Could not read body." }, 400)
    }

    const signature = request.headers.get("stripe-signature")
    if (!signature) {
      return jsonResponse({ error: "Missing Stripe signature." }, 400)
    }

    if (!(await verifyStripeSignature(rawBody, signature, webhookSecret))) {
      return jsonResponse({ error: "Invalid signature." }, 400)
    }

    let event: { type: string; data: { object: Record<string, unknown> } }
    try {
      event = JSON.parse(rawBody) as typeof event
    } catch {
      return jsonResponse({ error: "Invalid JSON." }, 400)
    }

    if (event.type === "checkout.session.completed") {
      const userId = event.data.object["client_reference_id"]
      if (typeof userId === "string" && userId.length > 0) {
        await ctx.runMutation(internal.access.grantFromStripe, {
          userId: userId as Id<"users">,
        })
      }
    }

    return jsonResponse({ received: true })
  }),
})

options("/agent/v1/trips")
options("/agent/v1/join")
options("/agent/v1/theme")
options("/agent/v1/access")
options("/agent/v1/archive")
options("/agent/v1/confirm")
options("/agent/v1/confirm/pending")
options("/agent/v1/reject")
options("/agent/v1/items")
options("/agent/v1/gaps")
options("/agent/v1/gaps/claim")
options("/agent/v1/search/trips")
options("/agent/v1/memory/search")
options("/agent/v1/memory/export")
options("/agent/v1/members")
options("/agent/v1/members/invite")
options("/agent/v1/members/remove")
options("/agent/v1/members/role")
options("/agent/v1/workspace")
options("/agent/v1/agents/grants")
options("/agent/v1/agents/revoke")
options("/agent/v1/agents/confirm")
optionsPrefix("/agent/v1/trips/")
optionsPrefix("/agent/v1/trip/")
optionsPrefix("/agent/v1/item/")

http.route({
  path: "/agent/v1/access",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }

    const access = await ctx.runQuery(internal.access.checkForAgent, {
      userId: opened.principal.userId,
      scopes: opened.principal.scopes,
    })
    if (!access.ok) {
      return agentError(access.error, opened.principal.userId)
    }

    if (!access.required) {
      return scopedJson(
        { required: access.required, granted: access.granted, paymentUrl: access.paymentUrl },
        "read",
      )
    }

    return scopedJson(
      {
        required: access.required,
        granted: access.granted,
        paymentUrl: access.paymentUrl,
        price: { amount: 9.99, currency: "usd", interval: "once" },
      },
      "read",
    )
  }),
})

http.route({
  path: "/agent/v1/trips",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const listed = await ctx.runQuery(internal.agentReads.listTrips, agentCall(opened.principal))
    if (!listed.ok) {
      return agentError(listed.error, opened.principal.userId)
    }
    return scopedJson({ trips: listed.trips }, "read")
  }),
})

http.route({
  path: "/agent/v1/trips",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseCreateBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.proposals.proposeFromAgent, {
      ...agentCall(opened.principal),
      host: opened.host,
      target: "trip",
      op: "add",
      name: parsed.value.name,
      startDate: parsed.value.startDate,
      endDate: parsed.value.endDate,
      displayName: parsed.value.displayName,
    })
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  pathPrefix: "/agent/v1/trips/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const tripId = lastSegment(request)
    if (!tripId || tripId === "trips") {
      return jsonResponse({ error: "tripId required" }, 400)
    }
    const loaded = await ctx.runQuery(internal.agentReads.getBundle, {
      ...agentCall(opened.principal),
      tripId: tripId as Id<"trips">,
    })
    if (!loaded.ok) {
      return agentError(loaded.error, opened.principal.userId)
    }
    return scopedJson(loaded.bundle as unknown as Record<string, unknown>, "read")
  }),
})

http.route({
  pathPrefix: "/agent/v1/trips/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const tripId = lastSegment(request)
    if (!tripId || tripId === "trips") {
      return jsonResponse({ error: "tripId required" }, 400)
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseUpdateBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.proposals.proposeFromAgent, {
      ...agentCall(opened.principal),
      host: opened.host,
      target: "trip",
      op: "update",
      tripId,
      name: parsed.value.name,
      startDate: parsed.value.startDate,
      endDate: parsed.value.endDate,
    })
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  pathPrefix: "/agent/v1/trip/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const tripId = lastSegment(request)
    if (!tripId || tripId === "trip") {
      return jsonResponse({ error: "tripId required" }, 400)
    }
    const loaded = await ctx.runQuery(internal.trips.getForAgent, {
      ...agentCall(opened.principal),
      tripId,
    })
    if (!loaded.ok) {
      return agentError(loaded.error, opened.principal.userId)
    }
    return scopedJson(loaded.trip as unknown as Record<string, unknown>, "read")
  }),
})

http.route({
  path: "/agent/v1/search/trips",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const url = new URL(request.url)
    const parsed = parseSearchQuery({
      date: url.searchParams.get("date"),
      place: url.searchParams.get("place"),
      status: url.searchParams.get("status"),
    })
    if (!parsed.ok) {
      const error = parsed.error === "status_is_trip_status" ? "status_is_trip_status" : "Invalid search."
      return jsonResponse({ error }, 400)
    }
    const searched = await ctx.runQuery(
      internal.trips.searchForAgent,
      definedArgs({
        ...agentCall(opened.principal),
        date: parsed.query.date,
        place: parsed.query.place,
        status: parsed.query.status,
      }),
    )
    if (!searched.ok) {
      return agentError(searched.error, opened.principal.userId)
    }
    return scopedJson({ trips: searched.trips }, "read")
  }),
})

http.route({
  path: "/agent/v1/memory/search",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const url = new URL(request.url)
    const parsed = parseMemorySearchQuery({
      tripId: url.searchParams.get("tripId"),
      q: url.searchParams.get("q"),
      startDate: url.searchParams.get("startDate"),
      endDate: url.searchParams.get("endDate"),
      kind: url.searchParams.get("kind"),
      status: url.searchParams.get("status"),
      person: url.searchParams.get("person"),
    })
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const searched = await ctx.runQuery(
      internal.memory.searchForAgent,
      definedArgs({
        ...agentCall(opened.principal),
        tripId: parsed.query.tripId,
        q: parsed.query.q,
        startDate: parsed.query.startDate,
        endDate: parsed.query.endDate,
        kind: parsed.query.kind,
        status: parsed.query.status,
        person: parsed.query.person,
      }),
    )
    if (!searched.ok) {
      return agentError(searched.error, opened.principal.userId)
    }
    return scopedJson({ tripId: searched.tripId, matches: searched.matches }, "read")
  }),
})

http.route({
  path: "/agent/v1/memory/export",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const url = new URL(request.url)
    const parsed = parseMemoryExportQuery({
      tripId: url.searchParams.get("tripId"),
      format: url.searchParams.get("format"),
    })
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const exported = await ctx.runQuery(
      internal.memory.exportForAgent,
      definedArgs({
        ...agentCall(opened.principal),
        tripId: parsed.query.tripId,
        format: parsed.query.format,
      }),
    )
    if (!exported.ok) {
      return agentError(exported.error, opened.principal.userId)
    }
    return scopedJson(
      {
        tripId: exported.tripId,
        format: exported.format,
        memory: exported.memory,
        text: exported.text,
        ical: exported.ical,
      },
      "read",
    )
  }),
})

http.route({
  path: "/agent/v1/join",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseJoinBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.trips.joinForAgent, {
      ...agentCall(opened.principal),
      inviteCode: parsed.value.inviteCode,
      displayName: parsed.value.displayName,
    })
    if (!result.ok) {
      if (result.error === "payment_required") {
        return paymentRequired(opened.principal.userId)
      }
      if (result.error === "invite_not_found") {
        return jsonResponse({ error: "Invite code not found." }, 404)
      }
      if (result.error === "propose_scope") {
        return jsonResponse({ error: "propose_scope" }, 403)
      }
      return jsonResponse({ error: "Invite code and display name are required." }, 400)
    }
    return scopedJson(
      {
        tripId: result.tripId,
        joined: result.joined,
        role: result.role,
        displayName: result.displayName,
      },
      "propose",
    )
  }),
})

http.route({
  path: "/agent/v1/theme",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseThemeBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.trips.setThemePackForAgent, {
      ...agentCall(opened.principal),
      tripId: parsed.value.tripId,
      themePack: parsed.value.themePack,
    })
    if (!result.ok) {
      if (result.error === "not_found") {
        return jsonResponse({ error: "Trip not found" }, 404)
      }
      if (result.error === "not_writer" || result.error === "propose_scope") {
        return agentError(result.error, opened.principal.userId)
      }
      return jsonResponse({ error: "Invalid theme fields." }, 400)
    }
    return scopedJson(
      {
        tripId: result.tripId,
        themePack: result.themePack,
      },
      "propose",
    )
  }),
})

http.route({
  path: "/agent/v1/archive",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseArchiveBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.proposals.proposeFromAgent, {
      ...agentCall(opened.principal),
      host: opened.host,
      target: "trip",
      op: "archive",
      tripId: parsed.value.tripId,
    })
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  path: "/agent/v1/confirm",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseConfirmBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(
      internal.proposals.confirmFromAgent,
      definedArgs({
        ...agentCall(opened.principal),
        proposalId: parsed.value.proposalId as Id<"proposals">,
        expected: parsed.value.target,
        displayName: parsed.value.displayName,
        host: opened.host,
        confirmEnabled: opened.principal.confirmEnabled,
      }),
    )
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  path: "/agent/v1/reject",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseRejectBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const result = await ctx.runMutation(internal.proposals.rejectFromAgent, {
      ...agentCall(opened.principal),
      proposalId: parsed.value.proposalId as Id<"proposals">,
      host: opened.host,
      confirmEnabled: opened.principal.confirmEnabled,
    })
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  path: "/agent/v1/confirm/pending",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const pending = await ctx.runQuery(internal.proposals.listPendingForAgent, agentCall(opened.principal))
    if (!pending.ok) {
      return agentError(pending.error, opened.principal.userId)
    }
    return scopedJson({ proposals: pending.proposals }, "read")
  }),
})

http.route({
  path: "/agent/v1/items",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const tripId = new URL(request.url).searchParams.get("tripId")
    if (!tripId) {
      return jsonResponse({ error: "tripId required" }, 400)
    }
    const listed = await ctx.runQuery(internal.items.listForAgent, {
      ...agentCall(opened.principal),
      tripId,
    })
    if (!listed.ok) {
      return agentError(listed.error, opened.principal.userId)
    }
    return scopedJson({ items: listed.items }, "read")
  }),
})

http.route({
  path: "/agent/v1/items",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const body = await readJson(request)
    if (!body.ok) {
      return body.response
    }
    const parsed = parseItemBody(body.body)
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error }, 400)
    }
    const value = parsed.value
    const result = await ctx.runMutation(
      internal.proposals.proposeFromAgent,
      definedArgs({
        ...agentCall(opened.principal),
        host: opened.host,
        target: "item" as const,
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
      }),
    )
    return shellResponse(result, opened.principal.userId)
  }),
})

http.route({
  pathPrefix: "/agent/v1/item/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) {
      return opened.response
    }
    const itemId = lastSegment(request)
    if (!itemId || itemId === "item") {
      return jsonResponse({ error: "itemId required" }, 400)
    }
    const loaded = await ctx.runQuery(internal.items.getForAgent, {
      ...agentCall(opened.principal),
      itemId,
    })
    if (!loaded.ok) {
      return agentError(loaded.error, opened.principal.userId)
    }
    return scopedJson(loaded.item as unknown as Record<string, unknown>, "read")
  }),
})

http.route({
  path: "/agent/v1/gaps",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) return opened.response
    const url = new URL(request.url)
    const tripId = url.searchParams.get("tripId")
    if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
    const loaded = await ctx.runQuery(internal.agentReads.getBundle, {
      ...agentCall(opened.principal),
      tripId: tripId as Id<"trips">,
    })
    if (!loaded.ok) return agentError(loaded.error, opened.principal.userId)
    const bundle = loaded.bundle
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
        planType: item.planType,
        travelMode: item.travelMode,
        startTime: item.startTime,
        endTime: item.endTime,
        startTimeZone: item.startTimeZone,
        endTimeZone: item.endTimeZone,
      })),
      now: {
        instant: url.searchParams.get("now") ?? new Date().toISOString(),
        timeZone: url.searchParams.get("timeZone") ?? "UTC",
      },
    })
    return scopedJson({ ...home, gapClaims: bundle.gapClaims }, "read")
  }),
})

http.route({
  path: "/agent/v1/gaps/claim",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const parsed = parseGapClaimBody(body.body)
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, 400)
    const result = await ctx.runMutation(internal.gapClaims.setForAgent, {
      ...agentCall(opened.principal),
      tripId: parsed.value.tripId,
      gapId: parsed.value.gapId,
      claimed: parsed.value.claimed,
    })
    if (!result.ok) {
      if (result.error === "invalid_gap") return jsonResponse({ error: "Invalid gap fields." }, 400)
      if (result.error === "not_writer" || result.error === "propose_scope") {
        return agentError(result.error, opened.principal.userId)
      }
      return jsonResponse({ error: "Trip not found" }, 404)
    }
    return scopedJson(result.response as unknown as Record<string, unknown>, "propose")
  }),
})

http.route({
  path: "/agent/v1/members",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) return opened.response
    const tripId = new URL(request.url).searchParams.get("tripId")
    if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
    const result = await ctx.runQuery(internal.members.listForAgent, {
      ...agentCall(opened.principal),
      tripId,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ members: result.members }, "read")
  }),
})

http.route({
  path: "/agent/v1/members/invite",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const tripId = typeof body.body === "object" && body.body && "tripId" in body.body ? body.body.tripId : null
    if (typeof tripId !== "string" || !tripId) return jsonResponse({ error: "tripId required" }, 400)
    const result = await ctx.runQuery(internal.members.inviteForAgent, {
      ...agentCall(opened.principal),
      tripId,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson(
      {
        inviteCode: result.inviteCode,
        joinPath: result.joinPath,
        ...(result.inviteUrl ? { inviteUrl: result.inviteUrl } : {}),
      },
      "propose",
    )
  }),
})

http.route({
  path: "/agent/v1/members/remove",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
    if (!record || typeof record.tripId !== "string" || typeof record.userId !== "string") {
      return jsonResponse({ error: "tripId and userId required" }, 400)
    }
    const result = await ctx.runMutation(internal.members.removeForAgent, {
      ...agentCall(opened.principal),
      tripId: record.tripId,
      targetUserId: record.userId,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ userId: result.userId }, "propose")
  }),
})

http.route({
  path: "/agent/v1/members/role",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
    if (!record || typeof record.tripId !== "string" || typeof record.userId !== "string" || typeof record.role !== "string") {
      return jsonResponse({ error: "tripId, userId, and role required" }, 400)
    }
    const result = await ctx.runMutation(internal.members.roleForAgent, {
      ...agentCall(opened.principal),
      tripId: record.tripId,
      targetUserId: record.userId,
      role: record.role,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ userId: result.userId, role: result.role }, "propose")
  }),
})

http.route({
  path: "/agent/v1/workspace",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) return opened.response
    const tripId = new URL(request.url).searchParams.get("tripId")
    if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
    const result = await ctx.runQuery(internal.members.workspaceForAgentQuery, {
      ...agentCall(opened.principal),
      tripId,
      kind: opened.principal.kind,
      confirmEnabled: opened.principal.confirmEnabled,
      ...(opened.principal.kind === "grant" ? { grantId: opened.principal.grantId } : {}),
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson(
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
  }),
})

http.route({
  path: "/agent/v1/agents/grants",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const opened = await openPaidAgent(ctx, request)
    if (!opened.ok) return opened.response
    const tripId = new URL(request.url).searchParams.get("tripId")
    if (!tripId) return jsonResponse({ error: "tripId required" }, 400)
    const result = await ctx.runQuery(internal.agentGrants.listForAgent, {
      ...agentCall(opened.principal),
      tripId,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ grants: result.grants }, "propose")
  }),
})

http.route({
  path: "/agent/v1/agents/grants",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
    if (!record || typeof record.tripId !== "string" || typeof record.name !== "string") {
      return jsonResponse({ error: "tripId and name required" }, 400)
    }
    const result = await ctx.runMutation(internal.agentGrants.createForAgent, {
      ...agentCall(opened.principal),
      tripId: record.tripId,
      name: record.name,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson(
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
  }),
})

http.route({
  path: "/agent/v1/agents/revoke",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
    if (!body.ok) return body.response
    const record = body.body && typeof body.body === "object" ? (body.body as Record<string, unknown>) : null
    if (!record || typeof record.tripId !== "string" || typeof record.grantId !== "string") {
      return jsonResponse({ error: "tripId and grantId required" }, 400)
    }
    const result = await ctx.runMutation(internal.agentGrants.revokeForAgent, {
      ...agentCall(opened.principal),
      tripId: record.tripId,
      grantId: record.grantId,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ grant: result.grant }, "propose")
  }),
})

http.route({
  path: "/agent/v1/agents/confirm",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const opened = await openAgent(ctx, request)
    if (!opened.ok) return opened.response
    const body = await readJson(request)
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
    const result = await ctx.runMutation(internal.agentGrants.setConfirmForAgent, {
      ...agentCall(opened.principal),
      tripId: record.tripId,
      grantId: record.grantId,
      confirm: record.confirm,
    })
    if (!result.ok) return agentError(result.error, opened.principal.userId)
    return scopedJson({ grant: result.grant }, "propose")
  }),
})

export default http
