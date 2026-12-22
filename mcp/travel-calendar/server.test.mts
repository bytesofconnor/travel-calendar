import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import test from "node:test"

process.env.TRAVEL_CALENDAR_SITE_URL = "https://example.convex.site"
process.env.TRAVEL_CALENDAR_API_KEY = "tc_test"

const {
  agentsCreateGrant,
  agentsListGrants,
  agentsRevoke,
  agentsSetConfirm,
  confirmPending,
  createTrip,
  gapsClaim,
  gapsList,
  membersInvite,
  membersList,
  membersRemove,
  membersRole,
  memoryExport,
  memorySearch,
  tripsJoin,
  tripsSetThemePack,
  updateTrip,
  workspaceGet,
} = await import("./server.mjs")

const directory = fileURLToPath(new URL(".", import.meta.url))
const originalFetch = globalThis.fetch

function envWithoutCredentials() {
  const env = { ...process.env }
  delete env.TRAVEL_CALENDAR_SITE_URL
  delete env.TRAVEL_CALENDAR_API_KEY
  return env
}

function restoreFetch() {
  globalThis.fetch = originalFetch
}

function isHeaderRecord(headers: HeadersInit | undefined): headers is Record<string, string> {
  return headers !== undefined && !(headers instanceof Headers) && !Array.isArray(headers)
}

function jsonBody(body: BodyInit | null | undefined): unknown {
  if (typeof body !== "string") {
    assert.fail("expected a JSON string body")
  }
  return JSON.parse(body)
}

test("importing server.mjs does not exit when the env is unset", () => {
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", "await import('./server.mjs')"],
    {
      cwd: directory,
      env: envWithoutCredentials(),
      encoding: "utf8",
      timeout: 5000,
    },
  )
  assert.equal(result.status, 0, result.stderr)
})

test("the CLI exits when the env is missing", () => {
  const result = spawnSync(process.execPath, ["server.mjs"], {
    cwd: directory,
    env: envWithoutCredentials(),
    encoding: "utf8",
    timeout: 5000,
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /TRAVEL_CALENDAR_SITE_URL/)
})

test("create_trip POSTs /agent/v1/trips with the bearer token and trip fields", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ tripId: "jd7trip" }), { status: 200 })
  }
  try {
    const result = await createTrip({
      host: "grok",
      name: "Lisbon",
      startDate: "2026-05-01",
      endDate: "2026-05-08",
      displayName: "Ada",
      userId: "user_1",
    })
    assert.deepEqual(result, { tripId: "jd7trip" })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/trips")
    assert.equal(init.method, "POST")
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers.Authorization, "Bearer tc_test")
    assert.equal(init.headers.Accept, "application/json")
    assert.equal(init.headers["Content-Type"], "application/json")
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    const body = jsonBody(init.body)
    assert.deepEqual(body, {
      name: "Lisbon",
      startDate: "2026-05-01",
      endDate: "2026-05-08",
      displayName: "Ada",
    })
    assert.ok(body !== null && typeof body === "object")
    assert.equal(Object.hasOwn(body, "userId"), false)
    assert.equal(Object.hasOwn(body, "host"), false)
  } finally {
    restoreFetch()
  }
})

test("update_trip PUTs the encoded trip id and omits tripId and userId", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }
  try {
    const result = await updateTrip({
      host: "grok",
      tripId: " jd7/abc ",
      name: "Porto",
      startDate: "2026-06-01",
      endDate: "2026-06-04",
      userId: "user_1",
    })
    assert.deepEqual(result, { ok: true })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/trips/jd7%2Fabc")
    assert.equal(init.method, "PUT")
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers.Authorization, "Bearer tc_test")
    assert.equal(init.headers["Content-Type"], "application/json")
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    const body = jsonBody(init.body)
    assert.deepEqual(body, {
      name: "Porto",
      startDate: "2026-06-01",
      endDate: "2026-06-04",
    })
    assert.ok(body !== null && typeof body === "object")
    assert.equal(Object.hasOwn(body, "tripId"), false)
    assert.equal(Object.hasOwn(body, "userId"), false)
    assert.equal(Object.hasOwn(body, "host"), false)
  } finally {
    restoreFetch()
  }
})

