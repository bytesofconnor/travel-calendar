import assert from "node:assert/strict"
import test from "node:test"

import { convexTest } from "convex-test"

import { api } from "./_generated/api.js"
import schema from "./schema.ts"

const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./items.ts": () => import("./items.ts"),
  "./trips.ts": () => import("./trips.ts"),
  "./proposals.ts": () => import("./proposals.ts"),
}

async function seedLisbon() {
  const t = convexTest(schema, modules)
  const ids = await t.run(async (ctx) => {
    const blake = await ctx.db.insert("users", { name: "Blake Noodleman" })
    const marcus = await ctx.db.insert("users", { name: "Marcus Pringle" })
    const tilly = await ctx.db.insert("users", { name: "Tilly Fizz" })
    const tripId = await ctx.db.insert("trips", {
      name: "Lisbon '26",
      inviteCode: "lisbon26web",
      startDate: "2026-05-01",
      endDate: "2026-05-08",
      createdBy: blake,
    })
    for (const [userId, displayName, role] of [
      [blake, "Blake Noodleman", "owner"],
      [marcus, "Marcus Pringle", "editor"],
      [tilly, "Tilly Fizz", "viewer"],
    ] as const) {
      await ctx.db.insert("tripMembers", { tripId, userId, role, displayName })
    }
    for (const userId of [blake, marcus, tilly]) {
      await ctx.db.insert("access", { userId, grantedAt: 1, method: "code" })
    }
    return { blake, marcus, tilly, tripId }
  })
  return {
    t,
    ids,
    blake: t.withIdentity({ subject: ids.blake, name: "Blake Noodleman" }),
    marcus: t.withIdentity({ subject: ids.marcus, name: "Marcus Pringle" }),
    tilly: t.withIdentity({ subject: ids.tilly, name: "Tilly Fizz" }),
  }
}

test("website bundle maps a stored editor to partner", async () => {
  const { marcus, ids } = await seedLisbon()
  const bundle = await marcus.query(api.trips.getBundle, { tripId: ids.tripId })
  assert.ok(bundle)
  assert.equal(bundle.members.find((member) => member.userId === ids.marcus)?.role, "partner")
  assert.equal(bundle.members.find((member) => member.userId === ids.tilly)?.role, "viewer")
})

test("a viewer cannot create a plan or confirm a proposal", async () => {
  const { t, blake, marcus, tilly, ids } = await seedLisbon()
  await assert.rejects(
    () =>
      tilly.mutation(api.items.create, {
        tripId: ids.tripId,
        title: "Viewer plan",
        startDate: "2026-05-02",
        endDate: "2026-05-02",
        location: "Lisbon",
      }),
    /Writer access required/,
  )
  const created = await blake.mutation(api.items.create, {
    tripId: ids.tripId,
    title: "Owner plan",
    startDate: "2026-05-02",
    endDate: "2026-05-02",
    location: "Lisbon",
  })
  assert.equal(typeof created.itemId, "string")

  const proposalId = await t.run(async (ctx) => {
    return await ctx.db.insert("proposals", {
      status: "pending",
      target: "item",
      op: "add",
      tripId: ids.tripId,
      proposedBy: ids.blake,
      host: "website",
      summary: "Add Pastéis",
      title: "Pastéis",
      startDate: "2026-05-04",
      endDate: "2026-05-04",
      location: "Lisbon",
    })
  })
  await assert.rejects(
    () => tilly.mutation(api.proposals.confirm, { proposalId }),
    /A viewer cannot change the shared plan/,
  )
  await assert.rejects(
    () => tilly.mutation(api.proposals.reject, { proposalId }),
    /A viewer cannot change the shared plan/,
  )
  const confirmed = await marcus.mutation(api.proposals.confirm, { proposalId })
  assert.equal(confirmed.status, "confirmed")
})

test("a stored editor can still create a plan", async () => {
  const { marcus, ids } = await seedLisbon()
  const created = await marcus.mutation(api.items.create, {
    tripId: ids.tripId,
    title: "Partner plan",
    startDate: "2026-05-03",
    endDate: "2026-05-03",
    location: "Lisbon",
  })
  const bundle = await marcus.query(api.trips.getBundle, { tripId: ids.tripId })
  assert.ok(bundle)
  assert.equal(bundle.items.some((item) => item._id === created.itemId), true)
})
