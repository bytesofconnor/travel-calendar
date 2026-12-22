#!/usr/bin/env node
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { Server } from "@modelcontextprotocol/sdk/server/index.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js"
import { parseJoinToolInput, parseThemeToolInput, themePackIds } from "./toolInputs.mjs"

const siteUrl = (process.env.TRAVEL_CALENDAR_SITE_URL ?? "").replace(/\/$/, "")
const apiKey = process.env.TRAVEL_CALENDAR_API_KEY ?? ""
const HOST_HEADER = "X-Travel-Calendar-Host"
const HOST_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/

const secondPropose =
  "A second call inserts a second pending row. Nothing becomes the shared plan until a different person confirms."
const proposeOnly = "A propose-only key cannot confirm."

function isProcessEntry() {
  const entry = process.argv[1]
  if (!entry) {
    return false
  }
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(entry)
  } catch {
    return false
  }
}

if (isProcessEntry() && (!siteUrl || !apiKey)) {
  console.error(
    "Missing TRAVEL_CALENDAR_SITE_URL or TRAVEL_CALENDAR_API_KEY. See mcp/travel-calendar/README.md",
  )
  process.exit(1)
}

function requireHost(input) {
  if (typeof input?.host !== "string") {
    throw new Error("host_required")
  }
  const host = input.host.trim().toLowerCase()
  if (!HOST_PATTERN.test(host)) {
    throw new Error("host_required")
  }
  return host
}

function currentApiKey() {
  return process.env.TRAVEL_CALENDAR_API_KEY ?? ""
}

async function agentFetch(path, init) {
  const host = requireHost(init)
  const headers = {
    Authorization: `Bearer ${currentApiKey()}`,
    Accept: "application/json",
    [HOST_HEADER]: host,
  }
  const method = init?.method ?? "GET"
  let payload
  if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(init.body)
  }
  const response = await fetch(`${siteUrl}${path}`, {
    method,
    headers,
    body: payload,
  })
  const text = await response.text()
  let body
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = { raw: text }
  }
  if (!response.ok) {
    if (
      response.status === 402 &&
      body &&
      typeof body === "object" &&
      body.error === "payment_required"
    ) {
      const url = body.paymentUrl ? `\nPay here: ${body.paymentUrl}` : ""
      throw new Error(
        `${body.message ?? "Lifetime access required ($9.99 once)."}${url}`,
      )
    }
    const message =
      body && typeof body === "object" && "error" in body
        ? String(body.error)
        : `HTTP ${response.status}`
    throw new Error(message)
  }
  return body
}

function requireId(input, field) {
  if (typeof input?.[field] !== "string" || !input[field].trim()) {
    throw new Error(`${field} is required`)
  }
  return input[field].trim()
}

function requireTripFields(input, fields) {
  for (const field of fields) {
    if (typeof input?.[field] !== "string") {
      throw new Error("Invalid trip fields.")
    }
  }
}