test("a 402 payment_required body throws an error that includes the payment URL", async () => {
  const paymentUrl = "https://buy.stripe.com/test?client_reference_id=user_1"
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        error: "payment_required",
        message: "Lifetime access required ($9.99 once).",
        paymentUrl,
      }),
      { status: 402 },
    )
  try {
    await assert.rejects(
      () =>
        createTrip({
          host: "grok",
          name: "Lisbon",
          startDate: "2026-05-01",
          endDate: "2026-05-08",
          displayName: "Ada",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error)
        assert.equal(error.message.includes(paymentUrl), true)
        return true
      },
    )
  } finally {
    restoreFetch()
  }
})

test("create_trip throws host_required before fetch when host is missing", async () => {
  let called = false
  globalThis.fetch = async () => {
    called = true
    return new Response("{}", { status: 200 })
  }
  try {
    await assert.rejects(
      () =>
        createTrip({
          name: "Lisbon",
          startDate: "2026-05-01",
          endDate: "2026-05-08",
          displayName: "Ada",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error)
        assert.equal(error.message, "host_required")
        return true
      },
    )
    assert.equal(called, false)
  } finally {
    restoreFetch()
  }
})

test("update_trip throws host_required before fetch when host is missing", async () => {
  let called = false
  globalThis.fetch = async () => {
    called = true
    return new Response("{}", { status: 200 })
  }
  try {
    await assert.rejects(
      () =>
        updateTrip({
          tripId: "jd7trip",
          name: "Porto",
          startDate: "2026-06-01",
          endDate: "2026-06-04",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error)
        assert.equal(error.message, "host_required")
        return true
      },
    )
    assert.equal(called, false)
  } finally {
    restoreFetch()
  }
})

test("trips_join POSTs /agent/v1/join with the host header and the invite body", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(
      JSON.stringify({ tripId: "trip_1", joined: "inserted", role: "partner", displayName: "Ada" }),
      { status: 200 },
    )
  }
  try {
    const result = await tripsJoin({
      host: "grok",
      inviteCode: "AbC",
      displayName: "Ada",
      userId: "user_1",
    })
    assert.deepEqual(result, {
      tripId: "trip_1",
      joined: "inserted",
      role: "partner",
      displayName: "Ada",
    })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/join")
    assert.equal(init.method, "POST")
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers.Authorization, "Bearer tc_test")
    assert.equal(init.headers["Content-Type"], "application/json")
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    const body = jsonBody(init.body)
    assert.deepEqual(body, { inviteCode: "AbC", displayName: "Ada" })
    assert.ok(body !== null && typeof body === "object")
    assert.equal(Object.hasOwn(body, "host"), false)
    assert.equal(Object.hasOwn(body, "userId"), false)
  } finally {
    restoreFetch()
  }
})

test("trips_set_theme_pack POSTs /agent/v1/theme with the pack in the body", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ tripId: "jd7/abc", themePack: "dusk-rose" }), { status: 200 })
  }
  try {
    const result = await tripsSetThemePack({
      host: "grok",
      tripId: "jd7/abc",
      themePack: "dusk-rose",
      userId: "user_1",
    })
    assert.deepEqual(result, { tripId: "jd7/abc", themePack: "dusk-rose" })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/theme")
    assert.equal(init.method, "POST")
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers.Authorization, "Bearer tc_test")
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    const body = jsonBody(init.body)
    assert.deepEqual(body, { tripId: "jd7/abc", themePack: "dusk-rose" })
    assert.ok(body !== null && typeof body === "object")
    assert.equal(Object.hasOwn(body, "host"), false)
    assert.equal(Object.hasOwn(body, "tripId"), true)
    assert.equal(Object.hasOwn(body, "userId"), false)
  } finally {
    restoreFetch()
  }
})

test("trips_set_theme_pack sends null when the pack is cleared", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ tripId: "trip_1", themePack: null }), { status: 200 })
  }
  try {
    await tripsSetThemePack({ host: "grok", tripId: "trip_1", themePack: null })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/theme")
    assert.equal(init.method, "POST")
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    assert.deepEqual(jsonBody(init.body), { tripId: "trip_1", themePack: null })
  } finally {
    restoreFetch()
  }
})

