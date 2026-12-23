import assert from "node:assert/strict"
import test from "node:test"

import {
  formatRouteDuration,
  formatTimezoneShift,
  travelRouteArc,
  travelRouteArcLabel,
  type TravelRouteSource,
} from "./travel-route-arc.ts"

function flight(partial: Partial<TravelRouteSource> = {}): TravelRouteSource {
  return {
    title: "TAP to Lisbon",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "SFO",
    locationTo: "LIS",
    planType: "flight",
    travelMode: "flight",
    ...partial,
  }
}

test("reads IATA codes from a Lisbon flight", () => {
  const route = travelRouteArc(flight())
  assert.ok(route)
  assert.equal(route.origin, "SFO")
  assert.equal(route.destination, "LIS")
  assert.equal(route.mode, "flight")
  assert.equal(route.originLabel, undefined)
  assert.equal(route.destinationLabel, undefined)
})

test("keeps a full label when the stored place is longer than the code", () => {
  const route = travelRouteArc(
    flight({
      location: "San Francisco (SFO)",
      locationTo: "Lisbon (LIS)",
    }),
  )
  assert.ok(route)
  assert.equal(route.origin, "SFO")
  assert.equal(route.destination, "LIS")
  assert.equal(route.originLabel, "San Francisco (SFO)")
  assert.equal(route.destinationLabel, "Lisbon (LIS)")
})

test("uses short city labels for a New York train", () => {
  const route = travelRouteArc({
    title: "New York to Philadelphia",
    notes: "Amtrak",
    startDate: "2027-06-15",
    endDate: "2027-06-15",
    location: "New York",
    locationTo: "Philadelphia",
    startTime: "11:05",
    endTime: "12:28",
    planType: "flight",
    travelMode: "train",
  })
  assert.ok(route)
  assert.equal(route.origin, "NYC")
  assert.equal(route.destination, "PHL")
  assert.equal(route.originLabel, "New York")
  assert.equal(route.destinationLabel, "Philadelphia")
  assert.equal(route.mode, "train")
  assert.equal(route.duration, "1h 23m")
  assert.equal(route.timezoneShift, undefined)
})

test("maps bus, shuttle, and walk to transit, taxi to drive, and ferry from the title", () => {
  assert.equal(
    travelRouteArc(flight({ title: "Bus to Porto", travelMode: "bus", location: "Lisbon", locationTo: "Porto" }))
      ?.mode,
    "transit",
  )
  assert.equal(
    travelRouteArc(
      flight({ title: "Shuttle to the hotel", travelMode: "shuttle", location: "LIS", locationTo: "Alfama" }),
    )?.mode,
    "transit",
  )
  assert.equal(
    travelRouteArc(flight({ title: "Walk to Alfama", travelMode: "walk", location: "Baixa", locationTo: "Alfama" }))
      ?.mode,
    "transit",
  )
  assert.equal(
    travelRouteArc(flight({ title: "Taxi to Alfama", travelMode: "taxi", location: "LIS", locationTo: "Alfama" }))
      ?.mode,
    "drive",
  )
  assert.equal(
    travelRouteArc(
      flight({
        title: "Ferry to Cacilhas",
        travelMode: "bus",
        location: "Cais do Sodré",
        locationTo: "Cacilhas",
      }),
    )?.mode,
    "ferry",
  )
})

test("formats overnight SFO to LIS duration and timezone shift", () => {
  const route = travelRouteArc(
    flight({
      startTime: "16:40",
      endTime: "10:55",
      startTimeZone: "America/Los_Angeles",
      endTimeZone: "Europe/Lisbon",
    }),
  )
  assert.ok(route)
  assert.equal(route.duration, "10h 15m")
  assert.equal(route.timezoneShift, "+8h")
})

test("infers airport timezones when the item stores only clocks", () => {
  const route = travelRouteArc(
    flight({
      startTime: "16:40",
      endTime: "10:55",
    }),
  )
  assert.ok(route)
  assert.equal(route.duration, "10h 15m")
  assert.equal(route.timezoneShift, "+8h")
})

test("formats a westbound shift as a negative hour", () => {
  const route = travelRouteArc(
    flight({
      title: "TAP home",
      location: "LIS",
      locationTo: "SFO",
      startDate: "2026-11-24",
      endDate: "2026-11-24",
      startTime: "12:10",
      endTime: "15:40",
      startTimeZone: "Europe/Lisbon",
      endTimeZone: "America/Los_Angeles",
    }),
  )
  assert.ok(route)
  assert.equal(route.timezoneShift, "-8h")
  assert.ok(route.duration)
})

test("uses place codes and zones when location strings are city names", () => {
  const route = travelRouteArc(
    flight({
      location: "Minneapolis",
      locationTo: "Lisbon",
      startTime: "18:40",
      endTime: "08:15",
      place: { name: "Minneapolis", code: "MSP", timeZone: "America/Chicago", kind: "airport" },
      placeTo: { name: "Lisbon", code: "LIS", timeZone: "Europe/Lisbon", kind: "airport" },
    }),
  )
  assert.ok(route)
  assert.equal(route.origin, "MSP")
  assert.equal(route.destination, "LIS")
  assert.equal(route.originLabel, "Minneapolis")
  assert.equal(route.destinationLabel, "Lisbon")
  assert.equal(route.duration, "7h 35m")
  assert.equal(route.timezoneShift, "+6h")
})

