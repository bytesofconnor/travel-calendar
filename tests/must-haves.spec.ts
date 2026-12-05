import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test("must-haves share the ideas row, and a plan says what to bring", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5&today=2026-11-19", { waitUntil: "domcontentloaded" })
  await ready(page)

  const link = page.getByRole("button", { name: "Must-haves, 4 left" })
  await expect(page.getByRole("button", { name: "Ideas, 0 open" })).toBeVisible()
  await expect(page.getByRole("button", { name: "List", exact: true })).toBeVisible()
  await expect(link).toBeVisible()
  await expect(page.getByRole("button", { name: /Pack,/ })).toHaveCount(0)

  const row = await page.evaluate(() => {
    const box = (name: string) => {
      const node = [...document.querySelectorAll("button")].find((button) => button.getAttribute("aria-label") === name)
      return node?.getBoundingClientRect()
    }
    const ideasBox = box("Ideas, 0 open")
    const mustBox = box("Must-haves, 4 left")
    const listBox = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "List")?.getBoundingClientRect()
    const cover = document.querySelector(".trip-cover")?.getBoundingClientRect()
    const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect()
    return {
      ideasTop: Math.round(ideasBox?.top ?? -1),
      mustTop: Math.round(mustBox?.top ?? -1),
      listTop: Math.round(listBox?.top ?? -1),
      mustHeight: Math.round(mustBox?.height ?? 0),
      header: Math.round((cover?.height ?? 0) + (toolbar?.height ?? 0)),
    }
  })
  expect(Math.abs(row.ideasTop - row.mustTop)).toBeLessThanOrEqual(2)
  expect(row.mustTop).toBeGreaterThan(row.listTop + 20)
  expect(row.mustHeight).toBeGreaterThanOrEqual(44)
  expect(row.header).toBeLessThan(252)
  await expect(link).toHaveText("Must-haves · 4")
  await expect(page.getByRole("button", { name: "Ideas, 0 open" })).toHaveText("Ideas · 0")

  await expect(page.getByRole("button", { name: /Bring: Covered shoulders, Cash for tips \+1/ }).first()).toBeVisible()

  await link.focus()
  await link.press("Enter")
  const sheet = page.getByRole("dialog", { name: "Must-haves" })
  await expect(sheet).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(link).toBeFocused()

  await link.click()
  const trip = sheet.getByRole("region", { name: "Trip" })
  const passports = trip.getByRole("button", { name: "Passports", exact: true })
  await expect(passports).toBeVisible()
  const day = sheet.getByRole("region", { name: "By day" })
  await expect(day.getByText("Time Out Market")).toBeVisible()
  await expect(day.getByRole("button", { name: "Covered shoulders", exact: true })).toBeVisible()
  const box = await day.getByRole("button", { name: "Covered shoulders", exact: true }).boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  await passports.click()
  await expect(passports).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: "Add to the trip" }).click()
  const add = page.getByRole("dialog")
  await expect(add.getByLabel("Add must-have")).toHaveCount(0)
  await add.getByRole("radio", { name: "Travel", exact: true }).click()
  await add.getByRole("button", { name: "Details", exact: true }).click()
  await add.getByRole("button", { name: "+ Passport" }).click()
  await expect(add.getByRole("button", { name: "Remove Passport" })).toBeVisible()
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("button", { name: "Must-haves, 3 left" })).toBeVisible()
})

test("must-haves keep the full name on their own line at 320px", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Narrow header runs once on Chromium")
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  const link = page.getByRole("button", { name: "Must-haves, 4 left" })
  await expect(link).toHaveText("Must-haves · 4")
  const tops = await page.evaluate(() => {
    const top = (name: string) => {
      const node = [...document.querySelectorAll("button")].find(
        (button) => button.getAttribute("aria-label") === name || button.textContent?.trim() === name,
      )
      return node?.getBoundingClientRect().top ?? -1
    }
    return {
      controls: [top("List"), top("Month"), top("Mine"), top("Everyone")],
      tools: [top("Ideas, 0 open"), top("Must-haves, 4 left"), top("Invite"), top("More actions")],
      header: Math.round(
        (document.querySelector(".trip-cover")?.getBoundingClientRect().height ?? 0) +
          (document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect().height ?? 0),
      ),
    }
  })
  expect(Math.max(...tops.controls) - Math.min(...tops.controls)).toBeLessThan(2)
  expect(Math.abs(tops.tools[0] - tops.tools[1])).toBeLessThanOrEqual(2)
  expect(tops.tools[0]).toBeGreaterThan(tops.controls[0] + 20)
  expect(tops.header).toBeLessThan(252)
  expect(await overflow(page)).toBeLessThanOrEqual(1)
})

test("must-haves stay on screen at 200% text and 400% zoom", async ({ page }, testInfo) => {
  test.skip(
    !["chromium", "mobile-webkit", "android-chrome"].includes(testInfo.project.name),
    "Text and zoom run on desktop Chromium, iPhone, and Pixel",
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  const link = page.getByRole("button", { name: "Must-haves, 4 left" })
  await expect(link).toBeVisible()
  await expect(link).toHaveText("Must-haves · 4")
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await link.click()
  const sheet = page.getByRole("dialog", { name: "Must-haves" })
  await expect(sheet.getByLabel("Add a trip must-have")).toBeVisible()
  const dialogOverflow = await sheet.evaluate((node) => node.getBoundingClientRect().right - document.documentElement.clientWidth)
  expect(dialogOverflow).toBeLessThanOrEqual(1)
  await page.keyboard.press("Escape")

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("button", { name: "Must-haves, 4 left" })).toBeVisible()
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})

test("the must-haves sheet keeps contrast", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Must-haves, 4 left" }).click()
  const sheet = page.getByRole("dialog", { name: "Must-haves" })
  await expect(sheet).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
  const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")
  expect(serious).toEqual([])
})
