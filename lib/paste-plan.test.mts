import assert from "node:assert/strict"
import test from "node:test"

import { fieldsFromNew, type PlanDraft } from "./plan-form.ts"
import { draftFromPaste, parsePastePlan } from "./paste-plan.ts"

const domesticFlight = `
Delta Air Lines
Confirmation: NDL412
Flight DL 412
From: MSP
To: JFK
Date: June 12, 2026
Depart: 8:15 AM
Arrive: 12:05 PM
https://www.delta.com/receipt/NDL412
Passenger: Blake Noodleman
`.trim()

const overnightFlight = `
TAP Air Portugal
Record locator: TP9K2L
Flight TP 204
MSP to LIS
Depart: 12 June 2026 6:40 PM
Arrive: 13 June 2026 8:15 AM
https://www.flytap.com/manage/TP9K2L
Passenger: Tilly Fizz
`.trim()

const hotelStay = `
Hotel AlmaLusa Baixa
Rua do Comercio 70, Lisbon
Check-in: June 13, 2026
Check-out: June 16, 2026
Confirmation: ALM8842
https://www.almalusa.com/baixa
Guest: Marcus Pringle
`.trim()

const airbnbStay = `
Airbnb reservation confirmed
Listing: Alfama studio
Address: Rua dos Remedios 12, Lisbon
Check-in: 6/13/26 after 3:00 PM
Check-out: 6/16/26 by 11:00 AM
Confirmation code: HM4K2PL
https://www.airbnb.com/rooms/998877
Host: Tilly Fizz
`.trim()

const trainTicket = `
Train ticket
Comboios de Portugal
IC 572
Lisboa Santa Apolonia to Porto Campanha
14 June 2026
Depart 09:05
Arrive 11:52
Confirmation: CP77821
Passenger: Gus Butterfield
`.trim()

const restaurant = `
Taberna da Rua das Flores
Dinner reservation confirmed
Friday, June 12, 2026 at 8:00 PM
Party of 4 for Gus Butterfield
Confirmation: TDF441
https://www.tabernadasflores.pt/reserve
`.trim()

const messyPlace = `
June 12, 2026
Taberna da Rua das Flores
https://www.tabernadasflores.pt
`.trim()

function currentDraft(date = "2026-11-18"): PlanDraft {
  return fieldsFromNew("place", null, date)
}

test("empty and garbage input never throw and invent no dates", () => {
  for (const text of ["", "   ", "asdf qwer", "hello there", "???"]) {
    const parsed = parsePastePlan(text)
    assert.equal(parsed.kind, null)
    assert.equal(parsed.startDate, "")
    assert.equal(parsed.endDate, "")
    assert.equal(parsed.startTime, "")
    assert.equal(parsed.endTime, "")
    assert.equal(parsed.confidence, "none")
  }
})

test("a date without a year stays empty", () => {
  const parsed = parsePastePlan("Dinner on June 12 at Taberna da Rua das Flores")
  assert.equal(parsed.startDate, "")
  assert.equal(parsed.endDate, "")
})

test("ISO dates and 24-hour times stay on the parsed plan", () => {
  const parsed = parsePastePlan(
    "Flight UA 881\nFrom: JFK\nTo: LHR\nDate: 2026-06-12\nDepart: 14:30\nArrive: 2026-06-13 02:10\nConfirmation: UA881ZX",
  )
  assert.equal(parsed.kind, "travel")
  assert.equal(parsed.from, "JFK")
  assert.equal(parsed.to, "LHR")
  assert.equal(parsed.flightCode, "UA 881")
  assert.equal(parsed.startDate, "2026-06-12")
  assert.equal(parsed.endDate, "2026-06-13")
  assert.equal(parsed.startTime, "14:30")
  assert.equal(parsed.endTime, "02:10")
  assert.equal(parsed.title.includes("UA881ZX"), false)
})

