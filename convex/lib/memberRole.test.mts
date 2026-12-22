import assert from "node:assert/strict"
import test from "node:test"

import {
  canManageMembers,
  inviteJoinPath,
  inviteUrlFor,
  isOwnerRole,
  isWriterRole,
  ownerCount,
  parsePublicRole,
  publicRole,
} from "./memberRole.ts"
import {
  confirmEnabledFromScopes,
  grantAllowsTrip,
  hasScope,
  personalScopes,
  scopesWithConfirm,
} from "./agentAccess.ts"

test("stored editor and a missing role read as partner", () => {
  assert.equal(publicRole("editor"), "partner")
  assert.equal(publicRole("partner"), "partner")
  assert.equal(publicRole(undefined), "partner")
  assert.equal(publicRole(null), "partner")
  assert.equal(publicRole("owner"), "owner")
  assert.equal(publicRole("viewer"), "viewer")
})

test("writer and manage checks follow the public role", () => {
  assert.equal(isWriterRole("owner"), true)
  assert.equal(isWriterRole("editor"), true)
  assert.equal(isWriterRole("partner"), true)
  assert.equal(isWriterRole("viewer"), false)
  assert.equal(isOwnerRole("owner"), true)
  assert.equal(isOwnerRole("editor"), false)
  assert.equal(canManageMembers("partner"), true)
  assert.equal(canManageMembers("editor"), true)
  assert.equal(canManageMembers("viewer"), false)
  assert.equal(parsePublicRole("editor"), null)
  assert.equal(parsePublicRole("partner"), "partner")
  assert.equal(ownerCount([{ role: "owner" }, { role: "editor" }, { role: "owner" }]), 2)
})

test("invite path and url use the trip invite code", () => {
  assert.equal(inviteJoinPath("ab12"), "/?join=ab12")
  assert.equal(inviteUrlFor("ab12", undefined), undefined)
  assert.equal(inviteUrlFor("ab12", "https://jauntcal.app/"), "https://jauntcal.app/?join=ab12")
})

test("personal keys always read and propose, and confirm only when enabled", () => {
  assert.deepEqual(personalScopes(false), ["read", "propose"])
  assert.deepEqual(personalScopes(true), ["read", "propose", "confirm"])
  assert.equal(hasScope(["read", "propose"], "confirm"), false)
  assert.equal(confirmEnabledFromScopes(["read", "propose", "confirm"]), true)
  assert.equal(grantAllowsTrip(undefined, "trips_1"), true)
  assert.equal(grantAllowsTrip("trips_1", "trips_1"), true)
  assert.equal(grantAllowsTrip("trips_1", "trips_2"), false)
  assert.deepEqual(scopesWithConfirm(["read", "propose"], true), ["read", "propose", "confirm"])
  assert.deepEqual(scopesWithConfirm(["read", "propose", "confirm"], false), ["read", "propose"])
})
