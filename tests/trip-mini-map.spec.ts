import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { mkdir } from "node:fs/promises"

import { REVIEW_SHARE_TOKEN } from "../lib/share-link/review.ts"

const ARTIFACTS = "/opt/cursor/artifacts"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

async function openTrip(page: Page, path = "/review?screen=trip") {
  await page.goto(path, { waitUntil: "domcontentloaded" })
  await ready(page)
}

async function showFullTrip(page: Page) {
  const fullTrip = page.getByRole("button", { name: "Full trip" })
  if (await fullTrip.isVisible()) await fullTrip.click()
}

async function blockMapTiles(page: Page) {
  await page.context().route(/openfreemap|openmaptiles|\.pbf(\?|$)/, (route) => route.abort())
  await page.route(/openfreemap|openmaptiles|\.pbf(\?|$)/, (route) => route.abort())
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback()
      return
    }
    const response = await route.fetch()
    const headers = { ...response.headers() }
    headers["content-security-policy"] = [
      "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:",
      "connect-src 'self' https://*.convex.cloud wss://*.convex.cloud https://*.convex.site",
      "img-src 'self' data: blob:",
      "worker-src 'self' blob:",
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    ].join("; ")
    await route.fulfill({ response, headers })
  })
}

async function dayRouteCard(page: Page) {
  const dayRoute = page.locator("[data-trip-mini-map=day]").first()
  await expect(dayRoute).toBeVisible()
  await dayRoute.scrollIntoViewIfNeeded()
  await expect
    .poll(
      async () => {
        const engine = await dayRoute.getAttribute("data-map-engine")
        if (engine === "fallback") return dayRoute.locator(".trip-mini-map__stop--row").count()
        return dayRoute.locator(".trip-mini-map__canvas .trip-mini-map__pin").count()
      },
      { timeout: 12_000 },
    )
    .toBeGreaterThanOrEqual(2)
  return dayRoute
}

async function dayStopControl(dayRoute: ReturnType<Page["locator"]>) {
  const engine = await dayRoute.getAttribute("data-map-engine")
  if (engine === "fallback") return dayRoute.locator(".trip-mini-map__stop--row").first()
  return dayRoute.locator(".trip-mini-map__legend .trip-mini-map__stop").first()
}

async function settledItemEngine(map: ReturnType<Page["locator"]>, pinCount: number) {
  await expect
    .poll(
      async () => {
        const engine = await map.getAttribute("data-map-engine")
        if (engine === "fallback") {
          return (await map.locator("[data-map-fallback=stops]").count()) > 0 ? "fallback" : "pending"
        }
        const pins = await map.locator(".trip-mini-map__canvas .trip-mini-map__pin").count()
        const canvas = await map.locator(".maplibregl-canvas").count()
        return pins >= pinCount && canvas > 0 ? "maplibre" : "pending"
      },
      { timeout: 12_000 },
    )
    .toMatch(/maplibre|fallback/)
  return map.getAttribute("data-map-engine")
}

async function expectLiveOrFallback(dayRoute: ReturnType<Page["locator"]>) {
  await expect(dayRoute).toHaveAttribute("data-map-engine", /maplibre|fallback/)
  await expect
    .poll(
      async () => {
        const engine = await dayRoute.getAttribute("data-map-engine")
        if (engine === "fallback") {
          return (await dayRoute.locator("[data-map-fallback=stops]").count()) > 0 ? "fallback" : "pending"
        }
        const pins = await dayRoute.locator(".trip-mini-map__canvas .trip-mini-map__pin").count()
        const canvas = await dayRoute.locator(".maplibregl-canvas").count()
        return pins >= 2 && canvas > 0 ? "maplibre" : "pending"
      },
      { timeout: 12_000 },
    )
    .toMatch(/maplibre|fallback/)
  const engine = await dayRoute.getAttribute("data-map-engine")
  if (engine === "maplibre") {
    await dayRoute.scrollIntoViewIfNeeded()
    const canvas = dayRoute.locator(".maplibregl-canvas")
    await expect(canvas).toBeVisible({ timeout: 10_000 })
    const canvasBox = await canvas.boundingBox()
    expect(canvasBox?.height ?? 0).toBeGreaterThan(200)
    await expect(dayRoute.locator(".trip-mini-map__attrib")).toBeVisible()
    await expect(dayRoute.locator(".trip-mini-map__attrib")).toContainText(/OpenFreeMap|OpenStreetMap/)
    await expect(dayRoute.locator(".maplibregl-ctrl-attrib")).toHaveCount(0)
  } else {
    await expect(dayRoute.locator("[data-map-fallback=stops]")).toBeVisible()
  }
  await expect(dayRoute.locator("svg.trip-mini-map__svg")).toHaveCount(0)
}