test("slash dates use US month/day unless the first number is past 12", () => {
  const us = parsePastePlan("Hotel AlmaLusa Baixa\nCheck-in: 6/12/26\nCheck-out: 6/16/26")
  assert.equal(us.startDate, "2026-06-12")
  assert.equal(us.endDate, "2026-06-16")
  const dayFirst = parsePastePlan("Hotel AlmaLusa Baixa\nCheck-in: 13/6/26\nCheck-out: 16/6/26")
  assert.equal(dayFirst.startDate, "2026-06-13")
  assert.equal(dayFirst.endDate, "2026-06-16")
})

test("a domestic flight fills route, times, code, and confirmation notes", () => {
  const parsed = parsePastePlan(domesticFlight)
  assert.equal(parsed.kind, "travel")
  assert.equal(parsed.travelMode, "flight")
  assert.equal(parsed.from, "MSP")
  assert.equal(parsed.to, "JFK")
  assert.equal(parsed.flightCode, "DL 412")
  assert.equal(parsed.startDate, "2026-06-12")
  assert.equal(parsed.endDate, "2026-06-12")
  assert.equal(parsed.startTime, "08:15")
  assert.equal(parsed.endTime, "12:05")
  assert.equal(parsed.confirmation, "NDL412")
  assert.equal(parsed.linkUrl, "https://www.delta.com/receipt/NDL412")
  assert.equal(parsed.notes, "Confirmation NDL412")
  assert.equal(parsed.title, "Delta DL 412 MSP → JFK")
  assert.equal(parsed.title.includes("NDL412"), false)
  assert.equal(parsed.title.includes("https://"), false)
  assert.equal(parsed.confidence, "high")
})

test("an overnight international flight keeps both dates", () => {
  const parsed = parsePastePlan(overnightFlight)
  assert.equal(parsed.kind, "travel")
  assert.equal(parsed.travelMode, "flight")
  assert.equal(parsed.from, "MSP")
  assert.equal(parsed.to, "LIS")
  assert.equal(parsed.flightCode, "TP 204")
  assert.equal(parsed.startDate, "2026-06-12")
  assert.equal(parsed.endDate, "2026-06-13")
  assert.equal(parsed.startTime, "18:40")
  assert.equal(parsed.endTime, "08:15")
  assert.equal(parsed.confirmation, "TP9K2L")
  assert.equal(parsed.title, "TAP TP 204 MSP → LIS")
  assert.equal(parsed.title.includes("TP9K2L"), false)
})

test("a hotel stay puts the name in where and the street in address", () => {
  const parsed = parsePastePlan(hotelStay)
  assert.equal(parsed.kind, "stay")
  assert.equal(parsed.where, "Hotel AlmaLusa Baixa")
  assert.equal(parsed.address, "Rua do Comercio 70, Lisbon")
  assert.equal(parsed.startDate, "2026-06-13")
  assert.equal(parsed.endDate, "2026-06-16")
  assert.equal(parsed.confirmation, "ALM8842")
  assert.equal(parsed.notes, "")
  assert.equal(parsed.linkUrl, "https://www.almalusa.com/baixa")
  assert.equal(parsed.title.includes("ALM8842"), false)
})

test("an Airbnb stay reads the listing, address, and two-digit year", () => {
  const parsed = parsePastePlan(airbnbStay)
  assert.equal(parsed.kind, "stay")
  assert.equal(parsed.where, "Alfama studio")
  assert.equal(parsed.address, "Rua dos Remedios 12, Lisbon")
  assert.equal(parsed.startDate, "2026-06-13")
  assert.equal(parsed.endDate, "2026-06-16")
  assert.equal(parsed.startTime, "15:00")
  assert.equal(parsed.endTime, "11:00")
  assert.equal(parsed.confirmation, "HM4K2PL")
  assert.equal(parsed.linkUrl, "https://www.airbnb.com/rooms/998877")
})

test("a train ticket is travel with train mode", () => {
  const parsed = parsePastePlan(trainTicket)
  assert.equal(parsed.kind, "travel")
  assert.equal(parsed.travelMode, "train")
  assert.equal(parsed.from, "Lisboa Santa Apolonia")
  assert.equal(parsed.to, "Porto Campanha")
  assert.equal(parsed.flightCode, "IC 572")
  assert.equal(parsed.startDate, "2026-06-14")
  assert.equal(parsed.startTime, "09:05")
  assert.equal(parsed.endTime, "11:52")
  assert.equal(parsed.confirmation, "CP77821")
  assert.equal(parsed.notes, "Confirmation CP77821")
  assert.equal(parsed.title.includes("CP77821"), false)
})

