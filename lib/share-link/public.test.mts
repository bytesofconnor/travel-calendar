import assert from "node:assert/strict"
import test from "node:test"

import { sanitizePublicTripShare } from "./public.ts"

const TOKEN = "LisbonShareViewPlaywrightToken0000000000000"
const NEXT = "LisbonShareRotatedPlaywrightTok000000000000"

const trip = {
  name: "Lisbon '26",
  startDate: "2026-11-18",
  endDate: "2026-11-24",
  themePack: "golden-hour",
  inviteCode: "lisbon26web",
  coverImageUrl: "https://images.example/lisbon.jpg",
}

const members = [
  {
    userId: "user_blake",
    displayName: "Blake Noodleman",
    email: "blake.noodleman@example.test",
    role: "owner",
  },
  {
    userId: "user_marcus",
    displayName: "Marcus Pringle",
    email: "marcus.pringle@example.test",
    role: "partner",
  },
]

const items = [
  {
    _id: "item_flight",
    title: "TAP to Lisbon",
    notes: "Private seat notes",
    confirmation: "ABC123",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "SFO",
    locationTo: "LIS",
    planType: "flight",
    startTime: "16:40",
    linkUrl: "https://flytap.example/lisbon",
    linkLabel: "TAP",
    createdBy: "user_blake",
  },
  {
    _id: "item_stay",
    title: "Alfama apartment",
    notes: "Lockbox 4411",
    startDate: "2026-11-18",
    endDate: "2026-11-24",
    location: "Alfama, Lisbon",
    planType: "stay",
    place: { name: "Alfama, Lisbon", lat: 38.712, lng: -9.13, timeZone: "Europe/Lisbon" },
    attendeeIds: ["user_blake", "user_marcus"],
  },
  {
    _id: "item_pending",
    title: "Unconfirmed rooftop dinner",
    status: "pending",
    startDate: "2026-11-20",
    endDate: "2026-11-20",
    location: "Alfama",
  },
  {
    _id: "item_note",
    title: "Dated note",
    planType: "note",
    startDate: "2026-11-19",
    endDate: "2026-11-19",
    location: "Lisbon",
  },
]

test("sanitizer keeps confirmed plans and strips private fields", () => {
  const view = sanitizePublicTripShare({
    requestedToken: TOKEN,
    link: { token: TOKEN },
    trip,
    members,
    items,
    ideas: [{ text: "Maybe a tuk-tuk", linkUrl: "https://ideas.example" }],
    proposals: [{ title: "Unconfirmed rooftop dinner", status: "pending" }],
    notes: { content: "Private trip note with blake.noodleman@example.test" },
  })
  assert.ok(view)
  assert.equal(view.name, "Lisbon '26")
  assert.equal(view.startDate, "2026-11-18")
  assert.equal(view.themePack, "golden-hour")
  assert.deepEqual(
    view.members.map((member) => member.displayName),
    ["Blake Noodleman", "Marcus Pringle"],
  )
  assert.equal(view.members[0]?.initials, "BN")
  assert.deepEqual(
    view.items.map((item) => item.title),
    ["TAP to Lisbon", "Alfama apartment"],
  )
  assert.equal(view.items[0]?.locationTo, "LIS")
  assert.equal(view.items[1]?.place?.name, "Alfama, Lisbon")
  assert.deepEqual(view.items[1]?.going, ["Blake Noodleman", "Marcus Pringle"])

  const dumped = JSON.stringify(view)
  for (const secret of [
    "blake.noodleman@example.test",
    "marcus.pringle@example.test",
    "lisbon26web",
    TOKEN,
    "tg_",
    "tc_",
    "Private seat notes",
    "Lockbox 4411",
    "ABC123",
    "Unconfirmed rooftop dinner",
    "Maybe a tuk-tuk",
    "Private trip note",
    "user_blake",
  ]) {
    assert.equal(dumped.includes(secret), false, secret)
  }
})

test("revoked and rotated tokens return null", () => {
  assert.equal(
    sanitizePublicTripShare({
      requestedToken: TOKEN,
      link: { token: TOKEN, revokedAt: 1 },
      trip,
      members,
      items,
    }),
    null,
  )
  assert.equal(
    sanitizePublicTripShare({
      requestedToken: TOKEN,
      link: { token: NEXT },
      trip,
      members,
      items,
    }),
    null,
  )
  assert.equal(
    sanitizePublicTripShare({
      requestedToken: TOKEN,
      link: null,
      trip,
      members,
      items,
    }),
    null,
  )
})
