import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"

import { BRAND_NAME, calendarUidHost, SITE_ORIGIN, siteHost } from "./brand.ts"

const CODE_EXT = new Set([".ts", ".tsx", ".mts", ".js", ".mjs", ".cjs"])
const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "coverage", ".git"])

function walk(dir: string, out: string[]) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const path = join(dir, entry)
    const stat = statSync(path)
    if (stat.isDirectory()) {
      walk(path, out)
      continue
    }
    const dot = path.lastIndexOf(".")
    if (dot === -1 || !CODE_EXT.has(path.slice(dot))) continue
    out.push(path)
  }
}

test("the brand name and origin are one constant", () => {
  assert.equal(BRAND_NAME, "Fioru")
  assert.equal(SITE_ORIGIN.startsWith("https://"), true)
  assert.equal(siteHost(), new URL(SITE_ORIGIN).host)
  assert.equal(calendarUidHost("https://www.example.com"), "example.com")
  assert.equal(calendarUidHost("https://example.com"), "example.com")
})

test("code does not hardcode the production hosts outside shared/brand.ts", () => {
  const hosts = [`${"travelcalendar"}.${"space"}`, `${"fioru"}.${"app"}`]
  const files: string[] = []
  walk(".", files)
  const hits: string[] = []
  for (const file of files) {
    if (file === join("shared", "brand.ts")) continue
    const text = readFileSync(file, "utf8")
    for (const host of hosts) {
      if (text.includes(host)) hits.push(`${file} contains ${host}`)
    }
  }
  assert.deepEqual(hits, [])
})
