import { mkdirSync } from "node:fs"

import { expect, test, type Locator, type Page } from "@playwright/test"

const shots = "/opt/cursor/artifacts/app-polish"
const markPath =
  "M124 57h103l-23 98c-11 47-35 72-83 72-31 0-55-14-68-36l34-23c8 15 20 22 35 22 23 0 33-13 39-37l14-55h-75l24-41Z"
const themes = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

mkdirSync(shots, { recursive: true })

type Paint = {
  background: string
  color: string
  shadow: string
  transform: string
  width: number
  height: number
}

async function ready(page: Page) {
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
  await expect(page.getByText("Vietnam '27")).toHaveCount(0)
}

async function scheme(page: Page, value: "light" | "dark") {
  await page.emulateMedia({ colorScheme: value })
  if (value === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
  else await expect(page.locator("html")).not.toHaveClass(/dark/)
}

async function paint(locator: Locator): Promise<Paint> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      background: style.backgroundColor,
      color: style.color,
      shadow: style.boxShadow,
      transform: style.transform,
      width: box.width,
      height: box.height,
    }
  })
}

function ink(value: string) {
  const match = value.match(/rgba?\(([^)]+)\)/)
  if (!match) return value
  const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number)
  const alpha = parts.length > 3 ? parts[3] : 1
  return `${parts[0]},${parts[1]},${parts[2]},${alpha}`
}

function flat(sample: Paint) {
  expect(sample.shadow === "none" || sample.shadow.includes("0px 0px 0px 0px")).toBe(true)
  expect(sample.transform === "none" || sample.transform === "matrix(1, 0, 0, 1, 0, 0)").toBe(true)
  expect(sample.width).toBeGreaterThanOrEqual(44)
  expect(sample.height).toBeGreaterThanOrEqual(44)
}

function swapped(next: Paint, rest: Paint) {
  expect(ink(next.background)).toBe(ink(rest.color))
  expect(ink(next.color)).toBe(ink(rest.background))
}

async function hover(locator: Locator) {
  await locator.hover()
  await locator.page().waitForTimeout(220)
}

async function down(page: Page, locator: Locator) {
  const box = await locator.boundingBox()
  expect(box).toBeTruthy()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(220)
}

async function up(page: Page) {
  await page.mouse.move(2, 2)
  await page.mouse.up()
}

