import assert from "node:assert/strict"
import test from "node:test"

import {
  GEOCODE_HIT_TTL_MS,
  GEOCODE_MAX_CONCURRENT,
  GEOCODE_MISS_TTL_MS,
  geocodeActiveCount,
  geocodePlaceName,
  memoryGeocodeCache,
  parsePhotonGeocode,
} from "./photon-geocode.ts"

test("Photon GeoJSON becomes a lat lng point", () => {
  const point = parsePhotonGeocode({
    features: [{ geometry: { coordinates: [-9.1393, 38.7223] } }],
  })
  assert.deepEqual(point, { lat: 38.7223, lng: -9.1393 })
})

test("a Photon miss stays empty", () => {
  assert.equal(parsePhotonGeocode({ features: [] }), null)
  assert.equal(parsePhotonGeocode({}), null)
  assert.equal(parsePhotonGeocode(null), null)
})

test("geocoding caches the first Photon hit", async () => {
  const cache = memoryGeocodeCache()
  let calls = 0
  const fetchImpl: typeof fetch = async () => {
    calls += 1
    return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [-9.146, 38.707] } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  const first = await geocodePlaceName("Time Out Market", { fetchImpl, cache })
  const second = await geocodePlaceName("Time Out Market", { fetchImpl, cache })
  assert.deepEqual(first, { lat: 38.707, lng: -9.146 })
  assert.deepEqual(second, first)
  assert.equal(calls, 1)
})

test("a failed Photon response does not cache", async () => {
  const cache = memoryGeocodeCache()
  const fetchImpl: typeof fetch = async () => new Response("nope", { status: 503 })
  assert.equal(await geocodePlaceName("Baixa", { fetchImpl, cache }), null)
  assert.equal(cache.get("baixa"), null)
})

test("a Photon miss is negative-cached until the miss TTL expires", async () => {
  const cache = memoryGeocodeCache()
  let calls = 0
  let now = 1_000
  const fetchImpl: typeof fetch = async () => {
    calls += 1
    return new Response(JSON.stringify({ features: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  assert.equal(await geocodePlaceName("Unknown courtyard", { fetchImpl, cache, now: () => now }), null)
  assert.equal(await geocodePlaceName("Unknown courtyard", { fetchImpl, cache, now: () => now }), null)
  assert.equal(calls, 1)
  now += GEOCODE_MISS_TTL_MS + 1
  assert.equal(await geocodePlaceName("Unknown courtyard", { fetchImpl, cache, now: () => now }), null)
  assert.equal(calls, 2)
})

test("a cached hit expires after the hit TTL", async () => {
  const cache = memoryGeocodeCache()
  let calls = 0
  let now = 5_000
  const fetchImpl: typeof fetch = async () => {
    calls += 1
    return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [-9.13, 38.712] } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  await geocodePlaceName("Alfama cache", { fetchImpl, cache, now: () => now })
  now += GEOCODE_HIT_TTL_MS + 1
  await geocodePlaceName("Alfama cache", { fetchImpl, cache, now: () => now })
  assert.equal(calls, 2)
})

test("identical in-flight queries share one Photon request", async () => {
  const cache = memoryGeocodeCache()
  let calls = 0
  let release: (() => void) | undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const fetchImpl: typeof fetch = async () => {
    calls += 1
    await gate
    return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [-9.14, 38.71] } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  const first = geocodePlaceName("Chiado coalesce", { fetchImpl, cache })
  const second = geocodePlaceName("Chiado coalesce", { fetchImpl, cache })
  release?.()
  const [left, right] = await Promise.all([first, second])
  assert.deepEqual(left, { lat: 38.71, lng: -9.14 })
  assert.deepEqual(right, left)
  assert.equal(calls, 1)
})

test("Photon lookups stay under the concurrency cap", async () => {
  const cache = memoryGeocodeCache()
  let current = 0
  let peak = 0
  const fetchImpl: typeof fetch = async () => {
    current += 1
    peak = Math.max(peak, current)
    await new Promise((resolve) => setTimeout(resolve, 30))
    current -= 1
    return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [-9.1, 38.7] } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  await Promise.all(
    ["One place", "Two place", "Three place", "Four place", "Five place"].map((query) =>
      geocodePlaceName(query, { fetchImpl, cache }),
    ),
  )
  assert.ok(peak <= GEOCODE_MAX_CONCURRENT)
  assert.equal(geocodeActiveCount(), 0)
})

test("privacy-unsafe queries never hit Photon", async () => {
  const cache = memoryGeocodeCache()
  let calls = 0
  const fetchImpl: typeof fetch = async () => {
    calls += 1
    return new Response("{}", { status: 200 })
  }
  assert.equal(await geocodePlaceName("blake@example.com", { fetchImpl, cache }), null)
  assert.equal(await geocodePlaceName("XYZ", { fetchImpl, cache }), null)
  assert.equal(calls, 0)
})
