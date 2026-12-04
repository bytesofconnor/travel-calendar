import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { brand } from "./brand.ts"
import { contrastHex, contrastOklchOnHex } from "./contrast.ts"
import { renderDesignTokensCss } from "./design-tokens-css.ts"
import {
  colors,
  gridColumns,
  landingTileSizes,
  tileInnerRadiusPx,
  tileRadiusPx,
  tileSpans,
} from "./design-tokens.ts"

const css = renderDesignTokensCss()
const darkCard = { l: 0.19, c: 0.012, h: 255 }

test("the product name is Jaunt", () => {
  assert.equal(brand.name, "Jaunt")
  assert.equal(brand.shortName, "Jaunt")
  assert.equal(brand.fullName, "Jaunt Calendar")
})

test("the inner radius is the outer radius minus the padding", () => {
  assert.equal(tileRadiusPx.outer, 20)
  assert.equal(tileRadiusPx.pad, 12)
  assert.equal(tileInnerRadiusPx, 8)
  assert.match(css, /--radius-inner:\s*calc\(var\(--radius-tile\) - var\(--tile-pad\)\);/)
})

test("landing tiles are 2x1, 2x2, and 4x1 on a 12-column grid", () => {
  assert.deepEqual(landingTileSizes, ["2x1", "2x2", "4x1"])
  assert.equal(gridColumns, 12)
  assert.equal(tileSpans["2x1"].columns, 6)
  assert.equal(tileSpans["2x2"].columns, 6)
  assert.equal(tileSpans["2x2"].rows, 2)
  assert.equal(tileSpans["4x1"].columns, 12)
  assert.equal(tileSpans["1x1"].columns * 4, gridColumns)
})

test("together ink on the orange button clears AA, and the orange does not", () => {
  const button = contrastHex(colors.togetherInk, colors.togetherSolid)
  const whiteOnOrange = contrastHex("#FFFFFF", colors.togetherSolid)
  const orangeOnBoard = contrastHex(colors.togetherSolid, colors.boardPaper)
  assert.ok(Math.abs(button - 6.41) < 0.02, String(button))
  assert.ok(button >= 4.5)
  assert.ok(Math.abs(whiteOnOrange - 3.04) < 0.02, String(whiteOnOrange))
  assert.ok(whiteOnOrange < 4.5)
  assert.ok(orangeOnBoard < 4.5, String(orangeOnBoard))
})

test("flight and stay rails clear 3:1 on white and need a lighter pair on the dark card", () => {
  assert.ok(contrastHex(colors.railFlight, "#FFFFFF") >= 3)
  assert.ok(contrastHex(colors.railStay, "#FFFFFF") >= 3)
  const flightOnDark = contrastOklchOnHex(darkCard, colors.railFlight)
  const stayOnDark = contrastOklchOnHex(darkCard, colors.railStay)
  assert.ok(flightOnDark < 3, String(flightOnDark))
  assert.ok(stayOnDark < 3, String(stayOnDark))
  assert.ok(contrastOklchOnHex(darkCard, colors.railFlightDark) >= 3)
  assert.ok(contrastOklchOnHex(darkCard, colors.railStayDark) >= 3)

  const packs = readFileSync(new URL("../app/theme-packs.css", import.meta.url), "utf8")
  assert.match(packs, /--card:\s*oklch\(0\.19 0\.012 var\(--h-paper, 255\)\)/)
})

test("the token file does not retarget the live theme ladder", () => {
  for (const name of ["--background", "--foreground", "--primary", "--accent", "--together", "--kind-flight", "--kind-stay", "--radius", "--font-display"]) {
    assert.doesNotMatch(css, new RegExp(`(?:^|\\n)\\s*${name}\\s*:`), name)
  }
  assert.match(css, /--together-solid:\s*#DF7752;/)
  assert.match(css, /--rail-flight:\s*#79C0F1;/)
  assert.match(css, /--motion-dock:\s*0ms;/)
})

test("app/design-tokens.css matches the generator", () => {
  const file = readFileSync(new URL("../app/design-tokens.css", import.meta.url), "utf8")
  assert.equal(file, css)
})
