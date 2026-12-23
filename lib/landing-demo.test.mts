import assert from "node:assert/strict"
import test from "node:test"

import { readFileSync } from "node:fs"

import {
  LANDING_MEMBERS,
  LANDING_MAP_STOPS,
  LANDING_PLANS,
  LANDING_TRIP,
  landingDays,
  landingNights,
  nightCoverage,
  plansOnDay,
} from "./landing-demo.ts"
import { manhattanLandPath, projectManhattan } from "./landing-manhattan.ts"

test("the landing demo is the New York week with the four seeded people", () => {
  assert.equal(LANDING_TRIP.name, "New York '27")
  assert.equal(LANDING_TRIP.start, "2027-06-11")
  assert.equal(LANDING_TRIP.end, "2027-06-17")
  assert.deepEqual(
    LANDING_MEMBERS.map((member) => member.name),
    ["Blake Noodleman", "Marcus Pringle", "Gus Butterfield", "Tilly Fizz"],
  )
  assert.deepEqual(
    LANDING_MEMBERS.map((member) => member.initials),
    ["BN", "MP", "GB", "TF"],
  )
  assert.equal(landingDays().length, 7)
  assert.equal(landingDays()[0], "2027-06-11")
  assert.equal(landingDays()[6], "2027-06-17")
})

test("five of six nights are covered and June 16 is open", () => {
  const nights = landingNights()
  assert.equal(nights.length, 6)
  assert.deepEqual(
    nights.map((night) => night.covered),
    [true, true, true, true, true, false],
  )
  assert.equal(nightCoverage().label, "5 of 6 nights covered")
})

test("Friday holds the flight and the stay, Tuesday holds dinner", () => {
  assert.deepEqual(
    plansOnDay("2027-06-11").map((plan) => plan.id),
    ["flight-in", "stay"],
  )
  assert.equal(plansOnDay("2027-06-15").some((plan) => plan.id === "dinner"), true)
  assert.equal(LANDING_PLANS.some((plan) => /vietnam|maya|luis|priya|jonah|mia|alex/i.test(plan.title)), false)
})

test("the landing map uses Lower Manhattan geography, not synthetic contours", () => {
  const source = readFileSync(new URL("../components/landing/landing-map.tsx", import.meta.url), "utf8")
  assert.equal(source.includes("trip-location-map"), false)
  assert.equal(source.includes("trip-mini-map"), false)
  assert.equal(source.includes("contour"), false)
  assert.equal(source.includes("Hudson"), true)
  assert.equal(source.includes("East River"), true)
  assert.equal(manhattanLandPath.startsWith("M"), true)
  assert.equal(manhattanLandPath.split("L").length > 80, true)
  const ludlow = projectManhattan(LANDING_MAP_STOPS[0]!.lat, LANDING_MAP_STOPS[0]!.lng)
  const grove = projectManhattan(LANDING_MAP_STOPS[1]!.lat, LANDING_MAP_STOPS[1]!.lng)
  const penn = projectManhattan(LANDING_MAP_STOPS[2]!.lat, LANDING_MAP_STOPS[2]!.lng)
  assert.equal(ludlow.x > grove.x, true)
  assert.equal(penn.y < grove.y, true)
  assert.equal(grove.y < ludlow.y, true)
})