async function tapBox(locator: ReturnType<Page["locator"]>) {
  const box = await locator.boundingBox()
  expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44)
  expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44)
}

test("Lisbon list shows a day route and a stop map", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTrip(page)
  await showFullTrip(page)

  const dayRoute = await dayRouteCard(page)
  await expect(dayRoute.getByText("Day route")).toBeVisible()
  await expect(dayRoute.locator(".trip-mini-map__canvas .trip-mini-map__pin, .trip-mini-map__stop--row")).toHaveCount(2)
  await expectLiveOrFallback(dayRoute)
  const firstStop = await dayStopControl(dayRoute)
  await expect(firstStop).toBeVisible()
  await tapBox(firstStop)
  const google = dayRoute.locator(".trip-mini-map__foot").getByRole("link", { name: "Open route in Google Maps" })
  const apple = dayRoute.locator(".trip-mini-map__foot").getByRole("link", { name: "Open route in Apple Maps" })
  await expect(google).toBeVisible()
  await expect(apple).toBeVisible()
  await firstStop.click()
  await expect(firstStop).toHaveAttribute("aria-pressed", "true")
  if ((await dayRoute.getAttribute("data-map-engine")) === "maplibre") {
    await expect(dayRoute.locator("[data-stop-popover]")).toBeVisible()
  }
  await expect(google).toHaveAttribute("href", /google\.com\/maps\/dir/)
  await expect(apple).toHaveAttribute("href", /maps\.apple\.com/)
  await tapBox(google)
  await tapBox(dayRoute.getByRole("button", { name: "Expand map" }))
  await expect(dayRoute.getByText(/^(0|1) m$/)).toHaveCount(0)
  await expect(dayRoute.locator(".trip-mini-map__meta")).toContainText(/~.+km/)

  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const dialog = page.getByRole("dialog", { name: "Alfama apartment" })
  const stopMap = dialog.locator("[data-trip-mini-map=stop]")
  await expect(stopMap).toBeVisible()
  await expect(stopMap).toHaveAttribute("aria-label", /Alfama, Lisbon/)
  await expect(stopMap.locator(".trip-mini-map__label")).toHaveText("Alfama, Lisbon")
  const openMaps = stopMap.getByRole("link", { name: "Open in Google Maps" })
  await expect(openMaps).toBeVisible()
  await tapBox(openMaps)
  await noSideScroll(page)
})

test("mini maps stay on screen at 390px in dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })
  await openTrip(page)
  await expect(page.locator("html")).toHaveClass(/dark/)
  await showFullTrip(page)

  const dayRoute = await dayRouteCard(page)
  const routeBox = await dayRoute.boundingBox()
  expect(routeBox?.width ?? 0).toBeLessThanOrEqual(390)
  await noSideScroll(page)

  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const dialog = page.getByRole("dialog", { name: "Alfama apartment" })
  await expect(dialog.locator("[data-trip-mini-map=stop]")).toBeVisible()
  await noSideScroll(page)

  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
})

