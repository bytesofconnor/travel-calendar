import assert from "node:assert/strict"
import test from "node:test"

import {
  OFFLINE_TRIP_VERSION,
  buildOfflineTripSnapshot,
  clearTripSnapshots,
  createMemoryOfflineTripStore,
  parseOfflineTripSnapshot,
  readLastTripSnapshot,
  readTripSnapshot,
  saveTripSnapshot,
  snapshotContainsSecret,
  stripSecrets,
  type OfflineTripDraft,
} from "./offline-trip-cache.ts"

const draft: OfflineTripDraft = {
  tripId: "trip_lisbon",
  viewerId: "user_blake",
  trip: {
    id: "trip_lisbon",
    name: "Lisbon '26",
    inviteCode: "ab12cd34ef56",
    startDate: "2026-11-18",
    endDate: "2026-11-24",
    createdBy: "user_blake",
    createdAt: "2026-11-01T12:00:00.000Z",
    themePack: null,
  },
  trips: [
    {
      id: "trip_lisbon",
      name: "Lisbon '26",
      inviteCode: "ab12cd34ef56",
      startDate: "2026-11-18",
      endDate: "2026-11-24",
      createdBy: "user_blake",
      createdAt: "2026-11-01T12:00:00.000Z",
      themePack: null,
    },
  ],
  members: [
    {
      tripId: "trip_lisbon",
      userId: "user_blake",
      role: "owner",
      displayName: "Blake Noodleman",
      email: "blake@example.com",
      image: null,
    },
    {
      tripId: "trip_lisbon",
      userId: "user_marcus",
      role: "partner",
      displayName: "Marcus Pringle",
    },
  ],
  items: [
    {
      id: "plan_tap",
      tripId: "trip_lisbon",
      title: "TAP to Lisbon",
      startDate: "2026-11-18",
      endDate: "2026-11-18",
      location: "LIS",
      createdBy: "user_blake",
      createdAt: "2026-11-01T12:00:00.000Z",
      updatedAt: "2026-11-01T12:00:00.000Z",
      planType: "flight",
      link: { label: "tap.pt", url: "https://www.flytap.com" },
    },
  ],
  ideas: [],
  packingItems: [],
  gapClaims: [],
}

test("save and read keep the Lisbon plans and booking link", async () => {
  const store = createMemoryOfflineTripStore()
  const saved = await saveTripSnapshot({ ...draft, savedAt: 1_700_000_000_000 }, store)
  const read = await readTripSnapshot("trip_lisbon", store)
  assert.equal(saved.version, OFFLINE_TRIP_VERSION)
  assert.equal(read?.trip.name, "Lisbon '26")
  assert.equal(read?.items[0]?.title, "TAP to Lisbon")
  assert.equal(read?.items[0]?.link?.url, "https://www.flytap.com")
  assert.equal(read?.members[0]?.displayName, "Blake Noodleman")
  assert.equal(read?.members[1]?.displayName, "Marcus Pringle")
  assert.equal((await readLastTripSnapshot(store))?.tripId, "trip_lisbon")
})

test("a version mismatch is treated as a miss", async () => {
  const store = createMemoryOfflineTripStore()
  await saveTripSnapshot(draft, store)
  const raw = (await store.get("trip_lisbon")) as Record<string, unknown>
  await store.put("trip_lisbon", { ...raw, version: OFFLINE_TRIP_VERSION + 1 })
  assert.equal(await readTripSnapshot("trip_lisbon", store), null)
  assert.equal(parseOfflineTripSnapshot({ ...raw, version: 0 }), null)
})

test("sign-out clears every saved trip", async () => {
  const store = createMemoryOfflineTripStore()
  await saveTripSnapshot(draft, store)
  await clearTripSnapshots(store)
  assert.equal(await readTripSnapshot("trip_lisbon", store), null)
  assert.equal(await readLastTripSnapshot(store), null)
})

test("saved snapshots keep plan links and drop secrets", async () => {
  const store = createMemoryOfflineTripStore()
  const dirty = {
    ...buildOfflineTripSnapshot(draft),
    accessToken: "secret-token",
    members: draft.members.map((member) => ({ ...member, refreshToken: "nope" })),
  }
  assert.equal(snapshotContainsSecret(dirty), true)
  const cleaned = stripSecrets(dirty)
  assert.equal(snapshotContainsSecret(cleaned), false)
  await store.put("trip_lisbon", dirty)
  const parsed = parseOfflineTripSnapshot(await store.get("trip_lisbon"))
  assert.equal(parsed?.items[0]?.link?.url, "https://www.flytap.com")
  assert.equal(snapshotContainsSecret(parsed), false)
  const saved = await saveTripSnapshot(draft, store)
  assert.equal(snapshotContainsSecret(saved), false)
  assert.equal("email" in (saved.members[0] ?? {}), false)
  assert.equal(saved.members[0]?.displayName, "Blake Noodleman")
})