test("a restaurant reservation is an activity", () => {
  const parsed = parsePastePlan(restaurant)
  assert.equal(parsed.kind, "place")
  assert.equal(parsed.title, "Dinner at Taberna da Rua das Flores")
  assert.equal(parsed.startDate, "2026-06-12")
  assert.equal(parsed.startTime, "20:00")
  assert.equal(parsed.confirmation, "TDF441")
  assert.equal(parsed.notes, "Confirmation TDF441")
  assert.equal(parsed.linkUrl, "https://www.tabernadasflores.pt/reserve")
  assert.equal(parsed.title.includes("TDF441"), false)
})

test("partial messy text keeps the date, name, and link", () => {
  const parsed = parsePastePlan(messyPlace)
  assert.equal(parsed.kind, "place")
  assert.equal(parsed.title, "Taberna da Rua das Flores")
  assert.equal(parsed.startDate, "2026-06-12")
  assert.equal(parsed.linkUrl, "https://www.tabernadasflores.pt")
  assert.equal(parsed.confirmation, "")
  assert.notEqual(parsed.confidence, "none")
})

test("draftFromPaste maps travel to flight and fills airport zones", () => {
  const parsed = parsePastePlan(overnightFlight)
  const next = draftFromPaste(parsed, currentDraft())
  assert.equal(next.type, "flight")
  assert.equal(next.mode, "flight")
  assert.equal(next.from, "MSP")
  assert.equal(next.to, "LIS")
  assert.equal(next.flightCode, "TP 204")
  assert.equal(next.customTitle, "TAP TP 204 MSP → LIS")
  assert.equal(next.startDate, "2026-06-12")
  assert.equal(next.endDate, "2026-06-13")
  assert.equal(next.startTime, "18:40")
  assert.equal(next.endTime, "08:15")
  assert.equal(next.startZone, "America/Chicago")
  assert.equal(next.endZone, "Europe/Lisbon")
  assert.equal(next.notes, "Confirmation TP9K2L")
  assert.equal(next.confirmation, "")
  assert.equal(next.linkUrl, "https://www.flytap.com/manage/TP9K2L")
})

test("draftFromPaste keeps the sheet date when the paste has none", () => {
  const parsed = parsePastePlan("Hotel AlmaLusa Baixa\nRua do Comercio 70, Lisbon")
  const next = draftFromPaste(parsed, currentDraft("2026-11-18"))
  assert.equal(parsed.startDate, "")
  assert.equal(next.type, "stay")
  assert.equal(next.where, "Hotel AlmaLusa Baixa")
  assert.equal(next.address, "Rua do Comercio 70, Lisbon")
  assert.equal(next.startDate, "2026-11-18")
  assert.equal(next.endDate, "2026-11-18")
})

test("draftFromPaste stores a stay confirmation on the stay field", () => {
  const parsed = parsePastePlan(hotelStay)
  const next = draftFromPaste(parsed, currentDraft())
  assert.equal(next.type, "stay")
  assert.equal(next.where, "Hotel AlmaLusa Baixa")
  assert.equal(next.confirmation, "ALM8842")
  assert.equal(next.notes, "")
  assert.equal(next.startDate, "2026-06-13")
  assert.equal(next.endDate, "2026-06-16")
})

test("draftFromPaste fills an activity name from the parsed title", () => {
  const parsed = parsePastePlan(restaurant)
  const next = draftFromPaste(parsed, currentDraft())
  assert.equal(next.type, "place")
  assert.equal(next.name, "Dinner at Taberna da Rua das Flores")
  assert.equal(next.startDate, "2026-06-12")
  assert.equal(next.startTime, "20:00")
  assert.equal(next.notes, "Confirmation TDF441")
  assert.equal(next.linkUrl, "https://www.tabernadasflores.pt/reserve")
})