test("phone month day shows the day route", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openTrip(page)
  await page.getByRole("button", { name: "Month", exact: true }).click()
  const agenda = page.locator("[data-phone-day='2026-11-18']")
  await expect(agenda).toBeVisible()
  const dayRoute = agenda.locator("[data-trip-mini-map=day]")
  await expect(dayRoute).toBeVisible()
  await expect(dayRoute.locator(".trip-mini-map__pin, .trip-mini-map__stop--row").first()).toBeVisible({ timeout: 10_000 })
  expect(await dayRoute.locator(".trip-mini-map__pin, .trip-mini-map__stop--row").count()).toBeGreaterThanOrEqual(2)
  await noSideScroll(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
})

test("share page shows the day route and stop map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/s/${REVIEW_SHARE_TOKEN}`, { waitUntil: "domcontentloaded" })
  await ready(page)
  await showFullTrip(page)
  await expect(page.locator("[data-trip-mini-map=day]").first()).toBeVisible()
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  await expect(page.getByRole("dialog").locator("[data-trip-mini-map=stop]")).toBeVisible()
  await noSideScroll(page)
})

test("mini map contrast holds in light and dark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  test.skip(testInfo.project.name !== "chromium" && testInfo.project.name !== "mobile-webkit", "Axe runs on Chromium and phone WebKit")
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
    await openTrip(page)
    if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
    await showFullTrip(page)
    await expect(page.locator("[data-trip-mini-map=day]").first()).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([])
  }
})

test("offline day route falls back to a numbered stop list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route("https://tiles.openfreemap.org/**", (route) => route.abort())
  await openTrip(page)
  await showFullTrip(page)
  await page.context().setOffline(true)
  await page.evaluate(() => window.dispatchEvent(new Event("offline")))
  const dayRoute = page.locator("[data-trip-mini-map=day]").first()
  await expect(dayRoute).toBeVisible()
  await expect(dayRoute).toHaveAttribute("data-map-engine", "fallback")
  await expect(dayRoute.locator("[data-map-fallback=stops]")).toBeVisible()
  await expect(dayRoute.locator(".trip-mini-map__stop--row")).toHaveCount(2)
  await expect(dayRoute.getByText("Map unavailable. Showing stops.")).toBeVisible()
  await expect(dayRoute.locator("svg.trip-mini-map__svg")).toHaveCount(0)
  await expect(dayRoute.locator(".maplibregl-canvas")).toHaveCount(0)
  const row = dayRoute.locator(".trip-mini-map__stop--row").first()
  await tapBox(row)
  await tapBox(dayRoute.getByRole("button", { name: "Retry" }))
  await noSideScroll(page)
})

test("blocked tiles fall back without a blank map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await blockMapTiles(page)
  await openTrip(page)
  await showFullTrip(page)
  const dayRoute = await dayRouteCard(page)
  await expect(dayRoute).toHaveAttribute("data-map-engine", "fallback", { timeout: 12_000 })
  await expect(dayRoute.locator("[data-map-fallback=stops]")).toBeVisible()
  await expect(dayRoute.locator(".maplibregl-canvas")).toHaveCount(0)
})

test("expand map sheet walks stops and keeps tap targets", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openTrip(page)
  await showFullTrip(page)
  const dayRoute = await dayRouteCard(page)
  await dayRoute.getByRole("button", { name: "Expand map" }).click()
  const sheet = page.locator("[data-day-map-sheet=open]")
  await expect(sheet).toBeVisible()
  await tapBox(sheet.getByRole("button", { name: "Prev" }))
  await tapBox(sheet.getByRole("button", { name: "Next" }))
  await tapBox(sheet.getByRole("button", { name: "Fit route" }))
  await expect(sheet.getByRole("button", { name: "Prev" })).toBeDisabled()
  await expect(sheet.getByRole("button", { name: "Next" })).toBeEnabled()
  await sheet.getByRole("button", { name: "Next" }).click()
  await expect(sheet.locator("[data-stop-popover]")).toBeVisible()
  await expect(sheet.getByText("Full route")).toBeVisible()
  await expect(sheet.getByRole("link", { name: "Open route in Google Maps" })).toBeVisible()
  await expect(sheet.getByRole("button", { name: "Prev" })).toBeEnabled()
  await expect(sheet.getByRole("button", { name: "Next" })).toBeDisabled()
  await expect(sheet.locator(".trip-day-map-sheet__head")).toContainText(/2 stops · ~.+km/)
  await noSideScroll(page)
})