test("trips_join and trips_set_theme_pack reject bad input before fetch", async () => {
  let called = false
  globalThis.fetch = async () => {
    called = true
    return new Response("{}", { status: 200 })
  }
  try {
    await assert.rejects(() => tripsJoin({ host: "bad host", inviteCode: "abc", displayName: "Ada" }), {
      message: "host_required",
    })
    await assert.rejects(() => tripsJoin({ host: "grok", inviteCode: "  ", displayName: "Ada" }), {
      message: "invite_code_required",
    })
    await assert.rejects(
      () => tripsSetThemePack({ host: "grok", tripId: "trip_1", themePack: "not-a-pack" }),
      { message: "Invalid theme pack." },
    )
    assert.equal(called, false)
  } finally {
    restoreFetch()
  }
})

test("confirm_pending GETs /agent/v1/confirm/pending with the host header", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ proposals: [] }), { status: 200 })
  }
  try {
    const result = await confirmPending({ host: "grok", userId: "user_1" })
    assert.deepEqual(result, { proposals: [] })
    const call = calls[0]
    assert.ok(call)
    const init = call.init
    assert.ok(init)
    assert.equal(call.url, "https://example.convex.site/agent/v1/confirm/pending")
    assert.equal(init.method, "GET")
    assert.equal(init.body, undefined)
    assert.ok(isHeaderRecord(init.headers))
    assert.equal(init.headers.Authorization, "Bearer tc_test")
    assert.equal(init.headers["X-Travel-Calendar-Host"], "grok")
    assert.equal(init.headers["Content-Type"], undefined)
  } finally {
    restoreFetch()
  }
})

test("gaps_list GETs /agent/v1/gaps with the trip, clock, and host header", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ gaps: [], covered: false }), { status: 200 })
  }
  try {
    const result = await gapsList({
      host: "grok",
      tripId: "trips_lisbon",
      now: "2026-11-19T12:00:00.000Z",
      timeZone: "Europe/Lisbon",
    })
    assert.deepEqual(result, { gaps: [], covered: false })
    const call = calls[0]
    assert.ok(call)
    assert.equal(
      call.url,
      "https://example.convex.site/agent/v1/gaps?tripId=trips_lisbon&now=2026-11-19T12%3A00%3A00.000Z&timeZone=Europe%2FLisbon",
    )
    assert.equal(call.init?.method, "GET")
    assert.ok(isHeaderRecord(call.init?.headers))
    assert.equal(call.init?.headers.Authorization, "Bearer tc_test")
    assert.equal(call.init?.headers["X-Travel-Calendar-Host"], "grok")
  } finally {
    restoreFetch()
  }
})

test("members.list GETs /agent/v1/members with the trip id", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ members: [], scope_used: "read" }), { status: 200 })
  }
  try {
    const result = await membersList({ host: "grok", tripId: "trips_lisbon" })
    assert.deepEqual(result, { members: [], scope_used: "read" })
    const call = calls[0]
    assert.ok(call)
    assert.equal(call.url, "https://example.convex.site/agent/v1/members?tripId=trips_lisbon")
    assert.equal(call.init?.method, "GET")
  } finally {
    restoreFetch()
  }
})

test("members.invite POSTs the trip id", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ inviteCode: "lisbon26", joinPath: "/?join=lisbon26" }), { status: 200 })
  }
  try {
    await membersInvite({ host: "grok", tripId: "trips_lisbon" })
    const call = calls[0]
    assert.ok(call)
    assert.equal(call.url, "https://example.convex.site/agent/v1/members/invite")
    assert.equal(call.init?.method, "POST")
    assert.deepEqual(jsonBody(call.init?.body), { tripId: "trips_lisbon" })
  } finally {
    restoreFetch()
  }
})

test("members.remove and members.role POST the member and role", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }
  try {
    await membersRemove({ host: "grok", tripId: "trips_lisbon", userId: "users_tilly" })
    await membersRole({ host: "grok", tripId: "trips_lisbon", userId: "users_tilly", role: "viewer" })
    assert.equal(calls[0]?.url, "https://example.convex.site/agent/v1/members/remove")
    assert.deepEqual(jsonBody(calls[0]?.init?.body), { tripId: "trips_lisbon", userId: "users_tilly" })
    assert.equal(calls[1]?.url, "https://example.convex.site/agent/v1/members/role")
    assert.deepEqual(jsonBody(calls[1]?.init?.body), {
      tripId: "trips_lisbon",
      userId: "users_tilly",
      role: "viewer",
    })
  } finally {
    restoreFetch()
  }
})