test("returns null when origin or destination is missing", () => {
  assert.equal(travelRouteArc(flight({ locationTo: undefined })), null)
  assert.equal(travelRouteArc(flight({ location: "", locationTo: "LIS" })), null)
  assert.equal(travelRouteArc(flight({ location: "SFO", locationTo: "  " })), null)
})

test("returns null when origin and destination are the same", () => {
  assert.equal(travelRouteArc(flight({ location: "LIS", locationTo: "lis" })), null)
})

test("returns null for stays, activities, and notes", () => {
  assert.equal(
    travelRouteArc({
      title: "Alfama apartment",
      startDate: "2026-11-18",
      endDate: "2026-11-24",
      location: "Alfama, Lisbon",
      planType: "stay",
    }),
    null,
  )
  assert.equal(
    travelRouteArc({
      title: "Time Out Market",
      startDate: "2026-11-19",
      endDate: "2026-11-19",
      location: "Cais do Sodré",
      locationTo: "Lisbon",
      planType: "place",
    }),
    null,
  )
})

test("does not invent a route from a travel item with one city", () => {
  assert.equal(
    travelRouteArc({
      title: "Walk around Alfama",
      startDate: "2026-11-19",
      endDate: "2026-11-19",
      location: "Alfama",
      planType: "flight",
      travelMode: "walk",
    }),
    null,
  )
})

test("reads a route from locationTo even when planType is missing", () => {
  const route = travelRouteArc({
    title: "TAP to Lisbon",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "SFO",
    locationTo: "LIS",
  })
  assert.ok(route)
  assert.equal(route.origin, "SFO")
  assert.equal(route.destination, "LIS")
})

test("shortens a long station label without dropping the full name", () => {
  const route = travelRouteArc(
    flight({
      title: "Train to the Oriente station",
      travelMode: "train",
      location: "Lisbon Santa Apolonia",
      locationTo: "Lisbon Oriente Station Hall",
    }),
  )
  assert.ok(route)
  assert.equal(route.origin, "Apolon")
  assert.equal(route.destination, "Orient")
  assert.equal(route.originLabel, "Lisbon Santa Apolonia")
  assert.equal(route.destinationLabel, "Lisbon Oriente Station Hall")
})

test("maps long city and airport names to compact endpoint codes", () => {
  const route = travelRouteArc(
    flight({
      location: "San Francisco International",
      locationTo: "Rio de Janeiro",
    }),
  )
  assert.ok(route)
  assert.equal(route.origin, "SFO")
  assert.equal(route.destination, "GIG")
  assert.equal(route.originLabel, "San Francisco International")
  assert.equal(route.destinationLabel, "Rio de Janeiro")
  assert.ok(route.origin.length <= 6)
  assert.ok(route.destination.length <= 6)
})

test("maps Washington D.C. and New York City to short codes", () => {
  const route = travelRouteArc(
    flight({
      title: "Train to Washington",
      travelMode: "train",
      location: "New York City",
      locationTo: "Washington D.C.",
    }),
  )
  assert.ok(route)
  assert.equal(route.origin, "NYC")
  assert.equal(route.destination, "WAS")
  assert.equal(route.originLabel, "New York City")
  assert.equal(route.destinationLabel, "Washington D.C.")
})

test("clamps an unrecognized long endpoint to six characters", () => {
  const route = travelRouteArc(
    flight({
      location: "ABCDEFGHIJKLMNOPQRST",
      locationTo: "Somewhere Very Long Indeed",
    }),
  )
  assert.ok(route)
  assert.equal(route.origin.length, 6)
  assert.ok(route.destination.length <= 6)
  assert.equal(route.originLabel, "ABCDEFGHIJKLMNOPQRST")
  assert.equal(route.destinationLabel, "Somewhere Very Long Indeed")
})

test("omits duration when clocks are missing and still reports a timezone shift", () => {
  const route = travelRouteArc(flight())
  assert.ok(route)
  assert.equal(route.duration, undefined)
  assert.equal(route.timezoneShift, "+8h")
})

test("formats duration and shift helpers", () => {
  assert.equal(formatRouteDuration(7 * 3600000 + 45 * 60000), "7h 45m")
  assert.equal(formatRouteDuration(8 * 3600000), "8h")
  assert.equal(formatRouteDuration(45 * 60000), "45m")
  assert.equal(formatRouteDuration(0), undefined)
  assert.equal(formatTimezoneShift(360), "+6h")
  assert.equal(formatTimezoneShift(-300), "-5h")
  assert.equal(formatTimezoneShift(330), "+5h 30m")
  assert.equal(formatTimezoneShift(0), undefined)
})

test("builds an accessible route label", () => {
  const route = travelRouteArc(
    flight({
      startTime: "16:40",
      endTime: "10:55",
    }),
  )
  assert.ok(route)
  assert.equal(travelRouteArcLabel(route), "Flight, SFO to LIS, 10h 15m, +8h")
})