test("tapping a flight route preview opens the sheet and Next selects LIS", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openTrip(page)
  await showFullTrip(page)
  await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
  const dialog = page.getByRole("dialog", { name: "TAP to Lisbon" })
  const flightMap = dialog.locator("[data-trip-mini-map=stop]")
  await expect(flightMap).toBeVisible()
  await expect(flightMap.getByText("Route map")).toBeVisible()
  await expect
    .poll(
      async () => {
        if ((await flightMap.locator(".trip-mini-map__stage").count()) > 0) return "stage"
        if ((await flightMap.locator("[data-map-fallback=stops]").count()) > 0) return "fallback"
        return "pending"
      },
      { timeout: 12_000 },
    )
    .toMatch(/stage|fallback/)
  if ((await flightMap.locator(".trip-mini-map__stage").count()) > 0) {
    if ((await flightMap.getAttribute("data-map-engine")) === "maplibre") {
      await expect(flightMap.locator(".trip-mini-map__canvas .trip-mini-map__pin")).toHaveCount(2, { timeout: 12_000 })
    }
    await flightMap.locator(".trip-mini-map__stage").click()
  } else {
    await flightMap.getByRole("button", { name: "Expand map" }).click()
  }
  const sheet = page.locator("[data-day-map-sheet=open]")
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole("heading", { name: "Route map" })).toBeVisible()
  await expect(sheet.getByRole("button", { name: "Prev" })).toBeDisabled()
  await expect(sheet.getByRole("button", { name: "Next" })).toBeEnabled()
  await sheet.getByRole("button", { name: "Next" }).click()
  const lis = sheet.locator(".trip-day-map-sheet__rail .trip-mini-map__stop--row").filter({ hasText: "LIS" })
  await expect(lis).toHaveAttribute("aria-pressed", "true")
  await expect(sheet.locator("[data-stop-popover]")).toHaveAttribute("data-stop-popover", /-to$/)
  await expect(sheet.locator("[data-stop-popover]")).toContainText(/^2 /)
  await expect(sheet.getByRole("button", { name: "Prev" })).toBeEnabled()
  await expect(sheet.getByRole("button", { name: "Next" })).toBeDisabled()
  await noSideScroll(page)
})

