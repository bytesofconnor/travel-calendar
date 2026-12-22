import assert from "node:assert/strict"
import test from "node:test"

import {
  exportTripMemory,
  parseMemoryExportQuery,
  parseMemorySearchQuery,
  searchTripMemory,
  type MemorySource,
} from "./tripMemory.ts"

const source: MemorySource = {
  trip: {
    id: "trips_lisbon",
    name: "Lisbon '26",
    startDate: "2026-05-01",
    endDate: "2026-05-08",
  },
  members: [
    { userId: "users_blake", displayName: "Blake Noodleman", role: "owner" },
    { userId: "users_marcus", displayName: "Marcus Pringle", role: "partner" },
    { userId: "users_gus", displayName: "Gus Butterfield", role: "partner" },
    { userId: "users_tilly", displayName: "Tilly Fizz", role: "viewer" },
  ],
  plans: [
    {
      id: "tripItems_flight",
      tripId: "trips_lisbon",
      title: "TAP to Lisbon",
      notes: "Aisle seats",
      startDate: "2026-05-01",
      endDate: "2026-05-01",
      location: "EWR",
      locationTo: "LIS",
      planType: "flight",
      startTime: "21:30",
      endTime: "09:45",
      proposedBy: "users_blake",
      confirmedBy: "users_marcus",
      createdBy: "users_blake",
    },
    {
      id: "tripItems_stay",
      tripId: "trips_lisbon",
      title: "Alfama apartment",
      startDate: "2026-05-01",
      endDate: "2026-05-05",
      location: "Lisbon",
      planType: "stay",
      linkLabel: "Listing",
      linkUrl: "https://example.com/alfama",
      createdBy: "users_marcus",
      confirmedBy: "users_blake",
    },
    {
      id: "tripItems_tram",
      tripId: "trips_lisbon",
      title: "Tram 28",
      startDate: "2026-05-03",
      endDate: "2026-05-03",
      location: "Lisbon",
      planType: "place",
      createdBy: "users_gus",
      attendeeIds: ["users_gus", "users_tilly"],
    },
    {
      id: "tripItems_note",
      tripId: "trips_lisbon",
      title: "Buy transit pass",
      startDate: "2026-05-02",
      endDate: "2026-05-02",
      location: "",
      planType: "note",
      createdBy: "users_tilly",
    },
  ],
  ideas: [
    {
      id: "tripIdeas_pasteis",
      tripId: "trips_lisbon",
      text: "Pastéis in Belém",
      suggestedBy: "users_marcus",
      goUserIds: ["users_blake"],
      status: "open",
      suggestedDate: "2026-05-04",
    },
    {
      id: "tripIdeas_fado",
      tripId: "trips_lisbon",
      text: "Fado night",
      suggestedBy: "users_gus",
      goUserIds: [],
      status: "placed",
      suggestedDate: "2026-05-06",
    },
  ],
  note: {
    id: "tripNotes_lisbon",
    tripId: "trips_lisbon",
    content: "Meet at the apartment after landing.",
    updatedBy: "users_blake",
  },
  packingItems: [{ id: "tripPackingItems_pass", label: "Passport", isChecked: false }],
  gapClaims: [],
}

test("search with no filters returns plans, ideas, and the trip note", () => {
  const parsed = parseMemorySearchQuery({ tripId: "trips_lisbon" })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  const matches = searchTripMemory(source, parsed.query)
  assert.deepEqual(
    matches.map((match) => match.title),
    ["TAP to Lisbon", "Alfama apartment", "Tram 28", "Buy transit pass", "Trip note", "Pastéis in Belém", "Fado night"],
  )
  const flight = matches.find((match) => match.id === "tripItems_flight")
  assert.equal(flight?.kind, "travel")
  assert.equal(flight?.proposedBy?.displayName, "Blake Noodleman")
  assert.equal(flight?.confirmedBy?.displayName, "Marcus Pringle")
  assert.equal(flight?.startTime, "21:30")
  assert.equal(flight?.place, "EWR")
  assert.equal(flight?.placeTo, "LIS")
  assert.match(flight?.glance_url ?? "", /trip=trips_lisbon/)
  assert.match(flight?.glance_url ?? "", /plan=tripItems_flight/)
})

