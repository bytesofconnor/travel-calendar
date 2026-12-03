import assert from "node:assert/strict"
import test from "node:test"

import {
  autoTitle,
  buildPlan,
  composerDate,
  defaultPlanDate,
  draftErrors,
  draftTitle,
  fieldsFromNew,
  flightWhen,
  guessPlanType,
  headingFor,
  homeRole,
  isBareTitle,
  resolvePlanType,
  tripPlaceHint,
  type PlanDraft,
} from "./plan-form.ts"

const day = "2027-06-14"

function draft(overrides: Partial<PlanDraft> = {}): PlanDraft {
  return {
    type: "stay",
    customTitle: "",
    titleEdited: false,
    name: "",
    where: "",
    from: "",
    to: "",
    flightCode: "",
    mode: "flight",
    startDate: day,
    endDate: "2027-06-18",
    startTime: "",
    endTime: "",
    startZone: "",
    endZone: "",
    notes: "",
    address: "",
    confirmation: "",
    linkLabel: "",
    linkUrl: "",
    ...overrides,
  }
}

test("a bare Stay is never the saved title", () => {
  assert.equal(isBareTitle("Stay"), true)
  const stay = draft({ where: "Airbnb in Hanoi Old Quarter" })
  assert.equal(draftTitle(stay), "Stay · Airbnb in Hanoi Old Quarter")
  assert.equal(autoTitle("flight", { from: "DC", to: "Hanoi" }), "Fly DC to Hanoi")
  const saved = buildPlan(stay, day)
  assert.equal(saved?.title, "Stay · Airbnb in Hanoi Old Quarter")
  assert.equal(saved?.planType, "stay")
})

test("flight title builds from the cities when the title is blank", () => {
  const flight = draft({
    type: "flight",
    from: "Hanoi",
    to: "Da Nang",
    endDate: day,
    flightCode: "VN 123",
  })
  assert.equal(draftTitle(flight), "Fly Hanoi to Da Nang")
  const saved = buildPlan(flight, day)
  assert.equal(saved?.title, "Fly Hanoi to Da Nang")
  assert.equal(saved?.location, "Hanoi")
  assert.equal(saved?.locationTo, "Da Nang")
  assert.equal(saved?.flightCode, "VN 123")
})

test("a custom title is kept", () => {
  const flight = draft({
    type: "flight",
    customTitle: "Ride from LIS",
    titleEdited: true,
    from: "LIS",
    to: "Lisbon",
    endDate: day,
  })
  assert.equal(draftTitle(flight), "Ride from LIS")
})

test("freeform text guesses a type", () => {
  assert.equal(guessPlanType("Fly DC to Hanoi"), "flight")
  assert.equal(guessPlanType("MN to DC"), "flight")
  assert.equal(guessPlanType("Airbnb in Hanoi"), "stay")
  assert.equal(guessPlanType("Note: pack raincoats"), "place")
  assert.equal(guessPlanType("Train street coffee"), "place")
})

test("legacy plans open as the type a person would expect", () => {
  assert.equal(
    resolvePlanType({ title: "Fly DC to Hanoi", location: "DC", startDate: day, endDate: day }),
    "flight",
  )
  assert.equal(homeRole({ title: "Fly DC to Hanoi", location: "DC", startDate: day, endDate: day }), "flight")
  assert.equal(
    homeRole({
      title: "MN to DC",
      location: "MSP",
      locationTo: "DCA",
      startDate: day,
      endDate: day,
    }),
    "flight",
  )
  assert.equal(
    homeRole({
      title: "Ride to SFO",
      location: "San Francisco",
      locationTo: "SFO",
      startDate: day,
      endDate: day,
    }),
    "transport",
  )
  assert.equal(
    resolvePlanType({
      title: "Alfama apartment",
      location: "Alfama",
      startDate: day,
      endDate: "2027-06-20",
    }),
    "stay",
  )
  assert.equal(
    resolvePlanType({ title: "Time Out Market", location: "Cais", startDate: day, endDate: day }),
    "place",
  )
  assert.equal(
    resolvePlanType({
      planType: "note",
      title: "Pack raincoats",
      location: "",
      startDate: day,
      endDate: day,
    }),
    "note",
  )
})

