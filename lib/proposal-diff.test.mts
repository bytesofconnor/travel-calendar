import assert from "node:assert/strict"
import test from "node:test"

import {
  displayWhen,
  proposalDiff,
  proposalKind,
  proposalListDate,
  type ProposalSnapshot,
} from "./proposal-diff.ts"

const market: ProposalSnapshot = {
  title: "Time Out Market",
  startDate: "2026-11-19",
  endDate: "2026-11-19",
  location: "Cais do Sodré",
  attendees: ["Blake Noodleman", "Marcus Pringle"],
}

test("proposalKind maps trip and item operations", () => {
  assert.equal(proposalKind("item", "add"), "plan_add")
  assert.equal(proposalKind("item", "update"), "plan_update")
  assert.equal(proposalKind("item", "remove"), "plan_remove")
  assert.equal(proposalKind("trip", "add"), "trip_add")
  assert.equal(proposalKind("trip", "update"), "trip_update")
  assert.equal(proposalKind("trip", "archive"), "trip_archive")
})

test("plan_update returns only fields that changed", () => {
  const diffs = proposalDiff({
    kind: "plan_update",
    before: market,
    after: {
      ...market,
      startDate: "2026-11-20",
      endDate: "2026-11-20",
      location: "Alfama, Lisbon",
    },
  })
  assert.deepEqual(
    diffs.map((row) => row.key),
    ["when", "place"],
  )
  assert.equal(diffs[0]?.before, displayWhen(market))
  assert.equal(diffs[0]?.after, displayWhen({ startDate: "2026-11-20", endDate: "2026-11-20" }))
  assert.equal(diffs[1]?.before, "Cais do Sodré")
  assert.equal(diffs[1]?.after, "Alfama, Lisbon")
})

test("empty and missing render as the same unchanged field", () => {
  const diffs = proposalDiff({
    kind: "plan_update",
    before: { title: "Pastel run", startDate: "2026-11-22", endDate: "2026-11-22", notes: "  " },
    after: { title: "Pastel run", startDate: "2026-11-22", endDate: "2026-11-22" },
  })
  assert.deepEqual(diffs, [])
})

test("plan_add lists proposed fields with an empty before", () => {
  const diffs = proposalDiff({
    kind: "plan_add",
    before: null,
    after: {
      title: "Fado night",
      startDate: "2026-11-21",
      endDate: "2026-11-21",
      startTime: "20:00",
      location: "Alfama",
    },
  })
  assert.equal(diffs.every((row) => row.before === ""), true)
  assert.deepEqual(
    diffs.map((row) => [row.key, row.after]),
    [
      ["title", "Fado night"],
      ["when", `${displayWhen({ startDate: "2026-11-21", endDate: "2026-11-21", startTime: "20:00" })}`],
      ["place", "Alfama"],
      ["attendees", "Everyone"],
    ],
  )
})

test("plan_remove lists the current plan with an empty before", () => {
  const diffs = proposalDiff({
    kind: "plan_remove",
    before: market,
    after: market,
  })
  assert.equal(diffs[0]?.key, "title")
  assert.equal(diffs[0]?.before, "")
  assert.equal(diffs[0]?.after, "Time Out Market")
})

test("trip kinds list the proposed trip with an empty before", () => {
  const diffs = proposalDiff({
    kind: "trip_add",
    before: null,
    after: { name: "Lisbon '26", startDate: "2026-11-18", endDate: "2026-11-24" },
  })
  assert.deepEqual(
    diffs.map((row) => row.key),
    ["trip", "when"],
  )
  assert.equal(diffs.every((row) => row.before === ""), true)
  assert.match(diffs[0]?.after ?? "", /Lisbon '26/)
})

test("when stays a short date and clock line", () => {
  const line = displayWhen({
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    startTime: "09:40",
    endTime: "13:15",
  })
  assert.match(line, /Nov 18/)
  assert.match(line, /9:40 AM to 1:15 PM/)
  assert.equal(line.includes("\n"), false)
})

test("listDate uses the proposed day for an add and the live day for an update", () => {
  assert.equal(
    proposalListDate({
      kind: "plan_add",
      before: null,
      after: { startDate: "2026-11-21" },
    }),
    "2026-11-21",
  )
  assert.equal(
    proposalListDate({
      kind: "plan_update",
      before: { startDate: "2026-11-19" },
      after: { startDate: "2026-11-20" },
    }),
    "2026-11-19",
  )
  assert.equal(
    proposalListDate({
      kind: "trip_add",
      before: null,
      after: { startDate: "2026-11-18" },
    }),
    null,
  )
})
