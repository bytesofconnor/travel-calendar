import assert from "node:assert/strict"
import test from "node:test"

import { bringLine, bringLineForPlan, mustHaveCount, packLeft, suggestMustHaves } from "./packing.ts"

test("a bring line names two items and counts the rest", () => {
  assert.equal(bringLine([]), null)
  assert.equal(bringLine(["Passport"]), "Passport")
  assert.equal(bringLine(["Passport", "Swimsuit"]), "Passport, Swimsuit")
  assert.equal(bringLine(["Passport", "Swimsuit", "Cash for tips"]), "Passport, Swimsuit +1")
})

test("bring line for a plan skips trip-wide items and items already got", () => {
  const items = [
    { id: "a", label: "Passports", isChecked: false, sortOrder: 0 },
    { id: "b", label: "Swimsuit", isChecked: false, planId: "beach", sortOrder: 1 },
    { id: "c", label: "Sunscreen", isChecked: true, planId: "beach", sortOrder: 2 },
    { id: "d", label: "Cash", isChecked: false, planId: "market", sortOrder: 3 },
  ]
  assert.equal(bringLineForPlan(items, "beach"), "Swimsuit")
  assert.equal(mustHaveCount(items, "beach"), 1)
  assert.equal(mustHaveCount(items, "missing"), 0)
  assert.equal(packLeft(items), 3)
})

test("a flight suggests a passport and a charger, and a beach suggests sun", () => {
  assert.deepEqual(suggestMustHaves({ type: "flight", title: "SFO to HAN", labels: [] }), ["Passport", "Charger"])
  assert.deepEqual(suggestMustHaves({ type: "place", title: "An Bang beach", labels: ["Swimsuit"] }), ["Sunscreen"])
  assert.deepEqual(suggestMustHaves({ type: "place", title: "Time Out Market", labels: [] }), [])
  assert.deepEqual(suggestMustHaves({ type: "flight", title: "Beach hop", labels: ["Passport"] }), [
    "Charger",
    "Swimsuit",
    "Sunscreen",
  ])
})
