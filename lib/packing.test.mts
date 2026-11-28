import assert from "node:assert/strict"
import test from "node:test"

import { bringToday, packLeft, packSuggestions } from "./packing.ts"

const temple = { id: "plan_temple", title: "Old Town temples", startDate: "2026-11-19", endDate: "2026-11-19" }
const beach = { id: "plan_beach", title: "An Bang beach", startDate: "2026-11-20", endDate: "2026-11-20" }

test("bring today is the plan on that day, not the trip list", () => {
  const items = [
    { id: "a", label: "Passports", isChecked: false, sortOrder: 0 },
    { id: "b", label: "Covered shoulders", isChecked: false, planId: "plan_temple", sortOrder: 1 },
    { id: "c", label: "Sunscreen", isChecked: false, planId: "plan_beach", sortOrder: 2 },
  ]
  const today = bringToday(items, [temple, beach], "2026-11-19")
  assert.deepEqual(today.map((item) => item.label), ["Covered shoulders"])
  assert.equal(packLeft(items), 3)
})

test("suggestions stay at two and skip what is already packed or dismissed", () => {
  const open = packSuggestions({
    plans: [temple, beach],
    readings: [{ date: "2026-11-18", precip: 40 }],
    labels: [],
    dismissed: [],
  })
  assert.deepEqual(open.map((item) => item.label), ["Rain jacket", "Covered shoulders"])
  const quiet = packSuggestions({
    plans: [temple],
    readings: [{ date: "2026-11-18", precip: 40 }],
    labels: ["Rain jacket"],
    dismissed: ["Covered shoulders"],
  })
  assert.deepEqual(quiet, [])
})
