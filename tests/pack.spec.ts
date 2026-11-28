import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test("pack sits with ideas, and a plan's item is today's bring list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5&today=2026-11-19", { waitUntil: "domcontentloaded" })
  await ready(page)

  const pack = page.getByRole("button", { name: "Pack, 2 left" })
  await expect(page.getByRole("button", { name: "Ideas, 0 open" })).toBeVisible()
  await expect(page.getByRole("button", { name: "List", exact: true })).toBeVisible()
  await expect(pack).toBeVisible()
  await expect(page.getByRole("button", { name: /^Packing / })).toHaveCount(0)

  const row = await page.evaluate(() => {
    const box = (name: string) => {
      const node = [...document.querySelectorAll("button")].find((button) => button.getAttribute("aria-label") === name || button.textContent?.trim() === name)
      return node?.getBoundingClientRect()
    }
    const ideasBox = box("Ideas, 0 open")
    const packBox = box("Pack, 2 left")
    const listBox = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "List")?.getBoundingClientRect()
    const cover = document.querySelector(".trip-cover")?.getBoundingClientRect()
    const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect()
    return {
      ideasTop: Math.round(ideasBox?.top ?? -1),
      packTop: Math.round(packBox?.top ?? -1),
      listTop: Math.round(listBox?.top ?? -1),
      packHeight: Math.round(packBox?.height ?? 0),
      header: Math.round((cover?.height ?? 0) + (toolbar?.height ?? 0)),
    }
  })
  expect(Math.abs(row.ideasTop - row.packTop)).toBeLessThanOrEqual(2)
  expect(Math.abs(row.listTop - row.packTop)).toBeLessThanOrEqual(2)
  expect(row.packHeight).toBeGreaterThanOrEqual(44)
  expect(row.header).toBeLessThan(200)

  await pack.focus()
  await pack.press("Enter")
  const sheet = page.getByRole("dialog", { name: "Pack" })
  await expect(sheet).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(pack).toBeFocused()

  await pack.click()
  const market = sheet.getByRole("region", { name: "Time Out Market" })
  const shoulders = market.getByRole("button", { name: "Covered shoulders" })
  await expect(shoulders).toBeVisible()
  await expect(sheet.getByRole("region", { name: "Trip" }).getByRole("button", { name: "Passports" })).toBeVisible()
  const box = await shoulders.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)

  const rain = sheet.getByRole("button", { name: /^\+ Rain jacket/ })
  await expect(rain).toContainText("40% rain")
  await rain.click()
  await expect(sheet.getByRole("region", { name: "Trip" }).getByRole("button", { name: "Rain jacket" })).toBeVisible()
  await page.keyboard.press("Escape")

  const bring = page.getByRole("region", { name: "Bring today" })
  await expect(bring.getByRole("button", { name: "Covered shoulders" })).toBeVisible()
  await expect(bring.getByRole("button", { name: "Passports" })).toHaveCount(0)
  await expect(bring.getByRole("button", { name: "Rain jacket" })).toHaveCount(0)
  const bringBox = await bring.getByRole("button", { name: "Covered shoulders" }).boundingBox()
  expect(bringBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  await bring.getByRole("button", { name: "Covered shoulders" }).click()
  await expect(bring.getByRole("button", { name: "Covered shoulders" })).toHaveAttribute("aria-pressed", "true")

  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("button", { name: "Pack, 2 left" })).toBeVisible()
  await expect(page.locator("[data-month-view]").getByText("Covered shoulders")).toHaveCount(0)
})

test("pack stays on screen at 200% text and 400% zoom", async ({ page }, testInfo) => {
  test.skip(
    !["chromium", "mobile-webkit", "android-chrome"].includes(testInfo.project.name),
    "Text and zoom run on desktop Chromium, iPhone, and Pixel",
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  const pack = page.getByRole("button", { name: "Pack, 2 left" })
  await expect(pack).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await pack.click()
  const sheet = page.getByRole("dialog", { name: "Pack" })
  await expect(sheet.getByRole("button", { name: "Add item" })).toBeVisible()
  const dialogOverflow = await sheet.evaluate((node) => node.getBoundingClientRect().right - document.documentElement.clientWidth)
  expect(dialogOverflow).toBeLessThanOrEqual(1)
  await page.keyboard.press("Escape")

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("button", { name: "Pack, 2 left" })).toBeVisible()
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})

test("the pack sheet keeps contrast", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Pack, 2 left" }).click()
  const sheet = page.getByRole("dialog", { name: "Pack" })
  await expect(sheet).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
  const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")
  expect(serious).toEqual([])
})
