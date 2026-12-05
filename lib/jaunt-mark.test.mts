import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { jauntMarkPath } from "./jaunt-mark.ts"

const files = [
  "app/icon.svg",
  "public/icon.svg",
  "public/favicon.svg",
  "public/icon-512.svg",
  "public/icon-maskable.svg",
  "public/safari-pinned-tab.svg",
]

const pin = "M16 6.5c3.4 0 6.2 2.8 6.2 6.2"

for (const file of files) {
  test(`${file} uses the J path`, () => {
    const svg = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
    assert.equal(svg.includes(jauntMarkPath), true)
    assert.equal(svg.includes(pin), false)
    assert.equal(svg.includes("#DF7752"), false)
    if (file.endsWith("safari-pinned-tab.svg")) return
    assert.match(svg, /fill="#0E0F12"/)
    assert.match(svg, /fill="#F7F5EF"/)
  })
}

test("the pinned tab color is ink", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")
  assert.equal(layout.includes('color="#0E0F12"') || layout.includes("color: '#0E0F12'"), true)
  assert.equal(layout.includes("#DF7752"), false)
})

test("the J path is the one Connor drew", () => {
  assert.equal(
    jauntMarkPath,
    "M124 57h103l-23 98c-11 47-35 72-83 72-31 0-55-14-68-36l34-23c8 15 20 22 35 22 23 0 33-13 39-37l14-55h-75l24-41Z",
  )
})