test("the header keeps the J beside the trip title", async ({ page }, testInfo) => {
  test.skip(!["chromium", "firefox", "webkit"].includes(testInfo.project.name), "desktop browser projects only")
  test.setTimeout(90_000)
  const project = testInfo.project.name

  for (const width of [360, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 844 })
    await ready(page)
    await scheme(page, "light")
    const row = await page.evaluate((path) => {
      const mark = document.querySelector<SVGSVGElement>(".jaunt-home__mark")
      const home = document.querySelector<HTMLElement>(".jaunt-home")
      const title = document.querySelector<HTMLElement>(".trip-cover__title")
      if (!mark || !home || !title) return null
      const markBox = home.getBoundingClientRect()
      const titleBox = title.getBoundingClientRect()
      const overlap = Math.min(markBox.bottom, titleBox.bottom) - Math.max(markBox.top, titleBox.top)
      return {
        path: mark.getAttribute("viewBox") === "51 55 178 174" && mark.querySelector("path")?.getAttribute("d") === path,
        wordmark: (home.textContent ?? "").trim(),
        overlap,
        markFirst: markBox.left < titleBox.left,
        color: getComputedStyle(mark).color,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    }, markPath)
    expect(row).not.toBeNull()
    expect(row?.path).toBe(true)
    expect(row?.wordmark).toBe("")
    expect(row?.overlap ?? 0).toBeGreaterThan(16)
    expect(row?.markFirst).toBe(true)
    expect(ink(row?.color ?? "")).toBe("14,15,18,1")
    expect(row?.overflow ?? 99).toBeLessThanOrEqual(1)
    const home = await page.locator(".jaunt-home").boundingBox()
    expect(Math.round(home?.width ?? 0)).toBeGreaterThanOrEqual(44)
    expect(Math.round(home?.height ?? 0)).toBeGreaterThanOrEqual(44)
    if (width === 390) {
      const header = await page.evaluate(() => {
        const cover = document.querySelector(".trip-cover")?.getBoundingClientRect().height ?? 0
        const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect().height ?? 0
        return { cover: Math.round(cover), toolbar: Math.round(toolbar) }
      })
      expect(header.cover).toBeGreaterThan(72)
      expect(header.cover + header.toolbar).toBeLessThan(252)
      await page.screenshot({ path: `${shots}/${project}-390-header-light.png`, clip: { x: 0, y: 0, width: 390, height: 280 } })
    }
    if (width === 1280) {
      await page.screenshot({ path: `${shots}/${project}-1280-header-light.png`, clip: { x: 0, y: 0, width: 1280, height: 240 } })
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await scheme(page, "dark")
  const dark = await page.locator(".jaunt-home__mark").evaluate((element) => getComputedStyle(element).color)
  expect(ink(dark)).toBe("247,245,239,1")
  await page.screenshot({ path: `${shots}/${project}-390-header-dark.png`, clip: { x: 0, y: 0, width: 390, height: 280 } })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.screenshot({ path: `${shots}/${project}-1280-header-dark.png`, clip: { x: 0, y: 0, width: 1280, height: 240 } })
})

test("named controls invert on hover and return on press", async ({ page }, testInfo) => {
  test.skip(!["chromium", "firefox", "webkit"].includes(testInfo.project.name), "desktop browser projects only")
  test.setTimeout(120_000)
  const project = testInfo.project.name

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 844 })
    await ready(page)
    await scheme(page, "light")

    const invite = page.getByRole("button", { name: "Invite" })
    const add = page.getByRole("button", { name: "Add to the trip" })
    const mine = page.getByRole("button", { name: "Mine", exact: true })
    const everyone = page.getByRole("button", { name: "Everyone", exact: true })
    const ideas = page.getByRole("button", { name: /Ideas,/ })
    const must = page.getByRole("button", { name: /Must-haves,/ })
    const menu = page.locator(".story-chrome__hit")
    const pulse = page.getByRole("button", { name: /^Next: / })
    if (await pulse.isVisible() && (await pulse.getAttribute("aria-expanded")) !== "true") await pulse.click()
    const card = page.locator(".trip-home button.tile").first()

    const inviteRest = await paint(invite)
    const addRest = await paint(add)
    const mineRest = await paint(mine)
    const everyoneRest = await paint(everyone)
    const ideasRest = await paint(ideas)
    const mustRest = await paint(must)
    const menuRest = await paint(menu)
    for (const sample of [inviteRest, addRest, mineRest, everyoneRest, ideasRest, mustRest, menuRest]) flat(sample)

    await hover(invite)
    const inviteHover = await paint(invite)
    flat(inviteHover)
    swapped(inviteHover, inviteRest)
    await invite.screenshot({ path: `${shots}/${project}-${width}-invite-hover.png` })
    await down(page, invite)
    const inviteDown = await paint(invite)
    flat(inviteDown)
    expect(ink(inviteDown.background)).toBe(ink(inviteRest.background))
    expect(ink(inviteDown.color)).toBe(ink(inviteRest.color))
    await invite.screenshot({ path: `${shots}/${project}-${width}-invite-pressed.png` })
    await up(page)

    await hover(add)
    const addHover = await paint(add)
    flat(addHover)
    swapped(addHover, addRest)
    await add.screenshot({ path: `${shots}/${project}-${width}-add-hover.png` })
    await down(page, add)
    const addDown = await paint(add)
    flat(addDown)
    expect(ink(addDown.background)).toBe(ink(addRest.background))
    expect(ink(addDown.color)).toBe(ink(addRest.color))
    await add.screenshot({ path: `${shots}/${project}-${width}-add-pressed.png` })
    await up(page)

    await hover(everyone)
    const everyoneHover = await paint(everyone)
    flat(everyoneHover)
    expect(ink(everyoneHover.background)).toBe(ink(mineRest.background))
    expect(ink(everyoneHover.color)).toBe(ink(mineRest.color))
    await everyone.screenshot({ path: `${shots}/${project}-${width}-segment-hover.png` })
    await down(page, everyone)
    const everyoneDown = await paint(everyone)
    flat(everyoneDown)
    expect(everyoneDown.background).toBe(everyoneRest.background)
    expect(everyoneDown.color).toBe(everyoneRest.color)
    await everyone.screenshot({ path: `${shots}/${project}-${width}-segment-pressed.png` })
    await up(page)

    await hover(mine)
    const mineHover = await paint(mine)
    flat(mineHover)
    swapped(mineHover, mineRest)

    await hover(ideas)
    const ideasHover = await paint(ideas)
    flat(ideasHover)
    expect(ideasHover.background).not.toBe(ideasRest.background)
    expect(ideasHover.color).not.toBe(ideasRest.color)
    await ideas.screenshot({ path: `${shots}/${project}-${width}-ideas-hover.png` })
    await down(page, ideas)
    const ideasDown = await paint(ideas)
    flat(ideasDown)
    expect(ideasDown.background).toBe(ideasRest.background)
    expect(ideasDown.color).toBe(ideasRest.color)
    await ideas.screenshot({ path: `${shots}/${project}-${width}-ideas-pressed.png` })
    await up(page)

    await hover(must)
    const mustHover = await paint(must)
    flat(mustHover)
    expect(mustHover.background).toBe(ideasHover.background)
    expect(mustHover.color).toBe(ideasHover.color)
    await up(page)

    await hover(menu)
    const menuHover = await paint(menu)
    flat(menuHover)
    expect(menuHover.background).not.toBe(menuRest.background)
    expect(menuHover.color).not.toBe(menuRest.color)
    await menu.screenshot({ path: `${shots}/${project}-${width}-menu-hover.png` })
    await down(page, menu)
    const menuDown = await paint(menu)
    flat(menuDown)
    expect(menuDown.background).toBe(menuRest.background)
    expect(menuDown.color).toBe(menuRest.color)
    await menu.screenshot({ path: `${shots}/${project}-${width}-menu-pressed.png` })
    await up(page)
    await page.keyboard.press("Escape")

    await invite.evaluate((element) => {
      if (element instanceof HTMLElement) element.focus({ focusVisible: true })
    })
    const ring = await invite.evaluate((element) => {
      const style = getComputedStyle(element)
      return { outline: style.outlineStyle, shadow: style.boxShadow }
    })
    expect(ring.outline !== "none" || ring.shadow !== "none").toBe(true)

    const cardRest = await paint(card)
    expect(cardRest.transform === "none" || cardRest.transform === "matrix(1, 0, 0, 1, 0, 0)").toBe(true)
    expect(cardRest.shadow === "none" || cardRest.shadow.includes("0px 0px 0px 0px")).toBe(true)
    await hover(card)
    const cardHover = await paint(card)
    expect(cardHover.background).not.toBe(cardRest.background)
    expect(cardHover.transform).toBe(cardRest.transform)
    expect(cardHover.shadow === "none" || cardHover.shadow.includes("0px 0px 0px 0px")).toBe(true)
    await card.screenshot({ path: `${shots}/${project}-${width}-next-hover.png` })
    await down(page, card)
    const cardDown = await paint(card)
    expect(cardDown.transform).toBe(cardRest.transform)
    expect(cardDown.shadow === "none" || cardDown.shadow.includes("0px 0px 0px 0px")).toBe(true)
    await card.screenshot({ path: `${shots}/${project}-${width}-next-pressed.png` })
    await up(page)
  }
})

