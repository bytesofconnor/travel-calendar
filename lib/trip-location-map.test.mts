import assert from "node:assert/strict"
import test from "node:test"

import {
  dayRouteScene,
  dayStops,
  formatDistanceKm,
  haversineKm,
  lookupGazetteer,
  mapsHref,
  projectStops,
  resolveCoordinates,
  stopFromItem,
  stopScene,
  type MapItem,
} from "./trip-location-map.ts"

const lisbonStay: MapItem = {
  id: "item_stay",
  title: "Alfama apartment",
  location: "Alfama, Lisbon",
  startDate: "2026-11-18",
  endDate: "2026-11-24",
  planType: "stay",
  place: { name: "Alfama, Lisbon", lat: 38.712, lng: -9.13 },
}

const lisbonFlight: MapItem = {
  id: "item_flight",
  title: "TAP to Lisbon",
  location: "SFO",
  locationTo: "LIS",
  startDate: "2026-11-18",
  endDate: "2026-11-18",
  planType: "flight",
}

const market: MapItem = {
  id: "item_place",
  title: "Time Out Market",
  location: "Cais do Sodré",
  startDate: "2026-11-19",
  endDate: "2026-11-19",
  planType: "place",
}

const tiles: MapItem = {
  id: "item_tiles",
  title: "Tile museum",
  location: "Azulejo",
  startDate: "2026-11-20",
  endDate: "2026-11-20",
  planType: "place",
}

const fado: MapItem = {
  id: "item_fado",
  title: "Fado night",
  location: "Alfama",
  startDate: "2026-11-21",
  endDate: "2026-11-21",
  planType: "place",
}

const pastel: MapItem = {
  id: "item_pastel",
  title: "Pastel run",
  location: "Belem",
  startDate: "2026-11-22",
  endDate: "2026-11-22",
  planType: "place",
}

const newYorkStay: MapItem = {
  id: "stay",
  title: "The Ludlow",
  location: "Lower East Side",
  startDate: "2027-06-11",
  endDate: "2027-06-16",
  planType: "stay",
}

const grove: MapItem = {
  id: "dinner",
  title: "Dinner on Grove",
  location: "Grove Street",
  startDate: "2027-06-15",
  endDate: "2027-06-15",
  planType: "place",
}

test("stored lat and lng win over the gazetteer", () => {
  const resolved = resolveCoordinates({
    location: "Lisbon",
    place: { name: "Alfama, Lisbon", lat: 38.712, lng: -9.13 },
  })
  assert.equal(resolved?.source, "stored")
  assert.equal(resolved?.lat, 38.712)
  assert.equal(resolved?.lng, -9.13)
})

test("seeded Lisbon and New York names resolve offline", () => {
  assert.equal(lookupGazetteer("Alfama, Lisbon")?.label, "Alfama, Lisbon")
  assert.equal(lookupGazetteer("Cais do Sodré")?.label, "Cais do Sodré")
  assert.equal(lookupGazetteer("Azulejo")?.label, "Azulejo")
  assert.equal(lookupGazetteer("Belem")?.label, "Belém")
  assert.equal(lookupGazetteer("LIS")?.label, "LIS")
  assert.equal(lookupGazetteer("SFO")?.label, "SFO")
  assert.equal(lookupGazetteer("Lower East Side")?.label, "Lower East Side")
  assert.equal(lookupGazetteer("Grove Street")?.label, "Grove Street")
  assert.equal(lookupGazetteer("JFK")?.label, "JFK")
  assert.equal(lookupGazetteer("Washington DC")?.label, "Washington DC")
  assert.equal(lookupGazetteer("DC")?.label, "DC")
  assert.equal(lookupGazetteer("MSP")?.label, "MSP")
  assert.equal(resolveCoordinates({ location: "Cais do Sodré" })?.source, "gazetteer")
  assert.equal(resolveCoordinates({ location: "The Ludlow" })?.source, "gazetteer")
})

test("an unknown name gets a stable seed near known stops", () => {
  const first = resolveCoordinates({ location: "Lockbox courtyard", near: { lat: 38.71, lng: -9.14 } })
  const second = resolveCoordinates({ location: "Lockbox courtyard", near: { lat: 38.71, lng: -9.14 } })
  assert.equal(first?.source, "seed")
  assert.deepEqual(first, second)
  assert.ok(first)
  assert.ok(Math.abs(first.lat - 38.71) < 0.03)
  assert.ok(Math.abs(first.lng + 9.14) < 0.03)
})

test("empty location without coordinates stays unresolved", () => {
  assert.equal(resolveCoordinates({ location: "  " }), null)
  assert.equal(stopFromItem({ ...market, location: "", place: undefined }), null)
})

test("arrival day keeps the destination and drops a far origin", () => {
  const stops = dayStops([lisbonFlight, lisbonStay], "2026-11-18")
  assert.deepEqual(
    stops.map((stop) => stop.label),
    ["LIS", "Alfama, Lisbon"],
  )
  assert.equal(stops[0]?.source, "gazetteer")
  assert.equal(stops[1]?.source, "stored")
  assert.equal(stops[0]?.n, 1)
  assert.equal(stops[1]?.n, 2)
})

