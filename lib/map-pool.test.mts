import assert from "node:assert/strict"
import test from "node:test"

import { DESKTOP_MAP_CAP, PHONE_MAP_CAP, createMapPool, mapPoolCap } from "./map-pool.ts"

test("phone viewports keep three live maps and desktop keeps four", () => {
  assert.equal(mapPoolCap(390), PHONE_MAP_CAP)
  assert.equal(mapPoolCap(360), PHONE_MAP_CAP)
  assert.equal(mapPoolCap(767), PHONE_MAP_CAP)
  assert.equal(mapPoolCap(768), DESKTOP_MAP_CAP)
  assert.equal(mapPoolCap(1440), DESKTOP_MAP_CAP)
})

test("the pool evicts the oldest offscreen map when it hits the cap", () => {
  let clock = 1
  const evicted: string[] = []
  const pool = createMapPool({ cap: 2, now: () => clock })
  const evict = (id: string) => () => {
    evicted.push(id)
    return `snap-${id}`
  }
  assert.equal(pool.acquire("a", evict("a"), false), true)
  clock = 2
  assert.equal(pool.acquire("b", evict("b"), true), true)
  clock = 3
  assert.equal(pool.acquire("c", evict("c"), true), true)
  assert.deepEqual(evicted, ["a"])
  assert.equal(pool.size(), 2)
  assert.equal(pool.has("a"), false)
  assert.equal(pool.has("b"), true)
  assert.equal(pool.has("c"), true)
})

test("releasing a slot lets the next map mount", () => {
  const pool = createMapPool({ cap: 1 })
  assert.equal(pool.acquire("one", () => null, true), true)
  pool.release("one")
  assert.equal(pool.size(), 0)
  assert.equal(pool.acquire("two", () => null, true), true)
  assert.deepEqual(pool.ids(), ["two"])
})
