import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import { REVIEW_SHARE_TOKEN } from "../lib/share-link/review.ts"

const THEMES = [
  { path: "/review?screen=trip&today=2026-10-01", scheme: "light" as const },
  { path: "/review?screen=trip&today=2026-10-01", scheme: "dark" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=golden-hour", scheme: "light" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=dusk-rose", scheme: "light" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=coastal-infra", scheme: "light" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=sage-coast", scheme: "light" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=golden-hour", scheme: "dark" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=dusk-rose", scheme: "dark" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=coastal-infra", scheme: "dark" as const },
  { path: "/review?screen=trip&today=2026-10-01&theme=sage-coast", scheme: "dark" as const },
]

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

test("Lisbon flight cards draw a route arc and stays do not", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await ready(page)
  const flight = page.getByRole("button", { name: /Flight: TAP to Lisbon/ })
  await expect(flight).toBeVisible()
  const arc = flight.locator("[data-travel-route-arc]")
  await expect(arc).toBeVisible()
  await expect(arc).toHaveAttribute("data-travel-route-arc", "flight")
  await expect(arc.locator("svg")).toBeVisible()
  await expect(arc.locator(".travel-route-arc__code").filter({ hasText: "SFO" })).toBeVisible()
  await expect(arc.locator(".travel-route-arc__code").filter({ hasText: "LIS" })).toBeVisible()
  await expect(arc.getByText("+8h")).toBeVisible()
  const phoneArc = await arc.boundingBox()
  expect(phoneArc?.width ?? 0).toBeLessThanOrEqual(352)
  const stay = page.getByRole("button", { name: /Stay: Alfama apartment/ }).first()
  await expect(stay).toBeVisible()
  await expect(stay.locator("[data-travel-route-arc]")).toHaveCount(0)
  const activity = page.getByRole("button", { name: /Activity: Time Out Market/ })
  await expect(activity.locator("[data-travel-route-arc]")).toHaveCount(0)
  await noSideScroll(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(arc).toBeVisible()
  const desktopArc = await arc.boundingBox()
  expect(desktopArc?.width ?? 0).toBeLessThanOrEqual(352)
  await noSideScroll(page)
})

test("opening the Lisbon flight shows the route arc on the detail sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "TAP to Lisbon" })).toBeVisible()
  const arc = dialog.locator("[data-travel-route-arc]")
  await expect(arc).toBeVisible()
  await expect(arc.locator(".travel-route-arc__code").filter({ hasText: "SFO" })).toBeVisible()
  await expect(arc.locator(".travel-route-arc__code").filter({ hasText: "LIS" })).toBeVisible()
  await expect(dialog.locator("[data-trip-mini-map=stop]")).toBeVisible()
  const svg = arc.locator("svg")
  const svgBox = await svg.boundingBox()
  const origin = await arc.locator(".travel-route-arc__dot").first().boundingBox()
  const arrow = await arc.locator(".travel-route-arc__arrow").boundingBox()
  expect(svgBox && origin && arrow).toBeTruthy()
  expect(origin!.y).toBeGreaterThanOrEqual(svgBox!.y - 1)
  expect(origin!.y + origin!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1)
  expect(arrow!.y).toBeGreaterThanOrEqual(svgBox!.y - 1)
  expect(arrow!.y + arrow!.height).toBeLessThanOrEqual(svgBox!.y + svgBox!.height + 1)
  const close = dialog.getByRole("button", { name: "Edit" })
  const box = await close.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  await noSideScroll(page)
})

test("the share page draws the Lisbon flight arc with duration and shift", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/s/${REVIEW_SHARE_TOKEN}`, { waitUntil: "domcontentloaded" })
  await ready(page)
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
  const flight = page.getByRole("button", { name: /Flight: TAP to Lisbon/ })
  const cardArc = flight.locator("[data-travel-route-arc]")
  await expect(cardArc).toBeVisible()
  await expect(cardArc.locator(".travel-route-arc__code").filter({ hasText: "SFO" })).toBeVisible()
  await expect(cardArc.locator(".travel-route-arc__code").filter({ hasText: "LIS" })).toBeVisible()
  await expect(cardArc.getByText("10h 15m")).toBeVisible()
  await expect(cardArc.getByText("+8h")).toBeVisible()
  await flight.click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.locator("[data-travel-route-arc]")).toBeVisible()
  await expect(dialog.locator("[data-trip-mini-map=stop]")).toBeVisible()
  await expect(dialog.getByText("10h 15m")).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Close" }).last()).toBeVisible()
  await noSideScroll(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
})

test("the landing New York flight draws a flight arc", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  const stage = page.locator(".landing-stage")
  await stage.scrollIntoViewIfNeeded()
  const flight = stage.locator("[data-travel-route-arc='flight']").first()
  await expect(flight).toBeVisible()
  await expect(flight.locator(".travel-route-arc__code").filter({ hasText: "SFO" })).toBeVisible()
  await expect(flight.locator(".travel-route-arc__code").filter({ hasText: "JFK" })).toBeVisible()
  await expect(flight.getByText("5h 25m")).toBeVisible()
  await expect(page.locator("[data-travel-route-arc]")).toHaveCount(1)
  const stay = stage.locator(".landing-plan").filter({ hasText: "The Ludlow" })
  await expect(stay.locator("[data-travel-route-arc]")).toHaveCount(0)
  await noSideScroll(page)
})

test("route arcs keep contrast on the five papers in light and dark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  await page.setViewportSize({ width: 390, height: 844 })
  for (const theme of THEMES) {
    await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: "reduce" })
    await page.goto(theme.path, { waitUntil: "domcontentloaded" })
    await ready(page)
    if (theme.scheme === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
    }
    await expect(page.locator("[data-travel-route-arc]").first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const results = await new AxeBuilder({ page }).include("[data-travel-route-arc]").analyze()
    expect(results.violations, `${theme.scheme} ${theme.path}`).toEqual([])
    await noSideScroll(page)
  }
})