test("a Lisbon day with a stay and a named stop builds a route", () => {
  const stops = dayStops([lisbonStay, market], "2026-11-19")
  assert.equal(stops.length, 2)
  assert.equal(stops[0]?.label, "Alfama, Lisbon")
  assert.equal(stops[1]?.label, "Cais do Sodré")
  const scene = dayRouteScene([lisbonStay, market, tiles, fado, pastel], "2026-11-19")
  assert.ok(scene)
  assert.equal(scene.pins.length, 2)
  assert.match(scene.route, /^M/)
  assert.ok(scene.distanceKm && scene.distanceKm > 0.5 && scene.distanceKm < 5)
  assert.ok(scene.distanceLabel)
  assert.equal(scene.realCoords, true)
  assert.ok(scene.contours.length >= 4)
  assert.ok(scene.grid.length >= 4)
})

test("New York seed names make a local day route", () => {
  const scene = dayRouteScene([newYorkStay, grove], "2027-06-15")
  assert.ok(scene)
  assert.equal(scene.pins.length, 2)
  assert.ok((scene.distanceKm ?? 0) > 1)
  assert.ok((scene.distanceKm ?? 0) < 8)
})

test("projection keeps pins inside the padded viewport", () => {
  const stops = dayStops([lisbonStay, market, tiles], "2026-11-20")
  const scene = projectStops(stops, { width: 320, height: 128, padding: 18 })
  assert.ok(scene)
  for (const pin of scene.pins) {
    assert.ok(pin.x >= 8 && pin.x <= 312)
    assert.ok(pin.y >= 8 && pin.y <= 120)
  }
})

test("a single stop scene centers one pin and has no route", () => {
  const built = stopScene(lisbonStay)
  assert.ok(built)
  assert.equal(built.scene.pins.length, 1)
  assert.equal(built.scene.route, "")
  assert.equal(built.scene.distanceKm, null)
  assert.equal(built.stop.label, "Alfama, Lisbon")
})

test("haversine and maps links stay offline", () => {
  const km = haversineKm({ lat: 38.712, lng: -9.13 }, { lat: 38.706, lng: -9.145 })
  assert.ok(km > 1 && km < 3)
  assert.equal(formatDistanceKm(0.42), "420 m")
  assert.equal(formatDistanceKm(2.34), "2.3 km")
  assert.match(mapsHref({ lat: 38.712, lng: -9.13 }), /google\.com\/maps\/search/)
  assert.doesNotMatch(mapsHref({ lat: 38.712, lng: -9.13 }), /key=/)
})

test("a day with one located stop has no route card", () => {
  assert.equal(dayRouteScene([market], "2026-11-19"), null)
})

const dcFlight: MapItem = {
  id: "dc_flight",
  title: "MN to DC",
  location: "MSP",
  locationTo: "DC",
  startDate: "2027-06-11",
  endDate: "2027-06-11",
  planType: "flight",
}

const dcStay: MapItem = {
  id: "dc_stay",
  title: "Lisbon layover stay",
  location: "Washington DC",
  startDate: "2027-06-11",
  endDate: "2027-06-14",
  planType: "stay",
}

const dcLunch: MapItem = {
  id: "dc_lunch",
  title: "Lunch",
  location: "Washington DC",
  startDate: "2027-06-12",
  endDate: "2027-06-12",
  planType: "place",
}

const dcMuseum: MapItem = {
  id: "dc_museum",
  title: "Museum",
  location: "Washington DC",
  startDate: "2027-06-12",
  endDate: "2027-06-12",
  planType: "place",
}

test("same coordinates collapse to one stop and hide a one-place day route", () => {
  const arrival = dayStops([dcFlight, dcStay], "2027-06-11")
  assert.equal(arrival.length, 1)
  assert.equal(dayRouteScene([dcFlight, dcStay], "2027-06-11"), null)

  const sameCity = dayStops([dcStay, dcLunch, dcMuseum], "2027-06-12")
  assert.equal(sameCity.length, 1)
  assert.equal(sameCity[0]?.label, "Washington DC")
  assert.equal(dayRouteScene([dcStay, dcLunch, dcMuseum], "2027-06-12"), null)
})

test("near-identical coordinates under 50 meters collapse", () => {
  const stay: MapItem = {
    id: "near_stay",
    title: "Alfama apartment",
    location: "Alfama, Lisbon",
    startDate: "2026-11-23",
    endDate: "2026-11-23",
    planType: "stay",
    place: { name: "Alfama, Lisbon", lat: 38.712, lng: -9.13 },
  }
  const walk: MapItem = {
    id: "near_walk",
    title: "Alfama walk",
    location: "Alfama corner",
    startDate: "2026-11-23",
    endDate: "2026-11-23",
    planType: "place",
    place: { name: "Alfama corner", lat: 38.7122, lng: -9.1301 },
  }
  const meters = haversineKm(
    { lat: 38.712, lng: -9.13 },
    { lat: 38.7122, lng: -9.1301 },
  )
  assert.ok(meters < 0.05)
  const stops = dayStops([stay, walk], "2026-11-23")
  assert.equal(stops.length, 1)
  assert.equal(dayRouteScene([stay, walk], "2026-11-23"), null)
})

test("a collapsed day route never reports a 0 m or 1 m hop", () => {
  const scene = dayRouteScene([dcStay, dcLunch, dcMuseum], "2027-06-12")
  assert.equal(scene, null)
  assert.notEqual(formatDistanceKm(0), "0 m")
})
