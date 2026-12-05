import assert from "node:assert/strict"
import test from "node:test"

import { hiddenFromViewer, includesViewer, othersLabel, othersShowName, plansForAudience } from "./audience.ts"

const members = ["connor", "alex", "mom", "dad"]

test("everyone and a missing list include the viewer", () => {
  assert.equal(includesViewer(undefined, "connor", members), true)
  assert.equal(includesViewer([], "connor", members), true)
  assert.equal(includesViewer(["connor", "alex", "mom", "dad"], "mom", members), true)
})

test("a subset includes only those people", () => {
  assert.equal(includesViewer(["alex", "mom"], "connor", members), false)
  assert.equal(includesViewer(["alex", "mom"], "mom", members), true)
  assert.equal(includesViewer(["stranger"], "connor", members), true)
})

test("mine hides plans for other people and everyone shows them", () => {
  const items = [
    { id: "all" },
    { id: "us", attendeeIds: ["connor", "alex"] },
    { id: "them", attendeeIds: ["mom", "dad"] },
  ]
  assert.deepEqual(
    plansForAudience(items, "mine", "connor", members).map((item) => item.id),
    ["all", "us"],
  )
  assert.deepEqual(
    plansForAudience(items, "everyone", "connor", members).map((item) => item.id),
    ["all", "us", "them"],
  )
  assert.equal(hiddenFromViewer(items, "connor", members), 1)
  assert.equal(hiddenFromViewer(items, null, members), 0)
  assert.equal(hiddenFromViewer(items, "guest", members), 0)
})

test("the hidden count reads as one line", () => {
  assert.equal(othersLabel(1), "1 plan hidden (only for others)")
  assert.equal(othersLabel(3), "3 plans hidden (only for others)")
  assert.equal(othersShowName(1), "Show 1 plan that only includes others")
  assert.equal(othersShowName(3), "Show 3 plans that only include others")
})
