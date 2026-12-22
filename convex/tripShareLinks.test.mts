import assert from "node:assert/strict"
import test from "node:test"

import { convexTest } from "convex-test"

import { api } from "./_generated/api.js"
import schema from "./schema.ts"

const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./tripShareLinks.ts": () => import("./tripShareLinks.ts"),
}

async function seedLisbon() {
  const t = convexTest(schema, modules)
  const ids = await t.run(async (ctx) => {
    const blake = await ctx.db.insert("users", {
      name: "Blake Noodleman",
      email: "blake.noodleman@example.test",
    })
    const marcus = await ctx.db.insert("users", {
      name: "Marcus Pringle",
      email: "marcus.pringle@example.test",
    })
    const tilly = await ctx.db.insert("users", {
      name: "Tilly Fizz",
      email: "tilly.fizz@example.test",
    })
    const tripId = await ctx.db.insert("trips", {
      name: "Lisbon '26",
      inviteCode: "lisbon26web",
      startDate: "2026-11-18",
      endDate: "2026-11-24",
      createdBy: blake,
      themePack: "dusk-rose",
    })
    for (const [userId, displayName, role] of [
      [blake, "Blake Noodleman", "owner"],
      [marcus, "Marcus Pringle", "partner"],
      [tilly, "Tilly Fizz", "viewer"],
    ] as const) {
      await ctx.db.insert("tripMembers", { tripId, userId, role, displayName })
    }
    await ctx.db.insert("tripItems", {
      tripId,
      title: "TAP to Lisbon",
      notes: "Private seat notes",
      confirmation: "ABC123",
      startDate: "2026-11-18",
      endDate: "2026-11-18",
      location: "SFO",
      locationTo: "LIS",
      planType: "flight",
      createdBy: blake,
    })
    await ctx.db.insert("tripItems", {
      tripId,
      title: "Alfama apartment",
      notes: "Lockbox 4411",
      startDate: "2026-11-18",
      endDate: "2026-11-24",
      location: "Alfama, Lisbon",
      planType: "stay",
      createdBy: marcus,
    })
    await ctx.db.insert("tripIdeas", {
      tripId,
      text: "Maybe pasteis",
      suggestedBy: blake,
      goUserIds: [blake],
      status: "open",
      createdAt: 1,
    })
    await ctx.db.insert("tripNotes", {
      tripId,
      content: "Private trip note",
      updatedBy: blake,
    })
    await ctx.db.insert("proposals", {
      status: "pending",
      target: "item",
      op: "add",
      tripId,
      proposedBy: marcus,
      host: "web",
      summary: "Unconfirmed rooftop dinner",
      title: "Unconfirmed rooftop dinner",
      startDate: "2026-11-20",
      endDate: "2026-11-20",
      location: "Alfama",
    })
    return { blake, marcus, tilly, tripId }
  })
  return {
    t,
    ids,
    blake: t.withIdentity({ subject: ids.blake, name: "Blake Noodleman" }),
    marcus: t.withIdentity({ subject: ids.marcus, name: "Marcus Pringle" }),
    tilly: t.withIdentity({ subject: ids.tilly, name: "Tilly Fizz" }),
    guest: t,
  }
}

test("owner enable returns a public trip and viewer cannot manage the link", async () => {
  const { blake, marcus, tilly, guest, ids } = await seedLisbon()
  const enabled = await blake.mutation(api.tripShareLinks.enable, { tripId: ids.tripId })
  assert.equal(enabled.enabled, true)
  assert.equal(typeof enabled.token, "string")
  const again = await marcus.mutation(api.tripShareLinks.enable, { tripId: ids.tripId })
  assert.equal(again.token, enabled.token)

  await assert.rejects(
    () => tilly.mutation(api.tripShareLinks.enable, { tripId: ids.tripId }),
    /Writer access required/,
  )
  await assert.rejects(
    () => tilly.mutation(api.tripShareLinks.rotate, { tripId: ids.tripId }),
    /Writer access required/,
  )
  await assert.rejects(
    () => tilly.mutation(api.tripShareLinks.revoke, { tripId: ids.tripId }),
    /Writer access required/,
  )

  const view = await guest.query(api.tripShareLinks.getByShareToken, { token: enabled.token! })
  assert.ok(view)
  assert.equal(view.name, "Lisbon '26")
  assert.equal(view.themePack, "dusk-rose")
  assert.deepEqual(
    view.items.map((item) => item.title),
    ["TAP to Lisbon", "Alfama apartment"],
  )
  const dumped = JSON.stringify(view)
  for (const secret of [
    "blake.noodleman@example.test",
    "marcus.pringle@example.test",
    "tilly.fizz@example.test",
    "lisbon26web",
    "Private seat notes",
    "Lockbox 4411",
    "ABC123",
    "Maybe pasteis",
    "Private trip note",
    "Unconfirmed rooftop dinner",
    enabled.token!,
  ]) {
    assert.equal(dumped.includes(secret), false, secret)
  }
})

test("rotate and revoke make the old token return null", async () => {
  const { blake, guest, ids } = await seedLisbon()
  const first = await blake.mutation(api.tripShareLinks.enable, { tripId: ids.tripId })
  const rotated = await blake.mutation(api.tripShareLinks.rotate, { tripId: ids.tripId })
  assert.notEqual(rotated.token, first.token)
  assert.equal(await guest.query(api.tripShareLinks.getByShareToken, { token: first.token! }), null)
  const live = await guest.query(api.tripShareLinks.getByShareToken, { token: rotated.token! })
  assert.equal(live?.name, "Lisbon '26")

  await blake.mutation(api.tripShareLinks.revoke, { tripId: ids.tripId })
  assert.equal(await guest.query(api.tripShareLinks.getByShareToken, { token: rotated.token! }), null)
})