async function expectUnclippedPins(map: ReturnType<Page["locator"]>, minPad = 10) {
  const canvas = map.locator(".trip-mini-map__canvas")
  await expect(canvas).toBeVisible()
  const canvasBox = await canvas.boundingBox()
  expect(canvasBox).not.toBeNull()
  const figureBox = await map.boundingBox()
  expect(figureBox).not.toBeNull()
  expect(figureBox!.height + 1).toBeGreaterThanOrEqual(canvasBox!.height)
  expect(canvasBox!.y + canvasBox!.height).toBeLessThanOrEqual(figureBox!.y + figureBox!.height + 1)
  const pins = map.locator(".trip-mini-map__canvas .trip-mini-map__pin")
  const count = await pins.count()
  expect(count).toBeGreaterThan(0)
  for (let index = 0; index < count; index += 1) {
    const pin = pins.nth(index)
    const badge = pin.locator(".trip-mini-map__pin-badge")
    const box = (await badge.boundingBox()) ?? (await pin.boundingBox())
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(canvasBox!.x + minPad)
    expect(box!.y).toBeGreaterThanOrEqual(canvasBox!.y + minPad)
    expect(box!.x + box!.width).toBeLessThanOrEqual(canvasBox!.x + canvasBox!.width - minPad)
    expect(box!.y + box!.height).toBeLessThanOrEqual(canvasBox!.y + canvasBox!.height - minPad)
    expect(box!.y + box!.height).toBeLessThanOrEqual(figureBox!.y + figureBox!.height + 1)
  }
  const hint = map.locator(".maplibregl-cooperative-gesture-screen")
  if ((await hint.count()) > 0) {
    await expect(hint).toBeHidden()
    const hintBox = await hint.boundingBox()
    if (hintBox) {
      for (let index = 0; index < count; index += 1) {
        const pinBox = await pins.nth(index).boundingBox()
        if (!pinBox) continue
        const overlap =
          pinBox.x < hintBox.x + hintBox.width &&
          pinBox.x + pinBox.width > hintBox.x &&
          pinBox.y < hintBox.y + hintBox.height &&
          pinBox.y + pinBox.height > hintBox.y
        expect(overlap).toBeFalsy()
      }
    }
  }
}

async function expectArcEndsVisible(arc: ReturnType<Page["locator"]>) {
  const svg = arc.locator("svg")
  await expect(svg).toBeVisible()
  const svgBox = await svg.boundingBox()
  expect(svgBox).not.toBeNull()
  const ends = [arc.locator(".travel-route-arc__dot").first(), arc.locator(".travel-route-arc__arrow")]
  for (const end of ends) {
    const box = await end.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(svgBox!.x - 1)
    expect(box!.y).toBeGreaterThanOrEqual(svgBox!.y - 1)
    expect(box!.x + box!.width).toBeLessThanOrEqual(svgBox!.x + svgBox!.width + 1)
    expect(box!.y + box!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1)
  }
}

test("inline maps stay tall and pins stay framed on phone and desktop", async ({ page }) => {
  test.setTimeout(120_000)
  for (const viewport of [
    { width: 390, height: 664 },
    { width: 390, height: 844 },
    { width: 360, height: 800 },
    { width: 1440, height: 900 },
  ] as const) {
    await page.setViewportSize(viewport)
    await openTrip(page)
    await showFullTrip(page)
    const dayRoute = await dayRouteCard(page)
    await expectLiveOrFallback(dayRoute)
    if ((await dayRoute.getAttribute("data-map-engine")) === "maplibre") {
      const dayCanvas = await dayRoute.locator(".trip-mini-map__canvas").boundingBox()
      expect(dayCanvas?.height ?? 0).toBeGreaterThanOrEqual(viewport.width >= 768 ? 280 : 220)
      await expect
        .poll(async () => dayRoute.locator(".trip-mini-map__canvas .trip-mini-map__pin").count(), { timeout: 12_000 })
        .toBeGreaterThanOrEqual(2)
      await page.waitForTimeout(400)
      await expectUnclippedPins(dayRoute)
    } else {
      await expect(dayRoute.locator("[data-map-fallback=stops]")).toBeVisible()
    }
    await noSideScroll(page)

    await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
    const stayDialog = page.getByRole("dialog", { name: "Alfama apartment" })
    const stopMap = stayDialog.locator("[data-trip-mini-map=stop]")
    await expect(stopMap).toBeVisible()
    if ((await settledItemEngine(stopMap, 1)) === "maplibre") {
      await expect(stopMap.locator(".trip-mini-map__canvas .trip-mini-map__pin")).toHaveCount(1, { timeout: 12_000 })
      const stopCanvas = await stopMap.locator(".trip-mini-map__canvas").boundingBox()
      expect(stopCanvas?.height ?? 0).toBeGreaterThanOrEqual(viewport.width >= 768 ? 280 : 220)
      const stopFigure = await stopMap.boundingBox()
      expect(stopFigure?.height ?? 0).toBeGreaterThanOrEqual((stopCanvas?.height ?? 0) - 1)
      await page.waitForTimeout(400)
      await expectUnclippedPins(stopMap)
    } else {
      await expect(stopMap.locator("[data-map-fallback=stops]")).toBeVisible()
    }
    await tapBox(stopMap.getByRole("button", { name: "Expand map" }))
    await noSideScroll(page)
    await page.keyboard.press("Escape")

    await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
    const flightDialog = page.getByRole("dialog", { name: "TAP to Lisbon" })
    await expectArcEndsVisible(flightDialog.locator("[data-travel-route-arc]"))
    const flightMap = flightDialog.locator("[data-trip-mini-map=stop]")
    await expect(flightMap).toBeVisible()
    if ((await settledItemEngine(flightMap, 2)) === "maplibre") {
      await expect(flightMap.locator(".trip-mini-map__canvas .trip-mini-map__pin")).toHaveCount(2, { timeout: 12_000 })
      const flightCanvas = await flightMap.locator(".trip-mini-map__canvas").boundingBox()
      expect(flightCanvas?.height ?? 0).toBeGreaterThanOrEqual(viewport.width >= 768 ? 280 : 220)
      await page.waitForTimeout(400)
      await expectUnclippedPins(flightMap)
    } else {
      await expect(flightMap.locator("[data-map-fallback=stops]")).toBeVisible()
    }
    await noSideScroll(page)
    await page.keyboard.press("Escape")
  }
})

