import { mkdirSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

mkdirSync("/opt/cursor/artifacts", { recursive: true })

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

async function openLisbon(page: Page) {
  await page.goto("/review?screen=layout&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await ready(page)
  const fullTrip = page.getByRole("button", { name: "Full trip" })
  if (await fullTrip.isVisible()) await fullTrip.click()
}

async function inset(page: Page) {
  await page.addStyleTag({
    content: ":root { --safe-top: 47px !important; --safe-bottom: 34px !important; }",
  })
}

for (const width of [390, 360] as const) {
  test(`phone trip stays inside ${width}px with safe-area header padding`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await openLisbon(page)
    await inset(page)
    await noSideScroll(page)

    await page.locator("[data-trip-scroll]").evaluate((element) => {
      const scroller = element as HTMLElement
      scroller.scrollTop = 80
    })
    const midControls = await page.evaluate(() => {
      const names = new Set(["List", "Month", "Mine", "Everyone"])
      return [...document.querySelectorAll("button")].flatMap((button) => {
        const label = button.textContent?.trim() ?? ""
        if (!names.has(label)) return []
        const style = getComputedStyle(button)
        if (style.visibility === "hidden" || style.display === "none") return []
        if (button.closest("[aria-hidden='true']")) return []
        const box = button.getBoundingClientRect()
        if (box.width < 1 || box.height < 1) return []
        return [{ label, top: box.top }]
      })
    })
    expect(midControls.length).toBeGreaterThan(0)
    for (const control of midControls) {
      expect(control.top, control.label).toBeGreaterThanOrEqual(46)
    }
    const stuck = await page.locator("[data-trip-toolbar]").evaluate((element) => {
      const style = getComputedStyle(element)
      return { position: style.position, top: element.getBoundingClientRect().top }
    })
    expect(stuck.position).toBe("sticky")
    expect(stuck.top).toBeGreaterThanOrEqual(46)

    await page.locator("[data-trip-scroll]").evaluate((element) => {
      const scroller = element as HTMLElement
      const mast = scroller.querySelector("[data-trip-mast]")
      const toolbar = scroller.querySelector("[data-trip-toolbar]")
      const height =
        (mast instanceof HTMLElement ? mast.offsetHeight : 0) +
        (toolbar instanceof HTMLElement ? toolbar.offsetHeight : 0)
      scroller.scrollTop = height + 40
    })
    const compact = page.locator("[data-trip-compact]")
    await expect(compact).toHaveAttribute("data-visible", "true")
    const paddingTop = await compact.evaluate((element) => getComputedStyle(element).paddingTop)
    expect(paddingTop).toBe("47px")
    const scrim = await page.locator(".page-frame__column").evaluate((element) => {
      const style = getComputedStyle(element, "::before")
      return { content: style.content, height: style.height }
    })
    expect(scrim.content === "none" || scrim.height === "0px" || scrim.height === "auto").toBe(true)

    const visibleControls = await page.evaluate(() => {
      const names = new Set(["List", "Month", "Mine", "Everyone"])
      return [...document.querySelectorAll("button")].flatMap((button) => {
        const label = button.textContent?.trim() ?? ""
        if (!names.has(label)) return []
        const style = getComputedStyle(button)
        if (style.visibility === "hidden" || style.display === "none") return []
        if (button.closest("[aria-hidden='true']")) return []
        const box = button.getBoundingClientRect()
        if (box.width < 1 || box.height < 1) return []
        return [{ label, top: box.top }]
      })
    })
    expect(visibleControls.length).toBeGreaterThan(0)
    for (const control of visibleControls) {
      expect(control.top, control.label).toBeGreaterThanOrEqual(46)
    }
    await noSideScroll(page)

    await page.setViewportSize({ width, height: 400 })
    await openLisbon(page)
    await inset(page)
    const shortPosition = await page.locator("[data-trip-toolbar]").evaluate((element) => getComputedStyle(element).position)
    expect(shortPosition).not.toBe("sticky")
    await page.locator("[data-trip-scroll]").evaluate((element) => {
      const scroller = element as HTMLElement
      const mast = scroller.querySelector("[data-trip-mast]")
      scroller.scrollTop = mast instanceof HTMLElement ? mast.offsetHeight : 80
    })
    await expect(page.locator("[data-trip-compact]")).toHaveAttribute("data-visible", "true")
    const shortControls = await page.evaluate(() => {
      const names = new Set(["List", "Month", "Mine", "Everyone"])
      return [...document.querySelectorAll("button")].flatMap((button) => {
        const label = button.textContent?.trim() ?? ""
        if (!names.has(label)) return []
        const style = getComputedStyle(button)
        if (style.visibility === "hidden" || style.display === "none") return []
        if (button.closest("[aria-hidden='true']")) return []
        const box = button.getBoundingClientRect()
        if (box.width < 1 || box.height < 1) return []
        return [{ label, top: box.top }]
      })
    })
    expect(shortControls.length).toBeGreaterThan(0)
    for (const control of shortControls) {
      expect(control.top, control.label).toBeGreaterThanOrEqual(46)
    }
    await noSideScroll(page)
  })

  test(`long flight endpoints stay off the center icon at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await openLisbon(page)
    const flight = page.getByRole("button", { name: /Flight: Flight to Rio/ })
    await flight.scrollIntoViewIfNeeded()
    const arc = flight.locator("[data-travel-route-arc]")
    await expect(arc).toBeVisible()
    await expect(arc.locator(".travel-route-arc__code--from")).toHaveText("SFO")
    await expect(arc.locator(".travel-route-arc__code--to")).toHaveText("GIG")

    const boxes = await arc.evaluate((element) => {
      const from = element.querySelector(".travel-route-arc__code--from")?.getBoundingClientRect()
      const to = element.querySelector(".travel-route-arc__code--to")?.getBoundingClientRect()
      const mark = element.querySelector(".travel-route-arc__mark circle")?.getBoundingClientRect()
      const card = element.closest(".plan-card")?.getBoundingClientRect()
      if (!from || !to || !mark || !card) return null
      return {
        fromRight: from.right,
        toLeft: to.left,
        markLeft: mark.left,
        markRight: mark.right,
        cardRight: card.right,
        toRight: to.right,
      }
    })
    expect(boxes).not.toBeNull()
    expect(boxes!.fromRight).toBeLessThan(boxes!.markLeft)
    expect(boxes!.toLeft).toBeGreaterThan(boxes!.markRight)
    expect(boxes!.toRight).toBeLessThanOrEqual(boxes!.cardRight + 1)
    await noSideScroll(page)
  })
}

test("DC weekend hides stacked same-city routes and keeps the departure hop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=timing&today=2027-06-01", { waitUntil: "domcontentloaded" })
  await ready(page)
  const arrival = page.locator("[data-day-header='2027-06-11']").locator("xpath=ancestor::section[1]")
  const sameCity = page.locator("[data-day-header='2027-06-12']").locator("xpath=ancestor::section[1]")
  const departure = page.locator("[data-day-header='2027-06-14']").locator("xpath=ancestor::section[1]")
  await expect(arrival.locator("[data-trip-mini-map=day]")).toHaveCount(0)
  await expect(sameCity.locator("[data-trip-mini-map=day]")).toHaveCount(0)
  await expect(page.getByText("1 m", { exact: true })).toHaveCount(0)
  const route = departure.locator("[data-trip-mini-map=day]")
  await expect(route).toBeVisible()
  await expect(route.locator(".trip-mini-map__stop-name")).toHaveText(["Washington DC", "MSP"])
  await expect(route.locator(".trip-mini-map__meta")).toHaveText("~1,492 km")
  await expect(route.locator(".trip-mini-map__meta")).not.toContainText("hr")
  await expect(route.locator(".trip-mini-map__meta")).not.toContainText("59 hr")
  await noSideScroll(page)
})

test("duplicate Alfama stops hide the day route on Lisbon '26", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openLisbon(page)
  const day = page.locator("[data-day-header='2026-11-23']").locator("xpath=ancestor::section[1]")
  await expect(day.getByRole("button", { name: /Activity: Alfama coffee/ })).toBeVisible()
  await expect(day.getByRole("button", { name: /Activity: Alfama walk/ })).toBeVisible()
  await expect(day.locator("[data-trip-mini-map=day]")).toHaveCount(0)
  await expect(page.getByText("1 m", { exact: true })).toHaveCount(0)
  await noSideScroll(page)

  await page.setViewportSize({ width: 360, height: 844 })
  await noSideScroll(page)
})

test("desktop trip chrome stays put at 1280px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openLisbon(page)
  await expect(page.locator("[data-trip-compact]")).toHaveCount(0)
  const list = page.getByRole("button", { name: "List", exact: true })
  await expect(list).toBeVisible()
  const top = await list.evaluate((element) => element.getBoundingClientRect().top)
  expect(top).toBeGreaterThan(0)
  const scrim = await page.locator(".page-frame__column").evaluate((element) => {
    const style = getComputedStyle(element, "::before")
    return { content: style.content, height: style.height }
  })
  expect(scrim.content === "none" || scrim.height === "0px" || scrim.height === "auto").toBe(true)
  await noSideScroll(page)
})

test("long flight arc screenshots at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openLisbon(page)
  const flight = page.getByRole("button", { name: /Flight: Flight to Rio/ })
  await flight.scrollIntoViewIfNeeded()
  await flight.screenshot({ path: "/opt/cursor/artifacts/flight-arc-long-light-390.png" })

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })
  await openLisbon(page)
  await expect(page.locator("html")).toHaveClass(/dark/)
  const darkFlight = page.getByRole("button", { name: /Flight: Flight to Rio/ })
  await darkFlight.scrollIntoViewIfNeeded()
  await darkFlight.screenshot({ path: "/opt/cursor/artifacts/flight-arc-long-dark-390.png" })
})
