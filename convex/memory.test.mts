import assert from "node:assert/strict"
import test from "node:test"

import { convexTest } from "convex-test"

import { internal } from "./_generated/api.js"
import schema from "./schema.ts"

const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./memory.ts": () => import("./memory.ts"),
}

async function seedLisbon() {
  const t = convexTest(schema, modules)
  const ids = await t.run(async (ctx) => {
    const blake = await ctx.db.insert("users", { name: "Blake Noodleman" })
    const marcus = await ctx.db.insert("users", { name: "Marcus Pringle" })
    const tilly = await ctx.db.insert("users", { name: "Tilly Fizz" })
    const tripId = await ctx.db.insert("trips", {
      name: "Lisbon '26",
      inviteCode: "lisbon26mem",
      startDate: "2026-05-01",
      endDate: "2026-05-08",
      createdBy: blake,
    })
    const otherTripId = await ctx.db.insert("trips", {
      name: "New York '27",
      inviteCode: "ny27mem",
      startDate: "2027-04-01",
      endDate: "2027-04-08",
      createdBy: blake,
    })
    for (const [userId, displayName, role] of [
      [blake, "Blake Noodleman", "owner"],
      [marcus, "Marcus Pringle", "partner"],
      [tilly, "Tilly Fizz", "viewer"],
    ] as const) {
      await ctx.db.insert("tripMembers", { tripId, userId, role, displayName })
    }
    await ctx.db.insert("tripMembers", {
      tripId: otherTripId,
      userId: blake,
      role: "owner",
      displayName: "Blake Noodleman",
    })
    const stayId = await ctx.db.insert("tripItems", {
      tripId,
      title: "Alfama apartment",
      startDate: "2026-05-01",
      endDate: "2026-05-05",
      location: "Lisbon",
      planType: "stay",
      createdBy: blake,
      proposedBy: blake,
      confirmedBy: marcus,
    })
    await ctx.db.insert("tripItems", {
      tripId,
      title: "Tram 28",
      startDate: "2026-05-03",
      endDate: "2026-05-03",
      location: "Lisbon",
      planType: "place",
      createdBy: marcus,
      attendeeIds: [marcus],
    })
    await ctx.db.insert("tripNotes", {
      tripId,
      content: "Meet at the apartment after landing.",
      updatedBy: blake,
    })
    await ctx.db.insert("tripIdeas", {
      tripId,
      text: "Pastéis in Belém",
      suggestedBy: marcus,
      goUserIds: [blake],
      status: "open",
      suggestedDate: "2026-05-04",
      createdAt: 1,
    })
    return { blake, marcus, tilly, tripId, otherTripId, stayId }
  })
  return { t, ids }
}

test("memory.search returns shared plans and a viewer can read them", async () => {
  const { t, ids } = await seedLisbon()
  const searched = await t.query(internal.memory.searchForAgent, {
    userId: ids.tilly,
    tripId: ids.tripId,
    scopes: ["read", "propose"],
  })
  assert.equal(searched.ok, true)
  if (!searched.ok) return
  assert.equal(searched.matches.some((match) => match.title === "Alfama apartment"), true)
  const stay = searched.matches.find((match) => match.title === "Alfama apartment")
  assert.equal(stay?.kind, "stay")
  assert.equal(stay?.proposedBy?.displayName, "Blake Noodleman")
  assert.equal(stay?.confirmedBy?.displayName, "Marcus Pringle")
  assert.match(stay?.glance_url ?? "", /plan=/)
})

test("memory.search filters by kind and person", async () => {
  const { t, ids } = await seedLisbon()
  const stays = await t.query(internal.memory.searchForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    kind: "stay",
    scopes: ["read"],
  })
  assert.equal(stays.ok, true)
  if (!stays.ok) return
  assert.deepEqual(
    stays.matches.map((match) => match.title),
    ["Alfama apartment"],
  )
  const marcus = await t.query(internal.memory.searchForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    person: "Marcus Pringle",
    scopes: ["read"],
  })
  assert.equal(marcus.ok, true)
  if (!marcus.ok) return
  assert.equal(marcus.matches.some((match) => match.title === "Tram 28"), true)
  assert.equal(marcus.matches.some((match) => match.title === "Alfama apartment"), true)
})

test("memory.export returns the shared trip memory and iCal text", async () => {
  const { t, ids } = await seedLisbon()
  const exported = await t.query(internal.memory.exportForAgent, {
    userId: ids.marcus,
    tripId: ids.tripId,
    format: "ical",
    scopes: ["read", "propose"],
  })
  assert.equal(exported.ok, true)
  if (!exported.ok) return
  assert.equal(exported.memory.trip.name, "Lisbon '26")
  assert.equal(exported.memory.plans.some((plan) => plan.title === "Alfama apartment"), true)
  assert.match(exported.text, /Lisbon '26/)
  assert.match(exported.ical, /BEGIN:VCALENDAR/)
  const feeds = await t.run(async (ctx) => ctx.db.query("calendarFeeds").collect())
  assert.deepEqual(feeds, [])
})

test("a grant bound to another trip cannot search or export this trip", async () => {
  const { t, ids } = await seedLisbon()
  const searched = await t.query(internal.memory.searchForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    scopes: ["read", "propose"],
    grantTripId: ids.otherTripId,
  })
  assert.deepEqual(searched, { ok: false, error: "trip_not_found" })
  const exported = await t.query(internal.memory.exportForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    scopes: ["read"],
    grantTripId: ids.otherTripId,
  })
  assert.deepEqual(exported, { ok: false, error: "trip_not_found" })
})

test("a key without read cannot search or export", async () => {
  const { t, ids } = await seedLisbon()
  const searched = await t.query(internal.memory.searchForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    scopes: ["propose"],
  })
  assert.deepEqual(searched, { ok: false, error: "read_scope" })
  const exported = await t.query(internal.memory.exportForAgent, {
    userId: ids.blake,
    tripId: ids.tripId,
    scopes: ["propose"],
  })
  assert.deepEqual(exported, { ok: false, error: "read_scope" })
})