test("search filters by text, date range, kind, status, and person", () => {
  const text = parseMemorySearchQuery({ tripId: "trips_lisbon", q: "alfama" })
  assert.equal(text.ok, true)
  if (!text.ok) return
  assert.deepEqual(
    searchTripMemory(source, text.query).map((match) => match.title),
    ["Alfama apartment"],
  )

  const dated = parseMemorySearchQuery({
    tripId: "trips_lisbon",
    startDate: "2026-05-03",
    endDate: "2026-05-03",
  })
  assert.equal(dated.ok, true)
  if (!dated.ok) return
  assert.deepEqual(
    searchTripMemory(source, dated.query).map((match) => match.title),
    ["Alfama apartment", "Tram 28"],
  )

  const stays = parseMemorySearchQuery({ tripId: "trips_lisbon", kind: "stay" })
  assert.equal(stays.ok, true)
  if (!stays.ok) return
  assert.deepEqual(
    searchTripMemory(source, stays.query).map((match) => match.title),
    ["Alfama apartment"],
  )

  const travel = parseMemorySearchQuery({ tripId: "trips_lisbon", kind: "flight" })
  assert.equal(travel.ok, true)
  if (!travel.ok) return
  assert.deepEqual(
    searchTripMemory(source, travel.query).map((match) => match.title),
    ["TAP to Lisbon"],
  )

  const openIdeas = parseMemorySearchQuery({ tripId: "trips_lisbon", status: "open" })
  assert.equal(openIdeas.ok, true)
  if (!openIdeas.ok) return
  assert.deepEqual(
    searchTripMemory(source, openIdeas.query).map((match) => match.title),
    ["Pastéis in Belém"],
  )

  const tilly = parseMemorySearchQuery({ tripId: "trips_lisbon", person: "Tilly Fizz" })
  assert.equal(tilly.ok, true)
  if (!tilly.ok) return
  assert.deepEqual(
    searchTripMemory(source, tilly.query).map((match) => match.title),
    ["TAP to Lisbon", "Alfama apartment", "Tram 28", "Buy transit pass"],
  )
})

test("search parse rejects a missing trip, a bad date, and an unknown kind", () => {
  assert.deepEqual(parseMemorySearchQuery({}), { ok: false, error: "tripId required" })
  assert.deepEqual(parseMemorySearchQuery({ tripId: "trips_lisbon", startDate: "May 1" }), {
    ok: false,
    error: "Invalid search.",
  })
  assert.deepEqual(parseMemorySearchQuery({ tripId: "trips_lisbon", kind: "hotel" }), {
    ok: false,
    error: "Invalid search.",
  })
})

test("export returns structured memory, readable text, and iCal without a calendar write", () => {
  const parsed = parseMemoryExportQuery({ tripId: "trips_lisbon", format: "ical" })
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  const exported = exportTripMemory(source, parsed.query)
  assert.equal(exported.format, "ical")
  assert.equal(exported.memory.trip.name, "Lisbon '26")
  assert.equal(exported.memory.plans.length, 4)
  assert.equal(exported.memory.ideas.length, 2)
  assert.equal(exported.memory.note?.notes, "Meet at the apartment after landing.")
  assert.match(exported.text, /Lisbon '26/)
  assert.match(exported.text, /Alfama apartment/)
  assert.match(exported.text, /Blake Noodleman/)
  assert.match(exported.ical, /BEGIN:VCALENDAR/)
  assert.match(exported.ical, /Alfama apartment/)
  assert.match(exported.ical, /END:VCALENDAR/)
  assert.equal(exported.ical.includes("METHOD:PUBLISH"), true)
})

test("export parse rejects a missing trip and an unknown format", () => {
  assert.deepEqual(parseMemoryExportQuery({}), { ok: false, error: "tripId required" })
  assert.deepEqual(parseMemoryExportQuery({ tripId: "trips_lisbon", format: "csv" }), {
    ok: false,
    error: "Invalid export.",
  })
})