test("workspace.get and agents.list_grants GET the trip id", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }
  try {
    await workspaceGet({ host: "grok", tripId: "trips_lisbon" })
    await agentsListGrants({ host: "grok", tripId: "trips_lisbon" })
    assert.equal(calls[0]?.url, "https://example.convex.site/agent/v1/workspace?tripId=trips_lisbon")
    assert.equal(calls[0]?.init?.method, "GET")
    assert.equal(calls[1]?.url, "https://example.convex.site/agent/v1/agents/grants?tripId=trips_lisbon")
    assert.equal(calls[1]?.init?.method, "GET")
  } finally {
    restoreFetch()
  }
})

test("agents.create_grant, revoke, and set_confirm POST the grant fields", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }
  try {
    await agentsCreateGrant({ host: "grok", tripId: "trips_lisbon", name: "Lisbon bot" })
    await agentsRevoke({ host: "grok", tripId: "trips_lisbon", grantId: "agentGrants_1" })
    await agentsSetConfirm({ host: "grok", tripId: "trips_lisbon", grantId: "agentGrants_1", confirm: true })
    assert.equal(calls[0]?.url, "https://example.convex.site/agent/v1/agents/grants")
    assert.deepEqual(jsonBody(calls[0]?.init?.body), { tripId: "trips_lisbon", name: "Lisbon bot" })
    assert.equal(calls[1]?.url, "https://example.convex.site/agent/v1/agents/revoke")
    assert.deepEqual(jsonBody(calls[1]?.init?.body), { tripId: "trips_lisbon", grantId: "agentGrants_1" })
    assert.equal(calls[2]?.url, "https://example.convex.site/agent/v1/agents/confirm")
    assert.deepEqual(jsonBody(calls[2]?.init?.body), {
      tripId: "trips_lisbon",
      grantId: "agentGrants_1",
      confirm: true,
    })
  } finally {
    restoreFetch()
  }
})

test("memory.search GETs /agent/v1/memory/search with the trip filters", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ tripId: "trips_lisbon", matches: [], scope_used: "read" }), { status: 200 })
  }
  try {
    const result = await memorySearch({
      host: "grok",
      tripId: "trips_lisbon",
      q: "alfama",
      kind: "stay",
    })
    assert.deepEqual(result, { tripId: "trips_lisbon", matches: [], scope_used: "read" })
    const call = calls[0]
    assert.ok(call)
    assert.equal(
      call.url,
      "https://example.convex.site/agent/v1/memory/search?tripId=trips_lisbon&q=alfama&kind=stay",
    )
    assert.equal(call.init?.method, "GET")
  } finally {
    restoreFetch()
  }
})

test("memory.export GETs /agent/v1/memory/export with the trip id", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ tripId: "trips_lisbon", format: "json", scope_used: "read" }), { status: 200 })
  }
  try {
    await memoryExport({ host: "grok", tripId: "trips_lisbon", format: "ical" })
    const call = calls[0]
    assert.ok(call)
    assert.equal(call.url, "https://example.convex.site/agent/v1/memory/export?tripId=trips_lisbon&format=ical")
    assert.equal(call.init?.method, "GET")
  } finally {
    restoreFetch()
  }
})

test("gaps_claim POSTs the trip, gap, and claimed flag", async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({ claimed: true }), { status: 200 })
  }
  try {
    await gapsClaim({ host: "grok", tripId: "trips_lisbon", gapId: "night:2027-04-03", claimed: true })
    const call = calls[0]
    assert.ok(call)
    assert.equal(call.url, "https://example.convex.site/agent/v1/gaps/claim")
    assert.equal(call.init?.method, "POST")
    assert.deepEqual(jsonBody(call.init?.body), {
      tripId: "trips_lisbon",
      gapId: "night:2027-04-03",
      claimed: true,
    })
  } finally {
    restoreFetch()
  }
})