test("day route screenshots cover phone, desktop, light, and dark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Screenshots run on Chromium")
  test.setTimeout(120_000)
  await mkdir(ARTIFACTS, { recursive: true })

  const shots: Array<{ width: number; height: number; scheme: "light" | "dark"; file: string; path?: string }> = [
    { width: 390, height: 844, scheme: "light", file: "day-route-map-390-light.png" },
    { width: 390, height: 844, scheme: "dark", file: "day-route-map-390-dark.png" },
    { width: 360, height: 800, scheme: "light", file: "day-route-map-360-light.png" },
    { width: 1440, height: 900, scheme: "light", file: "day-route-map-1440-light.png" },
    { width: 1440, height: 900, scheme: "dark", file: "day-route-map-1440-dark.png" },
    { width: 390, height: 844, scheme: "light", file: "day-route-theme-alt-390-light.png", path: "/review?screen=trip&theme=golden-hour" },
    { width: 390, height: 844, scheme: "dark", file: "day-route-theme-alt-390-dark.png", path: "/review?screen=trip&theme=golden-hour" },
  ]

  for (const shot of shots) {
    await page.setViewportSize({ width: shot.width, height: shot.height })
    await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: "reduce" })
    await openTrip(page, shot.path)
    if (shot.scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
    if (shot.path?.includes("golden-hour")) await expect(page.locator("html")).toHaveAttribute("data-theme", "golden-hour")
    await showFullTrip(page)
    const dayRoute = await dayRouteCard(page)
    await expectLiveOrFallback(dayRoute)
    if ((await dayRoute.getAttribute("data-map-engine")) === "maplibre") {
      await page.waitForTimeout(1200)
    }
    await dayRoute.screenshot({ path: `${ARTIFACTS}/${shot.file}` })
    await noSideScroll(page)
  }

  const sheetShots: Array<{ width: number; height: number; scheme: "light" | "dark"; file: string }> = [
    { width: 390, height: 844, scheme: "light", file: "day-route-sheet-390-light.png" },
    { width: 390, height: 844, scheme: "dark", file: "day-route-sheet-390-dark.png" },
    { width: 1440, height: 900, scheme: "light", file: "day-route-sheet-1440-light.png" },
  ]
  for (const shot of sheetShots) {
    await page.setViewportSize({ width: shot.width, height: shot.height })
    await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: "reduce" })
    await openTrip(page)
    await showFullTrip(page)
    const dayRoute = await dayRouteCard(page)
    await dayRoute.getByRole("button", { name: "Expand map" }).click()
    const sheet = page.locator("[data-day-map-sheet=open]")
    await expect(sheet).toBeVisible()
    await sheet.getByRole("button", { name: "Fit route" }).click()
    const pin = sheet.locator(".trip-mini-map__pin").first()
    await expect(pin).toBeVisible({ timeout: 10_000 })
    await pin.click()
    await expect(sheet.locator("[data-stop-popover]")).toBeVisible()
    await expect(sheet.locator(".trip-mini-map__pin")).toHaveCount(2)
    if ((await dayRoute.getAttribute("data-map-engine")) === "maplibre") {
      await page.waitForTimeout(800)
    }
    await sheet.screenshot({ path: `${ARTIFACTS}/${shot.file}` })
    await page.keyboard.press("Escape")
  }

  const detailShots: Array<{
    width: number
    height: number
    scheme: "light" | "dark"
    kind: "stay" | "flight"
    file: string
  }> = [
    { width: 390, height: 844, scheme: "light", kind: "stay", file: "stop-map-390-light.png" },
    { width: 390, height: 844, scheme: "dark", kind: "stay", file: "stop-map-390-dark.png" },
    { width: 390, height: 844, scheme: "light", kind: "flight", file: "flight-map-390-light.png" },
    { width: 390, height: 844, scheme: "dark", kind: "flight", file: "flight-map-390-dark.png" },
    { width: 360, height: 800, scheme: "light", kind: "stay", file: "stop-map-360-light.png" },
    { width: 360, height: 800, scheme: "light", kind: "flight", file: "flight-map-360-light.png" },
    { width: 1440, height: 900, scheme: "light", kind: "stay", file: "stop-map-1440-light.png" },
    { width: 1440, height: 900, scheme: "dark", kind: "stay", file: "stop-map-1440-dark.png" },
    { width: 1440, height: 900, scheme: "light", kind: "flight", file: "flight-map-1440-light.png" },
    { width: 1440, height: 900, scheme: "dark", kind: "flight", file: "flight-map-1440-dark.png" },
  ]
  for (const shot of detailShots) {
    await page.setViewportSize({ width: shot.width, height: shot.height })
    await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: "reduce" })
    await openTrip(page)
    if (shot.scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
    await showFullTrip(page)
    const opener =
      shot.kind === "stay"
        ? page.getByRole("button", { name: /Stay: Alfama apartment/ }).first()
        : page.getByRole("button", { name: /Flight: TAP to Lisbon/ })
    await opener.click()
    const dialog = page.getByRole("dialog")
    const stopMap = dialog.locator("[data-trip-mini-map=stop]")
    await expect(stopMap).toBeVisible()
    if ((await stopMap.getAttribute("data-map-engine")) === "maplibre") {
      await expect(stopMap.locator(".trip-mini-map__canvas .trip-mini-map__pin").first()).toBeVisible({ timeout: 12_000 })
      await page.waitForTimeout(800)
    }
    await dialog.screenshot({ path: `${ARTIFACTS}/${shot.file}` })
    await page.keyboard.press("Escape")
  }

  await page.route("https://tiles.openfreemap.org/**", (route) => route.abort())
  for (const scheme of ["light", "dark"] as const) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
    await openTrip(page)
    await showFullTrip(page)
    await page.context().setOffline(true)
    await page.evaluate(() => window.dispatchEvent(new Event("offline")))
    const dayRoute = page.locator("[data-trip-mini-map=day]").first()
    await expect(dayRoute).toHaveAttribute("data-map-engine", "fallback")
    await dayRoute.screenshot({ path: `${ARTIFACTS}/day-route-fallback-390-${scheme}.png` })
    await page.context().setOffline(false)
  }
})
