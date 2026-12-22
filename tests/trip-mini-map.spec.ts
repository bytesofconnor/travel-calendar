import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import { REVIEW_SHARE_TOKEN } from "../lib/share-link/review.ts"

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

test("Lisbon list shows a day route and a stop map", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openTrip(page)
  const fullTrip = page.getByRole("button", { name: "Full trip" })
  if (await fullTrip.isVisible()) await fullTrip.click()

  const dayRoute = page.locator("[data-trip-mini-map=day]").first()
  await expect(dayRoute).toBeVisible()
  await expect(dayRoute.getByText("Day route")).toBeVisible()
  await expect(dayRoute.locator(".trip-mini-map__pin")).toHaveCount(2)
  const firstStop = dayRoute.getByRole("button", { name: /^1\b/ })
  await expect(firstStop).toBeVisible()
  const box = await firstStop.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  const maps = dayRoute.getByRole("link", { name: "Open in Maps" })
  await expect(maps).toBeVisible()
  await firstStop.click()
  await expect(firstStop).toHaveAttribute("aria-pressed", "true")
  await expect(maps).toBeVisible()
  await expect(maps).toHaveAttribute("href", /google\.com\/maps\/search/)
  const mapsBox = await maps.boundingBox()
  expect(mapsBox?.height ?? 0).toBeGreaterThanOrEqual(44)

  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const dialog = page.getByRole("dialog", { name: "Alfama apartment" })
  const stopMap = dialog.locator("[data-trip-mini-map=stop]")
  await expect(stopMap).toBeVisible()
  await expect(stopMap).toHaveAttribute("aria-label", /Alfama, Lisbon/)
  await expect(stopMap.locator(".trip-mini-map__label")).toHaveText("Alfama, Lisbon")
  const openMaps = stopMap.getByRole("link", { name: "Open in Maps" })
  await expect(openMaps).toBeVisible()
  const openBox = await openMaps.boundingBox()
  expect(openBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(openBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  await noSideScroll(page)
})

test("mini maps stay on screen at 390px in dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })
  await openTrip(page)
  await expect(page.locator("html")).toHaveClass(/dark/)
  const fullTrip = page.getByRole("button", { name: "Full trip" })
  if (await fullTrip.isVisible()) await fullTrip.click()

  const dayRoute = page.locator("[data-trip-mini-map=day]").first()
  await expect(dayRoute).toBeVisible()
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
  await expect(dayRoute.locator(".trip-mini-map__pin")).toHaveCount(2)
  await noSideScroll(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
})

test("share page shows the day route and stop map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/s/${REVIEW_SHARE_TOKEN}`, { waitUntil: "domcontentloaded" })
  await ready(page)
  const fullTrip = page.getByRole("button", { name: "Full trip" })
  if (await fullTrip.isVisible()) await fullTrip.click()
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
    const fullTrip = page.getByRole("button", { name: "Full trip" })
    if (await fullTrip.isVisible()) await fullTrip.click()
    await expect(page.locator("[data-trip-mini-map=day]").first()).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([])
  }
})
