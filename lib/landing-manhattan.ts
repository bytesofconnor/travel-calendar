import {
  BROOKLYN_SHORE,
  GOVERNORS_ISLAND,
  HOBOKEN_SHORE,
  JERSEY_CITY_SHORE,
  MANHATTAN_BOUNDS,
  MANHATTAN_ISLAND,
  type ShorePoint,
} from "./landing-manhattan-shore.ts"

export type MapPoint = { x: number; y: number }

const { west: WEST, east: EAST, south: SOUTH, north: NORTH } = MANHATTAN_BOUNDS
const LAT0 = (SOUTH + NORTH) / 2
const METERS_PER_DEG_LAT = 110_540
const METERS_PER_DEG_LNG = 111_320 * Math.cos((LAT0 * Math.PI) / 180)
const WIDTH_M = (EAST - WEST) * METERS_PER_DEG_LNG
const HEIGHT_M = (NORTH - SOUTH) * METERS_PER_DEG_LAT

export const MANHATTAN_VIEW = {
  width: 360,
  height: Math.round((360 * HEIGHT_M) / WIDTH_M),
  west: WEST,
  east: EAST,
  south: SOUTH,
  north: NORTH,
} as const

const GRID_DEG = (29 * Math.PI) / 180
const STREET_M = 80.47
const AVENUE_M = 243.84
const ORIGIN = { lat: 40.753182, lng: -73.982253 }
const HOUSTON_LAT = 40.7256

export function projectManhattan(lat: number, lng: number): MapPoint {
  const { width, height } = MANHATTAN_VIEW
  return {
    x: ((lng - WEST) / (EAST - WEST)) * width,
    y: ((NORTH - lat) / (NORTH - SOUTH)) * height,
  }
}

function pathFrom(points: ReadonlyArray<ShorePoint>, close = false) {
  if (points.length === 0) return ""
  const projected = points.map(([lat, lng]) => projectManhattan(lat, lng))
  const d = projected
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ")
  return close ? `${d} Z` : d
}

function metersFromOrigin(lat: number, lng: number) {
  return {
    east: (lng - ORIGIN.lng) * METERS_PER_DEG_LNG,
    north: (lat - ORIGIN.lat) * METERS_PER_DEG_LAT,
  }
}

function latLngFromMeters(east: number, north: number) {
  return {
    lat: ORIGIN.lat + north / METERS_PER_DEG_LAT,
    lng: ORIGIN.lng + east / METERS_PER_DEG_LNG,
  }
}

function rotateGrid(east: number, north: number) {
  const cos = Math.cos(GRID_DEG)
  const sin = Math.sin(GRID_DEG)
  return {
    avenue: east * cos - north * sin,
    street: east * sin + north * cos,
  }
}

function unrotateGrid(avenue: number, street: number) {
  const cos = Math.cos(GRID_DEG)
  const sin = Math.sin(GRID_DEG)
  return {
    east: avenue * cos + street * sin,
    north: -avenue * sin + street * cos,
  }
}

function gridLine(avenue: number | null, street: number | null, span: number) {
  const ends =
    avenue === null
      ? [unrotateGrid(-span, street ?? 0), unrotateGrid(span, street ?? 0)]
      : [unrotateGrid(avenue, -span), unrotateGrid(avenue, span)]
  return pathFrom(
    ends.map((point) => {
      const geo = latLngFromMeters(point.east, point.north)
      return [geo.lat, geo.lng] as const
    }),
  )
}

function houstonNorthMeters() {
  const mid = metersFromOrigin(HOUSTON_LAT, ORIGIN.lng)
  return rotateGrid(mid.east, mid.north).street
}

const GRID_SPAN = 4200
const houstonStreet = houstonNorthMeters()

export const manhattanLandPath = pathFrom(MANHATTAN_ISLAND, true)
export const governorsLandPath = pathFrom(GOVERNORS_ISLAND, true)
export const brooklynLandPath = pathFrom(BROOKLYN_SHORE, true)
export const jerseyLandPath = pathFrom(JERSEY_CITY_SHORE, true)
export const hobokenLandPath = pathFrom(HOBOKEN_SHORE, true)

export const manhattanStreets = Array.from({ length: 48 }, (_, index) => {
  const street = houstonStreet + (index + 1) * STREET_M
  return gridLine(null, street, GRID_SPAN)
})

export const manhattanAvenues = Array.from({ length: 16 }, (_, index) => {
  const avenue = (index - 8) * AVENUE_M
  return gridLine(avenue, null, GRID_SPAN)
})

export const manhattanMajorStreets = [14, 23, 34, 42].map((number) => {
  const street = houstonStreet + number * STREET_M
  return { number, d: gridLine(null, street, GRID_SPAN) }
})

export const broadwayPath = pathFrom([
  [40.7044, -74.0139],
  [40.7082, -74.0118],
  [40.7126, -74.0086],
  [40.7174, -74.0042],
  [40.7216, -73.9994],
  [40.7258, -73.9966],
  [40.7306, -73.9934],
  [40.7358, -73.9906],
  [40.7412, -73.9892],
  [40.7464, -73.9884],
  [40.7508, -73.9876],
  [40.7562, -73.9862],
  [40.7614, -73.9846],
])

export const canalPath = pathFrom([
  [40.7204, -74.0088],
  [40.7188, -74.0036],
  [40.7172, -73.9978],
  [40.7162, -73.9924],
])

export const houstonPath = pathFrom([
  [40.7286, -74.0104],
  [40.7272, -74.0052],
  [40.7258, -73.9994],
  [40.7246, -73.9936],
  [40.7234, -73.9878],
  [40.7224, -73.9822],
])

function parkRect(south: number, west: number, north: number, east: number) {
  const nw = projectManhattan(north, west)
  const se = projectManhattan(south, east)
  return {
    x: nw.x,
    y: nw.y,
    width: se.x - nw.x,
    height: se.y - nw.y,
  }
}

export const washingtonSquare = parkRect(40.7296, -74.0004, 40.7322, -73.9966)
export const unionSquare = parkRect(40.7344, -73.9924, 40.7372, -73.9894)
export const batteryPark = parkRect(40.7004, -74.0186, 40.7048, -74.0142)

export const hudsonLabel = projectManhattan(40.736, -74.0248)
export const eastRiverLabel = projectManhattan(40.730, -73.9672)
export const batteryLabel = projectManhattan(40.7024, -74.0162)
export const streetLabels = [
  { text: "14th", ...projectManhattan(40.7376, -74.0082) },
  { text: "23rd", ...projectManhattan(40.7444, -74.0066) },
  { text: "34th", ...projectManhattan(40.7514, -74.0052) },
]

export function manhattanRoute(stops: ReadonlyArray<{ lat: number; lng: number }>) {
  return stops
    .map((stop, index) => {
      const point = projectManhattan(stop.lat, stop.lng)
      return `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`
    })
    .join(" ")
}
