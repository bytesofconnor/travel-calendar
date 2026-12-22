import assert from "node:assert/strict"
import test from "node:test"

import { convexTest } from "convex-test"

import { api } from "./_generated/api.js"
import schema from "./schema.ts"

const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./agentGrants.ts": () => import("./agentGrants.ts"),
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

function assertNoSecret(row: Record<string, unknown>) {
  assert.equal("token" in row, false)
  assert.equal("keyHash" in row, false)
}

test("a viewer can list grants and cannot create, toggle, or revoke", async () => {
  const { blake, tilly, ids } = await seedLisbon()
  const minted = await blake.mutation(api.agentGrants.create, {
    tripId: ids.tripId,
    name: "Grok Bot",
  })
  assert.equal(minted.token.startsWith("tg_"), true)
  assert.deepEqual(minted.scopes, ["read", "propose"])
  assert.equal(minted.confirmEnabled, false)

  const listed = await tilly.query(api.agentGrants.list, { tripId: ids.tripId })
  assert.equal(listed.length, 1)
  assert.equal(listed[0]?.name, "Grok Bot")
  assert.equal(listed[0]?.id, minted.id)
  for (const row of listed) {
    assertNoSecret(row as Record<string, unknown>)
  }

  await assert.rejects(
    () => tilly.mutation(api.agentGrants.create, { tripId: ids.tripId, name: "Viewer bot" }),
    /Writer access required/,
  )
  await assert.rejects(
    () =>
      tilly.mutation(api.agentGrants.setConfirm, {
        tripId: ids.tripId,
        grantId: minted.id,
        confirm: true,
      }),
    /Writer access required/,
  )
  await assert.rejects(
    () => tilly.mutation(api.agentGrants.revoke, { tripId: ids.tripId, grantId: minted.id }),
    /Writer access required/,
  )
})

test("a partner can create, toggle confirm, and revoke a grant", async () => {
  const { marcus, ids } = await seedLisbon()
  const minted = await marcus.mutation(api.agentGrants.create, {
    tripId: ids.tripId,
    name: "  Grok Bot  ",
  })
  assert.equal(minted.name, "Grok Bot")
  assert.equal(minted.token.startsWith("tg_"), true)
  assert.deepEqual(minted.scopes, ["read", "propose"])
  assert.equal(minted.confirmEnabled, false)

  const listed = await marcus.query(api.agentGrants.list, { tripId: ids.tripId })
  assert.equal(listed.length, 1)
  assert.equal(listed[0]?.name, "Grok Bot")
  for (const row of listed) {
    assertNoSecret(row as Record<string, unknown>)
  }

  const confirmed = await marcus.mutation(api.agentGrants.setConfirm, {
    tripId: ids.tripId,
    grantId: minted.id,
    confirm: true,
  })
  assert.equal(confirmed.confirmEnabled, true)
  assert.equal(confirmed.scopes.includes("confirm"), true)

  const revoked = await marcus.mutation(api.agentGrants.revoke, {
    tripId: ids.tripId,
    grantId: minted.id,
  })
  assert.equal(typeof revoked.revokedAt, "number")

  const again = await marcus.mutation(api.agentGrants.revoke, {
    tripId: ids.tripId,
    grantId: minted.id,
  })
  assert.equal(again.revokedAt, revoked.revokedAt)

  await assert.rejects(
    () =>
      marcus.mutation(api.agentGrants.setConfirm, {
        tripId: ids.tripId,
        grantId: minted.id,
        confirm: false,
      }),
    /Grant not found/,
  )

  const after = await marcus.query(api.agentGrants.list, { tripId: ids.tripId })
  assert.equal(after[0]?.revokedAt, revoked.revokedAt)
  for (const row of after) {
    assertNoSecret(row as Record<string, unknown>)
  }
})

test("website grant calls reject an unauthenticated caller", async () => {
  const { t, ids } = await seedLisbon()
  await assert.rejects(
    () => t.query(api.agentGrants.list, { tripId: ids.tripId }),
    /Not authenticated/,
  )
  await assert.rejects(
    () => t.mutation(api.agentGrants.create, { tripId: ids.tripId, name: "Grok Bot" }),
    /Not authenticated/,
  )
})
