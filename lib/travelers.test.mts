import assert from "node:assert/strict"
import test from "node:test"

import {
  addPlanTitle,
  addedPlanMessage,
  inviteCopy,
  travelerAccessibleName,
  travelerFaces,
  travelerLabel,
} from "./travelers.ts"

const you = { userId: "you", displayName: "Blake Noodleman" }
const marcus = { userId: "marcus", displayName: "Marcus Pringle" }
const gus = { userId: "gus", displayName: "Gus Butterfield" }
const tilly = { userId: "tilly", displayName: "Tilly Fizz" }
const rowan = { userId: "rowan", displayName: "Rowan Hale" }

function party(count: number) {
  return [you, marcus, gus, tilly, rowan].slice(0, count)
}

test("the header label fits one person, a pair, three people, and a larger group", () => {
  assert.equal(travelerLabel(party(1), "you"), "Just you")
  assert.equal(travelerLabel(party(2), "you"), "you & Marcus")
  assert.equal(travelerLabel(party(3), "you"), "you & Marcus & Gus")
  assert.equal(travelerLabel(party(4), "you"), "you + 3 others")
  assert.equal(travelerLabel(party(5), "you"), "you + 4 others")
})

test("the stack names everyone", () => {
  assert.equal(travelerAccessibleName(party(1), "you"), "1 traveler: you")
  assert.equal(travelerAccessibleName(party(5), "you"), "5 travelers: you, Marcus, Gus, Tilly, Rowan")
  assert.equal(travelerFaces(party(5), "you").shown.length, 5)
  assert.equal(travelerFaces(party(5), "you").extra, 0)
  assert.equal(travelerFaces(party(3), "you").extra, 0)
})

test("add names everyone, or the people who are in", () => {
  const members = party(4)
  assert.equal(addPlanTitle(undefined, members), "Add for everyone")
  assert.equal(addPlanTitle(["you", "marcus"], members), "Add for Blake Noodleman and Marcus Pringle")
  assert.equal(addedPlanMessage(["you", "gus"], members), "Added for Blake Noodleman and Gus Butterfield.")
  assert.equal(addedPlanMessage(undefined, members), "Added for everyone.")
})

test("invite speaks to a group", () => {
  assert.equal(inviteCopy("Lisbon '26", party(1), "you").title, "Invite the people you're traveling with")
  const group = inviteCopy("Lisbon '26", party(5), "you")
  assert.equal(group.title, "Invite someone else")
  assert.match(group.description, /Marcus, Gus, Tilly, and Rowan are already on this trip/)
  assert.match(group.description, /Lisbon '26/)
  assert.doesNotMatch(`${group.title} ${group.description}`, /partner|heartbeat|both of you/i)
})
