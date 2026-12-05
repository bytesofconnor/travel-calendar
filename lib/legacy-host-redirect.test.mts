import assert from "node:assert/strict"
import test from "node:test"

import { CANONICAL_ORIGIN, LEGACY_HOSTS, legacyHostRedirects } from "./legacy-host-redirect.mjs"

test("legacy hosts 308 to jauntcal.app and keep the path", () => {
  const redirects = legacyHostRedirects()
  assert.deepEqual(LEGACY_HOSTS, ["travelcalendar.space", "www.travelcalendar.space"])
  assert.equal(redirects.length, LEGACY_HOSTS.length * 2)

  for (const host of LEGACY_HOSTS) {
    const rules = redirects.filter((rule) => rule.has[0]?.value === host)
    assert.equal(rules.length, 2)
    assert.deepEqual(
      rules.map((rule) => rule.source),
      ["/", "/:path*"],
    )
    for (const rule of rules) {
      assert.equal(rule.permanent, true)
      assert.equal(rule.has.length, 1)
      assert.equal(rule.has[0]?.type, "host")
      assert.equal(rule.destination.startsWith(`${CANONICAL_ORIGIN}/`), true)
      assert.equal(rule.destination.includes("?"), false)
    }
    const root = rules.find((rule) => rule.source === "/")
    const nested = rules.find((rule) => rule.source === "/:path*")
    assert.equal(root?.destination, `${CANONICAL_ORIGIN}/`)
    assert.equal(nested?.destination, `${CANONICAL_ORIGIN}/:path*`)
  }
})

test("localhost and Vercel preview hosts are not redirect sources", () => {
  const hosts = legacyHostRedirects().flatMap((rule) => rule.has.map((item) => item.value))
  assert.deepEqual(hosts, [
    "travelcalendar.space",
    "travelcalendar.space",
    "www.travelcalendar.space",
    "www.travelcalendar.space",
  ])
  for (const host of hosts) {
    assert.equal(host.endsWith("vercel.app"), false)
    assert.equal(host.includes("localhost"), false)
    assert.equal(host.includes("127.0.0.1"), false)
  }
})
