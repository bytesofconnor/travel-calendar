import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { hueFor, hueIndex } from "./person-hue.ts"

test("hue follows join order, not the order on screen", () => {
  const joined = [
    { userId: "later", joinedAt: 20 },
    { userId: "first", joinedAt: 10 },
    { userId: "tie-b", joinedAt: 30 },
    { userId: "tie-a", joinedAt: 30 },
  ]
  assert.equal(hueFor("first", joined), 0)
  assert.equal(hueFor("later", joined), 1)
  assert.equal(hueFor("tie-a", joined), 2)
  assert.equal(hueFor("tie-b", joined), 3)
  const viewerFirst = [joined[1], joined[0], joined[3], joined[2]]
  assert.equal(hueFor("first", viewerFirst), hueFor("first", joined))
  assert.equal(hueFor("later", viewerFirst), 1)
  assert.equal(hueFor("first", [{ userId: "first" }, { userId: "later" }]), 0)
  assert.equal(hueFor("later", [{ userId: "first" }, { userId: "later" }]), 1)
  assert.equal(hueFor("missing", joined), 0)
})

test("hue index wraps after eight people", () => {
  assert.equal(hueIndex(0), 0)
  assert.equal(hueIndex(7), 7)
  assert.equal(hueIndex(8), 0)
  assert.equal(hueIndex(9), 1)
  const members = Array.from({ length: 9 }, (_, index) => ({ userId: `u${index}`, joinedAt: index + 1 }))
  assert.equal(hueFor("u0", members), 0)
  assert.equal(hueFor("u7", members), 7)
  assert.equal(hueFor("u8", members), 0)
})

type Oklch = { l: number; c: number; h: number }

function parseOklch(value: string): Oklch {
  const match = value.trim().match(/^oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*\)$/)
  assert.ok(match, value)
  return { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) }
}

function declaration(css: string, name: string): string {
  const match = css.match(new RegExp(`(?:^|\\n)\\s*${name}:\\s*(oklch\\()`))
  assert.ok(match && match.index !== undefined, name)
  const from = match.index + match[0].length - "oklch(".length
  let depth = 0
  for (let index = from; index < css.length; index += 1) {
    if (css[index] === "(") depth += 1
    else if (css[index] === ")") {
      depth -= 1
      if (depth === 0) return css.slice(from, index + 1)
    }
  }
  throw new Error(name)
}

function inGamut(color: Oklch): boolean {
  const hue = (color.h * Math.PI) / 180
  const a = color.c * Math.cos(hue)
  const b = color.c * Math.sin(hue)
  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3
  const m = m_ ** 3
  const s = s_ ** 3
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return channels.every((channel) => channel >= -0.001 && channel <= 1.001)
}

function luminance(color: Oklch): number {
  const h = (color.h * Math.PI) / 180
  const a = color.c * Math.cos(h)
  const b = color.c * Math.sin(h)
  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3
  const m = m_ ** 3
  const s = s_ ** 3
  const red = Math.min(1, Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s))
  const green = Math.min(1, Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s))
  const blue = Math.min(1, Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(left: Oklch, right: Oklch): number {
  const a = luminance(left)
  const b = luminance(right)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

function varsIn(block: string): Map<string, string> {
  const vars = new Map<string, string>()
  for (const match of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars.set(match[1], match[2].trim())
  return vars
}

function resolveColor(raw: string, vars: Map<string, string>): Oklch {
  const inner = raw.slice("oklch(".length, -1).trim()
  const parts: string[] = []
  let current = ""
  let depth = 0
  for (const character of inner) {
    if (character === "(") depth += 1
    if (character === ")") depth -= 1
    if (/\s/.test(character) && depth === 0) {
      if (current) parts.push(current)
      current = ""
    } else current += character
  }
  if (current) parts.push(current)
  const numbers = parts.map((part) => {
    const ref = part.match(/^var\((--[\w-]+)(?:,\s*([0-9.]+))?\)$/)
    if (!ref) return Number(part)
    const value = vars.get(ref[1]) ?? ref[2]
    assert.ok(value, part)
    return Number(value)
  })
  return { l: numbers[0], c: numbers[1], h: numbers[2] }
}

test("each person hue clears 3:1 on paper, card, and ink in every theme", () => {
  const packs = readFileSync(new URL("../app/theme-packs.css", import.meta.url), "utf8")
  const globals = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8")
  const themeRoot = packs.slice(0, packs.indexOf("\n.dark {"))
  const hues = [...varsIn(globals.slice(0, globals.indexOf("\n}"))).entries()]
    .filter(([name]) => /^--person-\d$/.test(name))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, value]) => parseOklch(value))
  assert.equal(hues.length, 8)

  const themeDark = packs.slice(packs.indexOf("\n.dark {"), packs.indexOf("\nhtml[data-theme"))
  const lightFormula = {
    paper: declaration(themeRoot, "--background"),
    card: declaration(themeRoot, "--card"),
    ink: declaration(themeRoot, "--foreground"),
  }
  const darkFormula = {
    paper: declaration(themeDark, "--background"),
    card: declaration(themeDark, "--card"),
    ink: declaration(themeDark, "--foreground"),
  }
  assert.ok(lightFormula.paper && lightFormula.card && lightFormula.ink)
  assert.ok(darkFormula.paper && darkFormula.card && darkFormula.ink)

  const themes: Array<{ name: string; vars: Map<string, string> }> = [{ name: "paper", vars: new Map() }]
  for (const match of packs.matchAll(/html\[data-theme="([^"]+)"\]\s*\{([^}]+)\}/g)) {
    themes.push({ name: match[1], vars: varsIn(match[2]) })
  }
  assert.equal(themes.length, 5)

  let minimum = Number.POSITIVE_INFINITY
  let where = ""
  for (const theme of themes) {
    const modes = [
      { name: "light", formula: lightFormula },
      { name: "dark", formula: darkFormula },
    ]
    for (const mode of modes) {
      const surfaces = {
        paper: resolveColor(mode.formula.paper, theme.vars),
        card: resolveColor(mode.formula.card, theme.vars),
        ink: resolveColor(mode.formula.ink, theme.vars),
      }
      hues.forEach((hue, index) => {
        assert.ok(inGamut(hue), `${JSON.stringify(hue)} stays in gamut`)
        for (const [surface, color] of Object.entries(surfaces)) {
          const ratio = contrast(hue, color)
          if (ratio < minimum) {
            minimum = ratio
            where = `--person-${index} on ${surface} in ${theme.name} ${mode.name}`
          }
          assert.ok(ratio >= 3, `--person-${index} on ${surface} in ${theme.name} ${mode.name} is ${ratio.toFixed(2)}`)
        }
      })
    }
  }
  console.log(`person hue contrast minimum ${minimum.toFixed(3)} (${where})`)
})
