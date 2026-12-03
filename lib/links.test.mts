import assert from "node:assert/strict"
import test from "node:test"

import { formatPlanSpan } from "./format-dates.ts"
import { displayLink, linkify } from "./links.ts"

test("a booking url reads as its site", () => {
  const shown = displayLink("https://www.airbnb.com/rooms/123?check_in=2027-06-11&adults=5", "Link")
  assert.deepEqual(shown, { href: "https://www.airbnb.com/rooms/123?check_in=2027-06-11&adults=5", text: "airbnb.com" })
})

test("a stored Booking label reads as the site", () => {
  const shown = displayLink("https://www.booking.com/hotel/pt/alfama?aid=1", "Booking")
  assert.equal(shown?.text, "booking.com")
  assert.equal(shown?.href, "https://www.booking.com/hotel/pt/alfama?aid=1")
})

test("a real label wins over the domain", () => {
  const shown = displayLink("https://maps.google.com/place/hanoi", "Map")
  assert.equal(shown?.text, "Map")
  assert.equal(shown?.href, "https://maps.google.com/place/hanoi")
})

test("notes keep the words around a url", () => {
  const parts = linkify("Door code is at https://www.airbnb.com/h/alfama.")
  assert.deepEqual(parts, [
    { kind: "text", text: "Door code is at " },
    { kind: "link", text: "airbnb.com", href: "https://www.airbnb.com/h/alfama" },
    { kind: "text", text: "." },
  ])
})

test("a date range names both days", () => {
  assert.equal(formatPlanSpan("2027-06-11", "2027-06-25"), "Fri, Jun 11 – Fri, Jun 25")
  assert.equal(formatPlanSpan("2027-06-11", "2027-06-11"), "Fri, Jun 11")
})