test("a picked place is stored and free text is not", () => {
  const saved = buildPlan(
    draft({
      where: "Hanoi",
      wherePlace: { name: "Hanoi", lat: 21.028, lng: 105.854, country: "VN", timeZone: "Asia/Bangkok" },
    }),
    day,
  )
  assert.equal(saved?.place?.lat, 21.028)
  assert.equal(saved?.place?.timeZone, "Asia/Bangkok")
  const typed = buildPlan(draft({ where: "Hanoi", wherePlace: { name: "Hanoi Old Quarter", lat: 1, lng: 2 } }), day)
  assert.equal(typed?.place, undefined)
  assert.equal(typed?.location, "Hanoi")
})

test("validation names the missing field and still allows a note without a date", () => {
  assert.equal(draftErrors(draft({ where: "" })).where, "Add where you're staying.")
  const note = buildPlan(draft({ type: "note", name: "Pack raincoats", startDate: "", endDate: "" }), day)
  assert.equal(note?.title, "Pack raincoats")
  assert.equal(note?.startDate, day)
  assert.equal(note?.location, "")
})

test("a flight clock names the zone and the next day", () => {
  assert.equal(
    flightWhen({
      departTime: "10:00",
      arriveTime: "12:00",
      departDate: day,
      arriveDate: day,
      departZone: "America/Chicago",
      arriveZone: "America/New_York",
      departCity: "Minneapolis",
      arriveCity: "Washington",
    }),
    "Departs 10:00 AM Central (Minneapolis) · Arrives 12:00 PM Eastern (Washington)",
  )
  assert.match(
    flightWhen({
      departTime: "22:00",
      arriveTime: "12:00",
      departDate: day,
      arriveDate: "2027-06-15",
      departZone: "America/Chicago",
      arriveZone: "Asia/Ho_Chi_Minh",
      departCity: "Minneapolis",
      arriveCity: "Hanoi",
    }),
    /Arrives 12:00 PM Vietnam \(Hanoi\) \+1$/,
  )
})

test("a short place label still stores the picked place", () => {
  const saved = buildPlan(
    draft({
      type: "flight",
      from: "MSP · Minneapolis–Saint Paul",
      to: "DCA · Washington National",
      fromPlace: {
        name: "Minneapolis–Saint Paul International Airport",
        label: "MSP · Minneapolis–Saint Paul",
        kind: "airport",
        code: "MSP",
        city: "Minneapolis",
        lat: 44.88,
        lng: -93.22,
        country: "US",
        timeZone: "America/Chicago",
      },
      toPlace: {
        name: "Ronald Reagan Washington National Airport",
        label: "DCA · Washington National",
        kind: "airport",
        code: "DCA",
        city: "Washington",
        lat: 38.85,
        lng: -77.04,
        country: "US",
        timeZone: "America/New_York",
      },
      startTime: "10:00",
      endTime: "12:00",
      startZone: "America/Chicago",
      endZone: "America/New_York",
    }),
    day,
  )
  assert.equal(saved?.place?.code, "MSP")
  assert.equal(saved?.placeTo?.label, "DCA · Washington National")
  assert.equal(saved?.startTimeZone, "America/Chicago")
  assert.equal(saved?.endTimeZone, "America/New_York")
})

test("add uses the selected day, then the day in view, then the trip's first day", () => {
  assert.equal(
    composerDate({ selected: "2027-06-21", visible: "2027-06-20", tripStart: "2027-06-11", today: "2026-11-29" }),
    "2027-06-21",
  )
  assert.equal(
    composerDate({ visible: "2027-06-21", tripStart: "2027-06-11", today: "2026-11-29" }),
    "2027-06-21",
  )
  assert.equal(composerDate({ tripStart: "2027-06-11", today: "2026-11-29" }), "2027-06-11")
  assert.equal(composerDate({ today: "2026-11-29" }), "2026-11-29")
  assert.equal(
    composerDate({ selected: "  ", visible: " 2027-06-21 ", tripStart: " 2027-06-11 ", today: " 2026-11-29 " }),
    "2027-06-21",
  )
})

