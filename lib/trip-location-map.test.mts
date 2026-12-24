import assert from "node:assert/strict"
import test from "node:test"

import {
  dayRoute,
  dayStops,
  distinctStops,
  formatDistanceKm,
  haversineKm,
  lookupGazetteer,
  appleMapsRouteHref,
  appleMapsStopHref,
  buildDayLeg,
  curvedLegPath,
  dayMapSubtitle,
  formatRouteCue,
  googleMapsRouteHref,
  googleMapsStopHref,
  mapsHref,
  privacySafeGeocodeQuery,
  resolveCoordinates,
  routeLegs,
  stopFromItem,
  stopMap,
  stopsFromItem,
  type DayStop,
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

function stop(partial: Partial<DayStop> & Pick<DayStop, "id" | "label" | "lat" | "lng">): DayStop {
  return {
    itemId: partial.id,
    n: 1,
    title: partial.label,
    source: "gazetteer",
    ...partial,
  }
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
  assert.equal(lookupGazetteer("HAN")?.label, "HAN")
  assert.equal(lookupGazetteer("Hanoi")?.label, "Hanoi")
  assert.equal(lookupGazetteer("Hội An")?.label, "Hội An")
  assert.equal(lookupGazetteer("SGN")?.label, "SGN")
  assert.equal(resolveCoordinates({ location: "Cais do Sodré" })?.source, "gazetteer")
  assert.equal(resolveCoordinates({ location: "The Ludlow" })?.source, "gazetteer")
})

test("an unknown name stays unresolved until geocoding", () => {
  assert.equal(resolveCoordinates({ location: "Lockbox courtyard" }), null)
  assert.equal(privacySafeGeocodeQuery("XYZ"), null)
  assert.equal(privacySafeGeocodeQuery("HAN"), "HAN")
})

test("empty location without coordinates stays unresolved", () => {
  assert.equal(resolveCoordinates({ location: "  " }), null)
  assert.equal(stopFromItem({ ...market, location: "", place: undefined }), null)
})

