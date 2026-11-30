import assert from "node:assert/strict"
import test from "node:test"

import { chooseFace, planScope, scopeAudience, selectedUser } from "./plan-scope.ts"

test("the feed is mine, everyone, or one person", () => {
  assert.deepEqual(planScope("mine", null, "connor"), { kind: "mine" })
  assert.deepEqual(planScope("everyone", null, "connor"), { kind: "everyone" })
  assert.deepEqual(planScope("everyone", "mom", "connor"), { kind: "person", userId: "mom" })
  assert.deepEqual(planScope("everyone", "connor", "connor"), { kind: "mine" })
})

test("mine is me, everyone is nobody, and a person is only that face", () => {
  assert.equal(selectedUser({ kind: "mine" }, "connor"), "connor")
  assert.equal(selectedUser({ kind: "everyone" }, "connor"), null)
  assert.equal(selectedUser({ kind: "person", userId: "mom" }, "connor"), "mom")
  assert.equal(scopeAudience({ kind: "person", userId: "mom" }), null)
  assert.equal(scopeAudience({ kind: "mine" }), "mine")
  assert.equal(scopeAudience({ kind: "everyone" }), "everyone")
})

test("a face picks one scope", () => {
  const person = { kind: "person" as const, userId: "mom" }
  assert.deepEqual(chooseFace({ kind: "everyone" }, "connor", "connor"), { kind: "mine" })
  assert.deepEqual(chooseFace({ kind: "mine" }, "mom", "connor"), person)
  assert.deepEqual(chooseFace(person, "mom", "connor"), { kind: "everyone" })
  assert.deepEqual(chooseFace(person, "connor", "connor"), { kind: "mine" })
})