test("a new plan uses the tapped day, or the trip, never today when the trip is ahead", () => {
  assert.equal(
    defaultPlanDate({ tapped: "2027-06-04", tripStart: "2027-06-01", tripEnd: "2027-06-14", today: "2026-11-20" }),
    "2027-06-04",
  )
  assert.equal(defaultPlanDate({ tripStart: "2027-06-01", tripEnd: "2027-06-14", today: "2026-11-20" }), "2027-06-01")
  assert.equal(
    defaultPlanDate({
      tripStart: "2026-11-18",
      tripEnd: "2026-11-24",
      plans: [{ startDate: "2026-11-18", endDate: "2026-11-20" }],
      today: "2026-11-19",
    }),
    "2026-11-21",
  )
  assert.equal(
    defaultPlanDate({
      tripStart: "2026-11-18",
      tripEnd: "2026-11-24",
      plans: [{ startDate: "2026-11-18", endDate: "2026-11-24" }],
      today: "2026-11-19",
    }),
    "2026-11-18",
  )
})

test("travel modes title themselves and a ground mode is a ride", () => {
  assert.equal(autoTitle("flight", { mode: "train", from: "Hanoi", to: "Lao Cai" }), "Train Hanoi → Lao Cai")
  assert.equal(autoTitle("flight", { mode: "taxi", to: "hotel", carrier: "Grab" }), "Grab to hotel")
  assert.equal(autoTitle("flight", { mode: "walk", to: "Old Quarter" }), "Walk to Old Quarter")
  assert.equal(autoTitle("flight", { from: "DC", to: "Hanoi" }), "Fly DC to Hanoi")
  const train = buildPlan(
    draft({ type: "flight", mode: "train", from: "Hanoi", to: "Lao Cai", endDate: day }),
    day,
  )
  assert.equal(train?.travelMode, "train")
  assert.equal(train?.planType, "flight")
  assert.equal(
    homeRole({
      title: "Hanoi to Lao Cai",
      planType: "flight",
      travelMode: "train",
      location: "Hanoi",
      locationTo: "Lao Cai",
      startDate: day,
      endDate: day,
    }),
    "transport",
  )
  assert.equal(
    homeRole({
      title: "Fly HAN to SGN",
      planType: "flight",
      location: "HAN",
      locationTo: "SGN",
      startDate: day,
      endDate: day,
    }),
    "flight",
  )
  const ride = fieldsFromNew(
    "flight",
    { title: "Ride from LIS", location: "LIS", locationTo: "Lisbon", startDate: day, endDate: day },
    day,
  )
  assert.equal(ride.mode, "flight")
  assert.equal(ride.customTitle, "Ride from LIS")
  assert.equal(ride.from, "LIS")
  assert.equal(ride.to, "Lisbon")
  const grab = fieldsFromNew("flight", { title: "Grab to hotel", startDate: day }, day)
  assert.equal(grab.mode, "taxi")
  assert.equal(grab.to, "hotel")
  assert.equal(grab.flightCode, "Grab")
  assert.equal(grab.titleEdited, false)
  assert.equal(draftTitle(grab), "Grab to hotel")
  const legacy = fieldsFromNew("flight", { title: "TAP to Lisbon", location: "SFO", locationTo: "LIS", startDate: day, endDate: day }, day)
  assert.equal(legacy.mode, "flight")
  const walk = draft({ type: "flight", mode: "taxi", from: "Noi Bai", to: "hotel", startDate: day, endDate: "" })
  assert.equal(draftErrors(walk).endDate, undefined)
  assert.equal(buildPlan(walk, day)?.endDate, day)
})

test("a stay booking url keeps the address as a link without the word Booking", () => {
  const saved = buildPlan(
    draft({ where: "Alfama", address: "https://www.booking.com/hotel/pt/alfama" }),
    day,
  )
  assert.equal(saved?.address, undefined)
  assert.equal(saved?.link?.url, "https://www.booking.com/hotel/pt/alfama")
  assert.equal(saved?.link?.label, "")
})

test("headings and trip hints stay short", () => {
  assert.equal(headingFor("stay", false), "Add a stay")
  assert.equal(headingFor("flight", true), "Edit flight")
  assert.equal(headingFor("place", false), "Add an activity")
  assert.equal(headingFor("place", true), "Edit activity")
  assert.equal(tripPlaceHint("Vietnam '27"), "Vietnam")
  assert.equal(tripPlaceHint("Lisbon with you"), "Lisbon")
})