test("arrival day keeps the destination and drops a far origin", () => {
  const stops = dayStops([lisbonFlight, lisbonStay], "2026-11-18")
  assert.deepEqual(
    stops.map((entry) => entry.label),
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
  const route = dayRoute([lisbonStay, market, tiles, fado, pastel], "2026-11-19")
  assert.equal(route.kind, "route")
  if (route.kind !== "route") return
  assert.equal(route.stops.length, 2)
  assert.ok(route.distanceKm > 0.5 && route.distanceKm < 5)
  assert.ok(route.distanceLabel)
  assert.doesNotMatch(route.distanceLabel, /^(0|1) m$/)
})

test("New York seed names make a local day route", () => {
  const route = dayRoute([newYorkStay, grove], "2027-06-15")
  assert.equal(route.kind, "route")
  if (route.kind !== "route") return
  assert.equal(route.stops.length, 2)
  assert.ok(route.distanceKm > 1)
  assert.ok(route.distanceKm < 8)
})

test("stops closer than 50 m collapse to one pin", () => {
  const near = distinctStops([
    stop({ id: "a", label: "Alfama apartment", lat: 38.712, lng: -9.13 }),
    stop({ id: "b", label: "Alfama doorway", lat: 38.7121, lng: -9.1301 }),
  ])
  assert.equal(near.length, 1)
  assert.equal(near[0]?.n, 1)
  const named = distinctStops([
    stop({ id: "a", label: "Time Out Market", lat: 38.707, lng: -9.146 }),
    stop({ id: "b", label: "Time Out Market", lat: 38.72, lng: -9.16 }),
  ])
  assert.equal(named.length, 1)
})

test("distance never reports 0 m or 1 m", () => {
  assert.equal(formatDistanceKm(0), null)
  assert.equal(formatDistanceKm(0.001), null)
  assert.equal(formatDistanceKm(0.049), null)
  assert.equal(formatDistanceKm(0.05), "50 m")
  assert.equal(formatDistanceKm(0.42), "420 m")
  assert.equal(formatDistanceKm(2.34), "2.3 km")
  assert.equal(formatDistanceKm(1491.8), "1,492 km")
})

test("a single stop map has no route distance", () => {
  const built = stopMap(lisbonStay)
  assert.ok(built)
  assert.equal(built.stop.label, "Alfama, Lisbon")
  assert.equal(dayRoute([lisbonStay], "2026-11-23").kind, "hidden")
})

test("a flight item map keeps both airports when they resolve", () => {
  const stops = stopsFromItem(lisbonFlight)
  assert.deepEqual(
    stops.map((entry) => entry.label),
    ["SFO", "LIS"],
  )
  assert.equal(stops[0]?.n, 1)
  assert.equal(stops[1]?.n, 2)
  assert.equal(stopsFromItem(lisbonStay).length, 1)
  assert.equal(stopsFromItem(lisbonStay)[0]?.label, "Alfama, Lisbon")
})

test("haversine and maps links stay offline", () => {
  const km = haversineKm({ lat: 38.712, lng: -9.13 }, { lat: 38.706, lng: -9.145 })
  assert.ok(km > 1 && km < 3)
  assert.match(mapsHref({ lat: 38.712, lng: -9.13 }), /google\.com\/maps\/search/)
  assert.doesNotMatch(mapsHref({ lat: 38.712, lng: -9.13 }), /key=/)
})

test("leg cues stay honest and never print 1 m", () => {
  const from = stop({ id: "lis", label: "LIS", lat: 38.7742, lng: -9.1342 })
  const to = stop({ id: "alfama", label: "Alfama, Lisbon", lat: 38.712, lng: -9.13 })
  const hop = buildDayLeg(from, to)
  assert.ok(hop)
  assert.equal(hop?.mode, "hop")
  assert.match(hop?.cue ?? "", /^~.+ · ~.+ ride$/)
  assert.doesNotMatch(hop?.cue ?? "", /\b1 m\b/)
  const walk = buildDayLeg(
    stop({ id: "a", label: "Alfama", lat: 38.7129, lng: -9.13 }),
    stop({ id: "b", label: "Mouraria", lat: 38.716, lng: -9.135 }),
  )
  assert.equal(walk?.mode, "walk")
  assert.match(walk?.cue ?? "", /walk$/)
  const route = dayRoute([lisbonFlight, lisbonStay], "2026-11-18")
  assert.equal(route.kind, "route")
  if (route.kind !== "route") return
  assert.equal(route.legs.length, 1)
  assert.ok(formatRouteCue(route.legs, route.distanceKm))
  assert.equal(routeLegs(route.stops).length, 1)
  assert.equal(dayMapSubtitle(route.stops, route.legs), `2 stops · ${route.routeCue}`)
  assert.doesNotMatch(dayMapSubtitle(route.stops, route.legs), /Walk the route/)
  assert.doesNotMatch(dayMapSubtitle(route.stops, route.legs), /walk/)
})

test("Apple and Google Maps URLs cover a stop and a multi-stop route", () => {
  const stops = dayStops([lisbonFlight, lisbonStay], "2026-11-18")
  assert.match(googleMapsStopHref(stops[0]!), /google\.com\/maps\/search/)
  assert.match(appleMapsStopHref(stops[0]!), /maps\.apple\.com/)
  const google = googleMapsRouteHref(stops)
  const apple = appleMapsRouteHref(stops)
  assert.ok(google)
  assert.ok(apple)
  assert.match(google ?? "", /google\.com\/maps\/dir/)
  assert.match(google ?? "", /origin=/)
  assert.match(google ?? "", /destination=/)
  assert.match(google ?? "", /travelmode=driving/)
  assert.match(apple ?? "", /saddr=/)
  assert.match(apple ?? "", /daddr=/)
  assert.match(apple ?? "", /dirflg=d/)
  assert.doesNotMatch(google ?? "", /key=/)
  assert.doesNotMatch(google ?? "", /travelmode=walking/)
})

test("far legs omit duration and Maps links drop a forced travel mode", () => {
  const dc = stop({ id: "dc", label: "Washington DC", lat: 38.9072, lng: -77.0369 })
  const capitol = stop({ id: "capitol", label: "Capitol", lat: 38.8899, lng: -77.0091 })
  const msp = stop({ id: "msp", label: "MSP", lat: 44.8848, lng: -93.2223 })
  const walkFrom = stop({ id: "alfama", label: "Alfama", lat: 38.7129, lng: -9.13 })
  const walkTo = stop({ id: "mouraria", label: "Mouraria", lat: 38.716, lng: -9.135 })

  const far = buildDayLeg(dc, msp)
  assert.ok(far)
  assert.equal(far?.mode, "far")
  assert.equal(far?.durationMin, null)
  assert.equal(far?.durationLabel, null)
  assert.equal(far?.cue, "~1,492 km")
  assert.doesNotMatch(far?.cue ?? "", /hr|min|ride|walk/)
  assert.equal(formatRouteCue([far!], far!.distanceKm), "~1,492 km")

  const short = buildDayLeg(dc, capitol)
  assert.ok(short)
  assert.notEqual(short?.mode, "far")
  const mixedDistance = short!.distanceKm + far!.distanceKm
  const mixedCue = formatRouteCue([short!, far!], mixedDistance)
  assert.equal(mixedCue, `~${formatDistanceKm(mixedDistance)}`)
  assert.doesNotMatch(mixedCue ?? "", /hr|min/)
  assert.equal(dayMapSubtitle([dc, capitol, msp], [short!, far!]), `3 stops · ${mixedCue}`)

  const walkGoogle = googleMapsRouteHref([walkFrom, walkTo])
  const walkApple = appleMapsRouteHref([walkFrom, walkTo])
  assert.match(walkGoogle ?? "", /travelmode=walking/)
  assert.match(walkApple ?? "", /dirflg=w/)

  const hopGoogle = googleMapsRouteHref([dc, capitol])
  const hopApple = appleMapsRouteHref([dc, capitol])
  assert.match(hopGoogle ?? "", /travelmode=driving/)
  assert.match(hopApple ?? "", /dirflg=d/)
  assert.doesNotMatch(hopGoogle ?? "", /travelmode=walking/)

  const farGoogle = googleMapsRouteHref([dc, msp])
  const farApple = appleMapsRouteHref([dc, msp])
  assert.doesNotMatch(farGoogle ?? "", /travelmode=/)
  assert.doesNotMatch(farApple ?? "", /dirflg=/)
  assert.doesNotMatch(farGoogle ?? "", /key=/)

  const mixedGoogle = googleMapsRouteHref([dc, capitol, msp])
  const mixedApple = appleMapsRouteHref([dc, capitol, msp])
  assert.doesNotMatch(mixedGoogle ?? "", /travelmode=/)
  assert.doesNotMatch(mixedApple ?? "", /dirflg=/)
})

test("curved legs keep the endpoints and add in-between points", () => {
  const path = curvedLegPath({ lat: 38.7742, lng: -9.1342 }, { lat: 38.712, lng: -9.13 })
  assert.ok(path.length > 4)
  assert.deepEqual(path[0], [-9.1342, 38.7742])
  assert.deepEqual(path[path.length - 1], [-9.13, 38.712])
})

test("geocode queries drop emails and stay on place names", () => {
  assert.equal(privacySafeGeocodeQuery("Cais do Sodré"), "Cais do Sodré")
  assert.equal(privacySafeGeocodeQuery("blake@example.com"), null)
  assert.equal(privacySafeGeocodeQuery(" "), null)
})

test("a day with one located stop has no route card", () => {
  assert.equal(dayRoute([market], "2026-11-19").kind, "hidden")
})

test("a day with no geocoded stops hides the card", () => {
  const unknown: MapItem = {
    id: "mystery",
    title: "Lockbox courtyard",
    location: "Lockbox courtyard",
    startDate: "2026-11-19",
    endDate: "2026-11-19",
  }
  assert.equal(dayStops([unknown], "2026-11-19").length, 0)
  assert.equal(dayRoute([unknown], "2026-11-19").kind, "hidden")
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

const dcReturn: MapItem = {
  id: "dc_return",
  title: "DC to MN",
  location: "DC",
  locationTo: "MSP",
  startDate: "2027-06-14",
  endDate: "2027-06-14",
  planType: "flight",
}

test("same coordinates collapse to one stop and hide a one-place day route", () => {
  const arrival = dayStops([dcFlight, dcStay], "2027-06-11")
  assert.equal(arrival.length, 1)
  assert.equal(dayRoute([dcFlight, dcStay], "2027-06-11").kind, "hidden")

  const sameCity = dayStops([dcStay, dcLunch, dcMuseum], "2027-06-12")
  assert.equal(sameCity.length, 1)
  assert.equal(sameCity[0]?.label, "Washington DC")
  assert.equal(dayRoute([dcStay, dcLunch, dcMuseum], "2027-06-12").kind, "hidden")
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
  assert.equal(dayRoute([stay, walk], "2026-11-23").kind, "hidden")
})

test("a collapsed day route never reports a 0 m or 1 m hop", () => {
  assert.equal(dayRoute([dcStay, dcLunch, dcMuseum], "2027-06-12").kind, "hidden")
  assert.equal(formatDistanceKm(0), null)
  assert.notEqual(formatDistanceKm(0), "0 m")
  assert.notEqual(formatDistanceKm(0.001), "1 m")
})

test("a DC departure hop keeps distance and drops the ground-speed duration", () => {
  const route = dayRoute([dcStay, dcReturn], "2027-06-14")
  assert.equal(route.kind, "route")
  if (route.kind !== "route") return
  assert.deepEqual(
    route.stops.map((entry) => entry.label),
    ["Washington DC", "MSP"],
  )
  assert.equal(route.legs[0]?.mode, "far")
  assert.equal(route.routeCue, "~1,492 km")
  assert.doesNotMatch(route.routeCue, /hr|min/)
  assert.equal(dayMapSubtitle(route.stops, route.legs), "2 stops · ~1,492 km")
})
