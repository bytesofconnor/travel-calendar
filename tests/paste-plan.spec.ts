import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const flightPaste = `
TAP Air Portugal
Record locator: TP9K2L
Flight TP 204
MSP to LIS
Depart: 18 November 2026 6:40 PM
Arrive: 19 November 2026 8:15 AM
https://www.flytap.com/manage/TP9K2L
Passenger: Blake Noodleman
`.trim()

const hotelPaste = `
Hotel AlmaLusa Baixa
Rua do Comercio 70, Lisbon
Check-in: November 19, 2026
Check-out: November 22, 2026
Confirmation: ALM8842
https://www.almalusa.com/baixa
Guest: Marcus Pringle
`.trim()

const themes = [
  { query: "", scheme: "light" as const },
  { query: "", scheme: "dark" as const },
  { query: "&theme=golden-hour", scheme: "light" as const },
  { query: "&theme=dusk-rose", scheme: "light" as const },
  { query: "&theme=coastal-infra", scheme: "light" as const },
  { query: "&theme=sage-coast", scheme: "light" as const },
  { query: "&theme=golden-hour", scheme: "dark" as const },
  { query: "&theme=dusk-rose", scheme: "dark" as const },
  { query: "&theme=coastal-infra", scheme: "dark" as const },
  { query: "&theme=sage-coast", scheme: "dark" as const },
]

async function openAdd(page: Page) {
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  await page.getByRole("button", { name: "Add to the trip" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("button", { name: "Paste confirmation" })).toBeVisible()
  return dialog
}

async function overflow(page: Page) {
  return page.evaluate(() => {
    const pageEl = document.documentElement
    const dialog = document.querySelector<HTMLElement>("[data-plan-dialog]")
    const body = dialog?.querySelector<HTMLElement>("[data-plan-body]")
    return {
      page: pageEl.scrollWidth - pageEl.clientWidth,
      dialog: (dialog?.scrollWidth ?? 0) - (dialog?.clientWidth ?? 0),
      body: (body?.scrollWidth ?? 0) - (body?.clientWidth ?? 0),
    }
  })
}

async function expectNoSideScroll(page: Page) {
  const gap = await overflow(page)
  expect(gap.page).toBeLessThanOrEqual(1)
  expect(gap.dialog).toBeLessThanOrEqual(1)
  expect(gap.body).toBeLessThanOrEqual(1)
}

test("paste confirmation fills a flight and a stay at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const dialog = await openAdd(page)
  await dialog.getByRole("button", { name: "Paste confirmation" }).click()
  await expect(dialog.getByRole("heading", { name: "Paste confirmation" })).toBeVisible()
  await dialog.getByLabel("Confirmation text").fill(flightPaste)
  await expect(dialog.getByText("Parsed preview")).toBeVisible()
  await expect(dialog.getByText("Travel", { exact: true })).toBeVisible()
  await expect(dialog.getByText("TAP TP 204 MSP → LIS")).toBeVisible()
  await dialog.getByRole("button", { name: "Fill plan" }).click()
  await expect(dialog.getByRole("heading", { name: "Add a flight" })).toBeVisible()
  await expect(dialog.getByLabel("From")).toHaveValue("MSP")
  await expect(dialog.getByLabel("To", { exact: true })).toHaveValue("LIS")
  await expect(dialog.locator("#plan-start")).toHaveValue("2026-11-18")
  await expect(dialog.locator("#plan-end")).toHaveValue("2026-11-19")
  await expect(dialog.locator("#plan-depart")).toHaveValue("18:40")
  await expect(dialog.locator("#plan-arrive")).toHaveValue("08:15")
  await expect(dialog.getByLabel("Notes")).toHaveValue("Confirmation TP9K2L")
  await expect(dialog.getByLabel("Airline or flight number")).toHaveValue("TP 204")
  await expectNoSideScroll(page)

  await page.keyboard.press("Escape")
  const again = await openAdd(page)
  await again.getByRole("button", { name: "Paste confirmation" }).click()
  await again.getByLabel("Confirmation text").fill(hotelPaste)
  await expect(again.getByText("Stay", { exact: true })).toBeVisible()
  await again.getByRole("button", { name: "Fill plan" }).click()
  await expect(again.getByRole("heading", { name: "Add a stay" })).toBeVisible()
  await expect(again.getByLabel("Where are you staying?")).toHaveValue("Hotel AlmaLusa Baixa")
  await expect(again.getByLabel("Check-in")).toHaveValue("2026-11-19")
  await expect(again.getByLabel("Check-out")).toHaveValue("2026-11-22")
  await expect(again.getByLabel("Address or link")).toHaveValue("Rua do Comercio 70, Lisbon")
  await expect(again.getByLabel("Confirmation number")).toHaveValue("ALM8842")
  await expectNoSideScroll(page)
})

test("paste confirmation fills a flight and a stay on a desktop window", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const dialog = await openAdd(page)
  await dialog.getByRole("button", { name: "Paste confirmation" }).click()
  await dialog.getByLabel("Confirmation text").fill(flightPaste)
  await dialog.getByRole("button", { name: "Fill plan" }).click()
  await expect(dialog.getByLabel("From")).toHaveValue("MSP")
  await expect(dialog.getByLabel("To", { exact: true })).toHaveValue("LIS")
  await expect(dialog.locator("#plan-start")).toHaveValue("2026-11-18")
  await expectNoSideScroll(page)

  await page.keyboard.press("Escape")
  const again = await openAdd(page)
  await again.getByRole("button", { name: "Paste confirmation" }).click()
  await again.getByLabel("Confirmation text").fill(hotelPaste)
  await again.getByRole("button", { name: "Fill plan" }).click()
  await expect(again.getByLabel("Where are you staying?")).toHaveValue("Hotel AlmaLusa Baixa")
  await expect(again.getByLabel("Confirmation number")).toHaveValue("ALM8842")
  await expectNoSideScroll(page)
})

test("paste controls stay 44px and the sheet does not scroll sideways", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const dialog = await openAdd(page)
    const paste = dialog.getByRole("button", { name: "Paste confirmation" })
    const pasteBox = await paste.boundingBox()
    expect(pasteBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    await paste.click()
    for (const name of ["Back", "Fill plan"]) {
      const box = await dialog.getByRole("button", { name }).boundingBox()
      expect(box?.height ?? 0, `${width} ${name}`).toBeGreaterThanOrEqual(44)
    }
    await dialog.getByLabel("Confirmation text").fill(flightPaste)
    await expectNoSideScroll(page)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px"
    })
    await expectNoSideScroll(page)
    await dialog.getByRole("button", { name: "Back" }).click()
    await expect(dialog.getByRole("radio", { name: "Stay" })).toBeVisible()
    await expect(dialog.getByLabel("From")).toHaveCount(0)
  }
})

test("the paste pane keeps contrast in light and dark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  test.setTimeout(120_000)
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: "reduce" })
    await page.goto(`/review?screen=trip${theme.query}`, { waitUntil: "domcontentloaded" })
    await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
    if (theme.scheme === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
    }
    await page.getByRole("button", { name: "Add to the trip" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByRole("button", { name: "Paste confirmation" }).click()
    await dialog.getByLabel("Confirmation text").fill(hotelPaste)
    await expect(dialog.getByText("Parsed preview")).toBeVisible()
    const results = await new AxeBuilder({ page }).include("[data-plan-dialog]").analyze()
    expect(results.violations, `${theme.scheme}${theme.query}`).toEqual([])
    await page.keyboard.press("Escape")
  }
})