test("what's next stays still when motion is reduced", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "motion check runs once")
  await page.setViewportSize({ width: 390, height: 844 })
  await ready(page)
  await page.emulateMedia({ reducedMotion: "reduce" })
  function settled(duration: string) {
    return duration.split(",").every((part) => {
      const value = part.trim()
      const ms = value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
      return ms < 1
    })
  }
  const duration = await page.locator(".trip-home button.tile").first().evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(settled(duration), duration).toBe(true)
  const invite = await page.getByRole("button", { name: "Invite" }).evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(settled(invite), invite).toBe(true)
})

test("signed-in chrome stays WCAG AA on every theme paper", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "contrast audit runs once")
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await ready(page)
  const pulse = page.getByRole("button", { name: /^Next: / })
  if (await pulse.isVisible()) await pulse.click()

  for (const theme of themes) {
    await page.evaluate((name) => {
      if (name) document.documentElement.dataset.theme = name
      else delete document.documentElement.dataset.theme
    }, theme)
    for (const mode of ["light", "dark"] as const) {
      await scheme(page, mode)
      const failures = await page.evaluate(() => {
        const canvas = document.createElement("canvas")
        canvas.width = 1
        canvas.height = 1
        const context = canvas.getContext("2d", { willReadFrequently: true })
        function parse(value: string) {
          const match = value.match(/rgba?\(([^)]+)\)/)
          if (match) {
            const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number)
            if (parts.length >= 3 && parts.every((part) => !Number.isNaN(part))) {
              return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 }
            }
          }
          if (!context) return null
          context.clearRect(0, 0, 1, 1)
          context.fillStyle = "#000"
          context.fillStyle = value
          context.fillRect(0, 0, 1, 1)
          const pixel = context.getImageData(0, 0, 1, 1).data
          if (context.fillStyle === "#000000" && value !== "#000" && value !== "#000000" && value !== "black") return null
          return { r: pixel[0], g: pixel[1], b: pixel[2], a: pixel[3] / 255 }
        }
        function channel(value: number) {
          const scaled = value / 255
          return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
        }
        function lum(color: { r: number; g: number; b: number }) {
          return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b)
        }
        function ratio(foreground: string, background: { r: number; g: number; b: number }) {
          const ink = parse(foreground)
          if (!ink || ink.a < 0.9) return null
          const lighter = Math.max(lum(ink), lum(background))
          const darker = Math.min(lum(ink), lum(background))
          return (lighter + 0.05) / (darker + 0.05)
        }
        function behind(element: Element) {
          let node: Element | null = element
          while (node) {
            const parsed = parse(getComputedStyle(node).backgroundColor)
            if (parsed && parsed.a >= 0.9) return parsed
            node = node.parentElement
          }
          return { r: 255, g: 255, b: 255, a: 1 }
        }
        const failures: string[] = []
        const samples: Array<[string, Element | null, number]> = [
          ["title", document.querySelector(".trip-cover__title"), 4.5],
          ["meta", document.querySelector(".trip-cover__meta"), 4.5],
          ["mark", document.querySelector(".jaunt-home__mark"), 3],
          ["invite", document.querySelector(".story-chrome__invite"), 4.5],
          ["add", document.querySelector(".add-trip"), 4.5],
          ["mine", document.querySelector(".mara-segment__btn[aria-pressed='true']"), 4.5],
          ["ideas", document.querySelector(".trip-tool-link"), 4.5],
          ["menu", document.querySelector(".story-chrome__hit"), 4.5],
          ["next", document.querySelector(".trip-home .tile__title"), 4.5],
          ["pulse", document.querySelector(".trip-pulse__line"), 4.5],
        ]
        for (const [name, element, minimum] of samples) {
          if (!(element instanceof Element)) {
            failures.push(`${name} missing`)
            continue
          }
          const score = ratio(getComputedStyle(element).color, behind(element))
          if (score == null || score < minimum) failures.push(`${name} ${score?.toFixed(2) ?? "n/a"}`)
        }
        return failures
      })
      expect(failures, `${theme || "default"} ${mode}`).toEqual([])
    }
  }
})