async function proposeTrip(input, op) {
  const host = requireHost(input)
  if (op === "add") {
    requireTripFields(input, ["name", "startDate", "endDate", "displayName"])
    return await agentFetch("/agent/v1/trips", {
      method: "POST",
      host,
      body: {
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        displayName: input.displayName,
      },
    })
  }
  if (op === "update") {
    const tripId = requireId(input, "tripId")
    requireTripFields(input, ["name", "startDate", "endDate"])
    return await agentFetch(`/agent/v1/trips/${encodeURIComponent(tripId)}`, {
      method: "PUT",
      host,
      body: {
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    })
  }
  if (op === "archive") {
    const tripId = requireId(input, "tripId")
    return await agentFetch("/agent/v1/archive", {
      method: "POST",
      host,
      body: { tripId },
    })
  }
  throw new Error("Invalid trip fields.")
}

function optionalItemFields(input) {
  const body = {}
  for (const field of ["notes", "linkLabel", "linkUrl", "locationTo"]) {
    if (input?.[field] === undefined) {
      continue
    }
    if (typeof input[field] !== "string") {
      throw new Error("Invalid item fields.")
    }
    body[field] = input[field]
  }
  return body
}

function itemContent(input) {
  for (const field of ["title", "startDate", "endDate", "location"]) {
    if (typeof input?.[field] !== "string") {
      throw new Error("Invalid item fields.")
    }
  }
  return {
    title: input.title,
    startDate: input.startDate,
    endDate: input.endDate,
    location: input.location,
    ...optionalItemFields(input),
  }
}

async function proposeItem(input, op) {
  const host = requireHost(input)
  if (op === "add") {
    if (typeof input?.tripId !== "string") {
      throw new Error("Invalid item fields.")
    }
    return await agentFetch("/agent/v1/items", {
      method: "POST",
      host,
      body: { op: "add", tripId: input.tripId, ...itemContent(input) },
    })
  }
  if (op === "update") {
    if (typeof input?.itemId !== "string") {
      throw new Error("Invalid item fields.")
    }
    return await agentFetch("/agent/v1/items", {
      method: "POST",
      host,
      body: { op: "update", itemId: input.itemId, ...itemContent(input) },
    })
  }
  if (op === "remove") {
    if (typeof input?.tripId !== "string" || typeof input?.itemId !== "string") {
      throw new Error("Invalid item fields.")
    }
    return await agentFetch("/agent/v1/items", {
      method: "POST",
      host,
      body: { op: "remove", tripId: input.tripId, itemId: input.itemId },
    })
  }
  throw new Error("Invalid item fields.")
}

async function confirmTarget(input, target) {
  const host = requireHost(input)
  if (typeof input?.proposalId !== "string" || !input.proposalId) {
    throw new Error("Invalid confirm fields.")
  }
  const body = { proposalId: input.proposalId, target }
  if (input.displayName !== undefined) {
    if (typeof input.displayName !== "string") {
      throw new Error("Invalid confirm fields.")
    }
    body.displayName = input.displayName
  }
  return await agentFetch("/agent/v1/confirm", { method: "POST", host, body })
}

async function rejectProposal(input) {
  const host = requireHost(input)
  if (typeof input?.proposalId !== "string" || !input.proposalId) {
    throw new Error("Invalid reject fields.")
  }
  return await agentFetch("/agent/v1/reject", {
    method: "POST",
    host,
    body: { proposalId: input.proposalId },
  })
}

function searchPath(input) {
  const params = new URLSearchParams()
  for (const field of ["date", "place", "status"]) {
    if (input?.[field] === undefined) {
      continue
    }
    if (typeof input[field] !== "string") {
      throw new Error("Invalid search.")
    }
    params.set(field, input[field])
  }
  const query = params.toString()
  return query ? `/agent/v1/search/trips?${query}` : "/agent/v1/search/trips"
}

export async function createTrip(input) {
  return await proposeTrip(input, "add")
}

export async function updateTrip(input) {
  return await proposeTrip(input, "update")
}

export async function tripsJoin(input) {
  const parsed = parseJoinToolInput(input)
  return await agentFetch("/agent/v1/join", {
    method: "POST",
    host: parsed.host,
    body: {
      inviteCode: parsed.inviteCode,
      displayName: parsed.displayName,
    },
  })
}

export async function tripsSetThemePack(input) {
  const parsed = parseThemeToolInput(input)
  return await agentFetch("/agent/v1/theme", {
    method: "POST",
    host: parsed.host,
    body: {
      tripId: parsed.tripId,
      themePack: parsed.themePack,
    },
  })
}

export async function getTripBundle(input) {
  return await agentFetch(`/agent/v1/trips/${encodeURIComponent(requireId(input, "tripId"))}`, {
    method: "GET",
    host: requireHost(input),
  })
}

function optionalParam(params, input, field) {
  if (typeof input?.[field] === "string" && input[field].trim()) {
    params.set(field, input[field].trim())
  }
}

export async function memorySearch(input) {
  const params = new URLSearchParams({ tripId: requireId(input, "tripId") })
  optionalParam(params, input, "q")
  optionalParam(params, input, "startDate")
  optionalParam(params, input, "endDate")
  optionalParam(params, input, "kind")
  optionalParam(params, input, "status")
  optionalParam(params, input, "person")
  return await agentFetch(`/agent/v1/memory/search?${params.toString()}`, {
    method: "GET",
    host: requireHost(input),
  })
}

export async function memoryExport(input) {
  const params = new URLSearchParams({ tripId: requireId(input, "tripId") })
  optionalParam(params, input, "format")
  return await agentFetch(`/agent/v1/memory/export?${params.toString()}`, {
    method: "GET",
    host: requireHost(input),
  })
}

export async function gapsList(input) {
  const host = requireHost(input)
  const params = new URLSearchParams({ tripId: requireId(input, "tripId") })
  if (input?.now !== undefined) {
    if (typeof input.now !== "string") throw new Error("Invalid gap fields.")
    params.set("now", input.now)
  }
  if (input?.timeZone !== undefined) {
    if (typeof input.timeZone !== "string") throw new Error("Invalid gap fields.")
    params.set("timeZone", input.timeZone)
  }
  return await agentFetch(`/agent/v1/gaps?${params}`, { method: "GET", host })
}

export async function gapsClaim(input) {
  const host = requireHost(input)
  if (typeof input?.claimed !== "boolean") throw new Error("Invalid gap fields.")
  return await agentFetch("/agent/v1/gaps/claim", {
    method: "POST",
    host,
    body: {
      tripId: requireId(input, "tripId"),
      gapId: requireId(input, "gapId"),
      claimed: input.claimed,
    },
  })
}

export async function addItem(input) {
  return await proposeItem(input, "add")
}

export async function updateItem(input) {
  return await proposeItem(input, "update")
}

export async function removeItem(input) {
  return await proposeItem(input, "remove")
}

export async function confirmTrip(input) {
  return await confirmTarget(input, "trip")
}

export async function confirmItem(input) {
  return await confirmTarget(input, "item")
}

export async function rejectTrip(input) {
  return await rejectProposal(input)
}

export async function confirmPending(input) {
  const host = requireHost(input)
  return await agentFetch("/agent/v1/confirm/pending", { method: "GET", host })
}

export async function membersList(input) {
  return await agentFetch(`/agent/v1/members?tripId=${encodeURIComponent(requireId(input, "tripId"))}`, {
    method: "GET",
    host: requireHost(input),
  })
}

export async function membersInvite(input) {
  return await agentFetch("/agent/v1/members/invite", {
    method: "POST",
    host: requireHost(input),
    body: { tripId: requireId(input, "tripId") },
  })
}

export async function membersRemove(input) {
  return await agentFetch("/agent/v1/members/remove", {
    method: "POST",
    host: requireHost(input),
    body: { tripId: requireId(input, "tripId"), userId: requireId(input, "userId") },
  })
}

export async function membersRole(input) {
  return await agentFetch("/agent/v1/members/role", {
    method: "POST",
    host: requireHost(input),
    body: {
      tripId: requireId(input, "tripId"),
      userId: requireId(input, "userId"),
      role: requireId(input, "role"),
    },
  })
}

export async function workspaceGet(input) {
  return await agentFetch(`/agent/v1/workspace?tripId=${encodeURIComponent(requireId(input, "tripId"))}`, {
    method: "GET",
    host: requireHost(input),
  })
}

export async function agentsListGrants(input) {
  return await agentFetch(`/agent/v1/agents/grants?tripId=${encodeURIComponent(requireId(input, "tripId"))}`, {
    method: "GET",
    host: requireHost(input),
  })
}

export async function agentsCreateGrant(input) {
  return await agentFetch("/agent/v1/agents/grants", {
    method: "POST",
    host: requireHost(input),
    body: { tripId: requireId(input, "tripId"), name: requireId(input, "name") },
  })
}

export async function agentsRevoke(input) {
  return await agentFetch("/agent/v1/agents/revoke", {
    method: "POST",
    host: requireHost(input),
    body: { tripId: requireId(input, "tripId"), grantId: requireId(input, "grantId") },
  })
}

export async function agentsSetConfirm(input) {
  if (typeof input?.confirm !== "boolean") {
    throw new Error("confirm is required")
  }
  return await agentFetch("/agent/v1/agents/confirm", {
    method: "POST",
    host: requireHost(input),
    body: {
      tripId: requireId(input, "tripId"),
      grantId: requireId(input, "grantId"),
      confirm: input.confirm,
    },
  })
}

const hostField = {
  type: "string",
  description: "Agent host name. Sent as X-Travel-Calendar-Host, never in the JSON body.",
}

function toolSchema(properties, required) {
  return {
    type: "object",
    properties: { host: hostField, ...properties },
    required: ["host", ...required],
    additionalProperties: false,
  }
}

const tripIdField = { type: "string", description: "Convex trip document id" }
const itemIdField = { type: "string", description: "Convex trip item document id" }
const proposalIdField = { type: "string", description: "Proposal id" }
const dateField = { type: "string", description: "Date, YYYY-MM-DD" }
const displayNameField = {
  type: "string",
  description: "Name stored on the membership when a trip add is confirmed",
}

const itemProperties = {
  tripId: tripIdField,
  itemId: itemIdField,
  title: { type: "string" },
  startDate: dateField,
  endDate: dateField,
  location: { type: "string" },
  notes: { type: "string" },
  linkLabel: { type: "string" },
  linkUrl: { type: "string" },
  locationTo: { type: "string" },
}

const toolRegistry = [
  {
    name: "check_access",
    description:
      "Check whether the server requires payment. When required is false, the user can continue. When required is true and granted is false, returns a Stripe paymentUrl ($9.99 once). Requires host.",
    inputSchema: toolSchema({}, []),
    call: (args) => agentFetch("/agent/v1/access", { method: "GET", host: requireHost(args) }),
  },
  {
    name: "list_trips",
    description:
      "List trips the authenticated user can access. Skips archived trips. Requires lifetime access and host.",
    inputSchema: toolSchema({}, []),
    call: (args) => agentFetch("/agent/v1/trips", { method: "GET", host: requireHost(args) }),
  },
  {
    name: "trips_get",
    description:
      "Load one trip by id, including an archived trip. Requires lifetime access and host.",
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) =>
      agentFetch(`/agent/v1/trip/${encodeURIComponent(requireId(args, "tripId"))}`, {
        method: "GET",
        host: requireHost(args),
      }),
  },
  {
    name: "trips_search",
    description:
      "Filter trips by date (YYYY-MM-DD, inclusive on the trip or an item), place (location or locationTo), or status (active or archived). Omitted status means active. No date, place, or status returns no trips. Pending is not a trip status. Requires lifetime access and host.",
    inputSchema: toolSchema(
      {
        date: dateField,
        place: { type: "string" },
        status: { type: "string", description: "active or archived" },
      },
      [],
    ),
    call: (args) => agentFetch(searchPath(args), { method: "GET", host: requireHost(args) }),
  },
  {
    name: "trips_join",
    description:
      'Join a trip with an invite code. The membership is written immediately as "partner". A second call keeps the stored role and display name. An owner who submits their own code stays owner. Requires host.',
    inputSchema: toolSchema(
      {
        inviteCode: { type: "string", description: "Invite code" },
        displayName: { type: "string", description: "Name stored when this user is a new member" },
      },
      ["inviteCode", "displayName"],
    ),
    call: (args) => tripsJoin(args),
  },
  {
    name: "trips_set_theme_pack",
    description:
      "Set the trip theme pack, or pass null to clear it. A writer can set it. A viewer cannot. There is no paywall. A missing trip or a non-member is Trip not found. Requires host.",
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        themePack: {
          anyOf: [{ type: "string", enum: themePackIds }, { type: "null" }],
          description: "Theme pack id, or null to clear the pack",
        },
      },
      ["tripId", "themePack"],
    ),
    call: (args) => tripsSetThemePack(args),
  },
  {
    name: "create_trip",
    description: `Propose a new trip. Does not insert the trip until a different person confirms. ${secondPropose} Requires lifetime access and host. displayName is stored on the owner membership when the proposal is confirmed.`,
    inputSchema: toolSchema(
      {
        name: { type: "string" },
        startDate: dateField,
        endDate: dateField,
        displayName: displayNameField,
      },
      ["name", "startDate", "endDate", "displayName"],
    ),
    call: (args) => createTrip(args),
  },
  {
    name: "update_trip",
    description: `Propose replacing the trip name, start date, and end date. Send all three. ${secondPropose} The API key's user must be an owner when the proposal is applied. Does not check lifetime access. Requires host.`,
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        name: { type: "string" },
        startDate: dateField,
        endDate: dateField,
      },
      ["tripId", "name", "startDate", "endDate"],
    ),
    call: (args) => updateTrip(args),
  },
  {
    name: "trips_archive",
    description: `Propose archiving a trip. The trip stays active until someone else on the trip confirms. ${secondPropose} Requires lifetime access and host.`,
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => proposeTrip(args, "archive"),
  },
  {
    name: "trips_propose",
    description: `Propose a trip add, update, or archive. op is add, update, or archive. Same propose path as create_trip, update_trip, and trips_archive. ${secondPropose} Requires host.`,
    inputSchema: toolSchema(
      {
        op: { type: "string", description: "add, update, or archive" },
        tripId: tripIdField,
        name: { type: "string" },
        startDate: dateField,
        endDate: dateField,
        displayName: displayNameField,
      },
      ["op"],
    ),
    call: (args) => {
      const op = args?.op
      if (op !== "add" && op !== "update" && op !== "archive") {
        throw new Error("Invalid trip fields.")
      }
      return proposeTrip(args, op)
    },
  },
  {
    name: "trips_confirm",
    description: `Confirm a pending trip proposal. ${proposeOnly} You cannot confirm your own proposal. Trip add requires displayName. Confirming an already confirmed proposal returns that row and does not insert the trip again. Requires lifetime access and host.`,
    inputSchema: toolSchema(
      { proposalId: proposalIdField, displayName: displayNameField },
      ["proposalId"],
    ),
    call: (args) => confirmTrip(args),
  },
  {
    name: "trips_reject",
    description:
      "Reject a pending trip proposal, or withdraw one you proposed. A confirmed proposal stays confirmed. Requires lifetime access and host.",
    inputSchema: toolSchema({ proposalId: proposalIdField }, ["proposalId"]),
    call: (args) => rejectTrip(args),
  },
  {
    name: "items_list",
    description: "List calendar items on a trip. Requires lifetime access and host.",
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) =>
      agentFetch(`/agent/v1/items?tripId=${encodeURIComponent(requireId(args, "tripId"))}`, {
        method: "GET",
        host: requireHost(args),
      }),
  },
  {
    name: "items_get",
    description: "Load one calendar item by id. Requires lifetime access and host.",
    inputSchema: toolSchema({ itemId: itemIdField }, ["itemId"]),
    call: (args) =>
      agentFetch(`/agent/v1/item/${encodeURIComponent(requireId(args, "itemId"))}`, {
        method: "GET",
        host: requireHost(args),
      }),
  },
  {
    name: "items_add",
    description: `Propose adding a calendar item. ${secondPropose} Requires lifetime access and host.`,
    inputSchema: toolSchema(itemProperties, ["tripId", "title", "startDate", "endDate", "location"]),
    call: (args) => addItem(args),
  },
  {
    name: "items_update",
    description: `Propose replacing a calendar item. Send the full field set. ${secondPropose} Requires lifetime access and host.`,
    inputSchema: toolSchema(itemProperties, ["itemId", "title", "startDate", "endDate", "location"]),
    call: (args) => updateItem(args),
  },
  {
    name: "items_remove",
    description: `Propose removing a calendar item. The item stays until someone else on the trip confirms. ${secondPropose} Requires lifetime access and host.`,
    inputSchema: toolSchema({ tripId: tripIdField, itemId: itemIdField }, ["tripId", "itemId"]),
    call: (args) => removeItem(args),
  },
  {
    name: "items_propose",
    description: `Propose an item add, update, or remove. op is add, update, or remove. Same propose path as items_add, items_update, and items_remove. ${secondPropose} Requires lifetime access and host.`,
    inputSchema: toolSchema(
      { op: { type: "string", description: "add, update, or remove" }, ...itemProperties },
      ["op"],
    ),
    call: (args) => {
      const op = args?.op
      if (op !== "add" && op !== "update" && op !== "remove") {
        throw new Error("Invalid item fields.")
      }
      return proposeItem(args, op)
    },
  },
  {
    name: "items_confirm",
    description: `Confirm a pending item proposal. ${proposeOnly} You cannot confirm your own proposal. Confirming an already confirmed proposal returns that row and does not apply it again. Requires lifetime access and host.`,
    inputSchema: toolSchema({ proposalId: proposalIdField }, ["proposalId"]),
    call: (args) => confirmItem(args),
  },
  {
    name: "confirm_pending",
    description:
      "List pending proposals this user can see. Each row has row_text, glance_url, proposed_by, confirmed_by, and pending_for. Requires lifetime access and host.",
    inputSchema: toolSchema({}, []),
    call: (args) => confirmPending(args),
  },
  {
    name: "gaps_list",
    description:
      "List what's next and the holes on a trip: uncovered nights, conflicts, empty days, and stays that miss the flights. Includes who claimed each hole. Requires lifetime access and host.",
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        now: { type: "string", description: "ISO instant used for the countdown. Defaults to the server clock." },
        timeZone: { type: "string", description: "IANA zone for the countdown. Defaults to UTC." },
      },
      ["tripId"],
    ),
    call: (args) => gapsList(args),
  },
  {
    name: "gaps_claim",
    description:
      "Claim or release a trip hole. claimed true means this member has it. One member holds each hole. Members only. Requires lifetime access and host.",
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        gapId: { type: "string", description: "Stable hole id from gaps_list" },
        claimed: { type: "boolean" },
      },
      ["tripId", "gapId", "claimed"],
    ),
    call: (args) => gapsClaim(args),
  },
  {
    name: "memory.search",
    description:
      "Search shared trip memory: stays, travel, activities, notes, ideas, and the trip note. Filters are q, startDate, endDate, kind, status, and person. Returns structured matches with who proposed or confirmed, dates, times, place, links, glance_url, and scope_used. Needs read. Requires lifetime access and host.",
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        q: { type: "string", description: "Text query across titles, notes, places, and links" },
        startDate: dateField,
        endDate: dateField,
        kind: { type: "string", description: "stay, travel, activity, note, idea, or trip_note" },
        status: { type: "string", description: "Idea status: open or placed" },
        person: { type: "string", description: "Member user id or display name" },
      },
      ["tripId"],
    ),
    call: (args) => memorySearch(args),
  },
  {
    name: "memory.export",
    description:
      "Export the shared trip memory as structured JSON, readable text, and iCal text. Does not write to Google Calendar, Apple Calendar, or Outlook. Needs read. format is json, text, or ical. Requires lifetime access and host.",
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        format: { type: "string", description: "json, text, or ical. Defaults to json." },
      },
      ["tripId"],
    ),
    call: (args) => memoryExport(args),
  },
  {
    name: "get_trip_bundle",
    description:
      "Load a trip bundle: trip metadata, members, calendar items, notes, and packing list. An archived trip is included when requested by id. Requires lifetime access and host.",
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => getTripBundle(args),
  },
  {
    name: "members.list",
    description:
      'List members on a trip, including a viewer. Each role is owner, "partner", or viewer. Requires lifetime access and host.',
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => membersList(args),
  },
  {
    name: "members.invite",
    description:
      'Return the trip invite code, joinPath /?join=<code>, and inviteUrl when SITE_URL is set. Owner or "partner" only. Requires host.',
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => membersInvite(args),
  },
  {
    name: "members.remove",
    description:
      "Remove a member from the trip. Owner only. Cannot remove the last owner. Deletes that member's calendar feed and gap claims. Requires host.",
    inputSchema: toolSchema(
      { tripId: tripIdField, userId: { type: "string", description: "Convex user document id" } },
      ["tripId", "userId"],
    ),
    call: (args) => membersRemove(args),
  },
  {
    name: "members.role",
    description:
      'Set a member role to owner, "partner", or viewer. Owner only. Cannot demote the last owner. Idempotent when the role is already set. Requires host.',
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        userId: { type: "string", description: "Convex user document id" },
        role: { type: "string", description: 'owner, "partner", or viewer' },
      },
      ["tripId", "userId", "role"],
    ),
    call: (args) => membersRole(args),
  },
  {
    name: "workspace.get",
    description:
      "Load trip context, the caller public role, and the active scopes for this key or grant. Requires lifetime access and host.",
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => workspaceGet(args),
  },
  {
    name: "agents.list_grants",
    description:
      'List trip grant metadata: id, name, keyPrefix, scopes, confirmEnabled, createdAt, revokedAt. Owner or "partner" only. Requires lifetime access and host.',
    inputSchema: toolSchema({ tripId: tripIdField }, ["tripId"]),
    call: (args) => agentsListGrants(args),
  },
  {
    name: "agents.create_grant",
    description:
      'Create a trip-scoped grant and return the plaintext token once. Default scopes are read and propose. Confirm stays off until an owner or "partner" enables it. Requires host.',
    inputSchema: toolSchema(
      { tripId: tripIdField, name: { type: "string", description: "Grant name" } },
      ["tripId", "name"],
    ),
    call: (args) => agentsCreateGrant(args),
  },
  {
    name: "agents.revoke",
    description:
      'Revoke a trip grant. Owner or "partner" only. Idempotent. A revoked grant cannot read or write. Requires host.',
    inputSchema: toolSchema(
      { tripId: tripIdField, grantId: { type: "string", description: "Grant document id" } },
      ["tripId", "grantId"],
    ),
    call: (args) => agentsRevoke(args),
  },
  {
    name: "agents.set_confirm",
    description:
      'Turn confirm on or off for a trip grant. Owner or "partner" only. Enabling adds confirm to scopes. Disabling removes it. Requires host.',
    inputSchema: toolSchema(
      {
        tripId: tripIdField,
        grantId: { type: "string", description: "Grant document id" },
        confirm: { type: "boolean" },
      },
      ["tripId", "grantId", "confirm"],
    ),
    call: (args) => agentsSetConfirm(args),
  },
]

const server = new Server(
  { name: "travel-calendar", version: "0.1.0" },
  { capabilities: { tools: {} } },
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: toolRegistry.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  })),
}))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params
  const tool = toolRegistry.find((entry) => entry.name === name)
  try {
    if (!tool) {
      throw new Error(`Unknown tool: ${name}`)
    }
    const data = await tool.call(args ?? {})
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      isError: true,
      content: [{ type: "text", text: message }],
    }
  }
})

if (isProcessEntry()) {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
