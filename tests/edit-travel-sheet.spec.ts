import { expect, test, type Page } from "@playwright/test"

async function sheetBox(page: Page) {
  return page.evaluate(() => {
    const pageEl = document.documentElement
    const dialog = document.querySelector<HTMLElement>("[data-slot=dialog-content]")
    const body = dialog?.querySelector<HTMLElement>(".overflow-y-auto") ?? null
    const submit = dialog?.querySelector<HTMLElement>("button[type=submit]")
    const arrive = dialog?.querySelector<HTMLElement>("#plan-arrive, #plan-end")
    const modes = [...(dialog?.querySelectorAll<HTMLElement>("[aria-label='Travel mode'] button") ?? [])]
    const tops = modes.map((mode) => Math.round(mode.getBoundingClientRect().top))
    const submitBox = submit?.getBoundingClientRect()
    const arriveBox = arrive?.getBoundingClientRect()
    const dialogBox = dialog?.getBoundingClientRect()
    return {
      pageScroll: pageEl.scrollWidth,
      pageClient: pageEl.clientWidth,
      dialogScroll: dialog?.scrollWidth ?? 0,
      dialogClient: dialog?.clientWidth ?? 0,
      bodyScrollW: body?.scrollWidth ?? 0,
      bodyClientW: body?.clientWidth ?? 0,
      bodyScrollH: body?.scrollHeight ?? 0,
      bodyClientH: body?.clientHeight ?? 0,
      submitBottom: submitBox?.bottom ?? 9999,
      submitHeight: submitBox?.height ?? 0,
      viewportHeight: window.innerHeight,
      arriveRight: arriveBox?.right ?? 0,
      dialogRight: dialogBox?.right ?? 0,
      modeCount: modes.length,
      modeRows: tops.length ? new Set(tops).size : 0,
      modeMin: modes.reduce((min, mode) => Math.min(min, mode.getBoundingClientRect().height), 99),
      types: dialog?.querySelector("[aria-label='Plan type']") != null,
    }
  })
}

test("edit travel and edit stay fit a phone", async ({ page }) => {
  const sizes = [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 390, height: 664 },
  ]
  for (const size of sizes) {
    await page.setViewportSize(size)
    await page.goto("/review?screen=edit-flight", { waitUntil: "domcontentloaded" })
    const flight = page.getByRole("dialog", { name: "Edit flight" })
    await expect(flight).toBeVisible()
    await expect(flight.getByRole("radiogroup", { name: "Plan type" })).toHaveCount(0)
    await expect(flight.getByRole("radiogroup", { name: "Travel mode" })).toBeVisible()
    await expect(flight.locator("[data-testid=flight-when]")).toHaveClass(/sr-only/)
    await expect(flight.getByText("For an overnight flight, set Arrive to the day you land.")).toHaveCount(0)
    const fit = await sheetBox(page)
    expect(fit.pageScroll, `${size.width} flight page`).toBeLessThanOrEqual(fit.pageClient)
    expect(fit.dialogScroll, `${size.width} flight dialog`).toBeLessThanOrEqual(fit.dialogClient)
    expect(fit.bodyScrollW, `${size.width} flight body`).toBeLessThanOrEqual(fit.bodyClientW)
    expect(fit.arriveRight, `${size.width} arrive`).toBeLessThanOrEqual(fit.dialogRight + 1)
    expect(fit.types, `${size.width} type tabs`).toBe(false)
    expect(fit.modeCount, `${size.width} modes`).toBe(6)
    expect(fit.modeRows, `${size.width} mode rows`).toBeLessThanOrEqual(2)
    expect(fit.modeMin, `${size.width} mode height`).toBeGreaterThanOrEqual(44)
    expect(fit.submitHeight, `${size.width} save`).toBeGreaterThanOrEqual(44)
    expect(fit.submitBottom, `${size.width} save bottom`).toBeLessThanOrEqual(fit.viewportHeight + 1)
    await expect(flight.getByRole("button", { name: "Delete" })).toBeInViewport()
    await expect(flight.getByRole("button", { name: "Cancel" })).toBeInViewport()
    await expect(flight.getByRole("button", { name: "Save", exact: true })).toBeInViewport()
    if (size.width >= 375) {
      await flight.getByRole("button", { name: "Hide details" }).click()
      const closed = await sheetBox(page)
      expect(closed.bodyScrollH, `${size.width} flight open`).toBeLessThanOrEqual(closed.bodyClientH + 1)
      expect(closed.dialogScroll, `${size.width} flight dialog`).toBeLessThanOrEqual(closed.dialogClient)
    }

    await page.goto("/review?screen=edit-stay", { waitUntil: "domcontentloaded" })
    const stay = page.getByRole("dialog", { name: "Edit stay" })
    await expect(stay).toBeVisible()
    const stayFit = await sheetBox(page)
    expect(stayFit.pageScroll, `${size.width} stay page`).toBeLessThanOrEqual(stayFit.pageClient)
    expect(stayFit.dialogScroll, `${size.width} stay dialog`).toBeLessThanOrEqual(stayFit.dialogClient)
    expect(stayFit.bodyScrollW, `${size.width} stay body`).toBeLessThanOrEqual(stayFit.bodyClientW)
    expect(stayFit.arriveRight, `${size.width} checkout`).toBeLessThanOrEqual(stayFit.dialogRight + 1)
    expect(stayFit.submitBottom, `${size.width} stay save`).toBeLessThanOrEqual(stayFit.viewportHeight + 1)
    await expect(stay.getByRole("button", { name: "Save", exact: true })).toBeInViewport()
    if (size.width >= 375) {
      const hide = stay.getByRole("button", { name: "Hide details" })
      if (await hide.count()) await hide.click()
      const closed = await sheetBox(page)
      expect(closed.bodyScrollH, `${size.width} stay open`).toBeLessThanOrEqual(closed.bodyClientH + 1)
      expect(closed.dialogScroll, `${size.width} stay dialog`).toBeLessThanOrEqual(closed.dialogClient)
    }
  }

  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto("/review?screen=edit-flight", { waitUntil: "domcontentloaded" })
  const flight = page.getByRole("dialog", { name: "Edit flight" })
  await flight.locator("#plan-end").fill("2026-11-19")
  await expect(flight.getByText("For an overnight flight, set Arrive to the day you land.")).toBeVisible()
  const overnight = await sheetBox(page)
  expect(overnight.dialogScroll).toBeLessThanOrEqual(overnight.dialogClient)
  expect(overnight.bodyScrollW).toBeLessThanOrEqual(overnight.bodyClientW)
})

test("the list scrolls under a glass edge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  const read = () =>
    page.evaluate(() => {
      const column = document.querySelector(".page-frame__column--add")
      const scroller = document.querySelector("[data-trip-scroll]")
      const button = document.querySelector(".add-trip")
      if (!(column instanceof HTMLElement) || !(scroller instanceof HTMLElement) || !(button instanceof HTMLElement)) {
        return null
      }
      scroller.scrollTop = scroller.scrollHeight
      const glass = getComputedStyle(column, "::after")
      const buttonRect = button.getBoundingClientRect()
      const scrollerRect = scroller.getBoundingClientRect()
      const height = Number.parseFloat(glass.height)
      const home = scroller.querySelector(".trip-home")
      const filter = `${glass.backdropFilter} ${glass.getPropertyValue("-webkit-backdrop-filter")}`
      const mask = `${glass.maskImage} ${glass.getPropertyValue("-webkit-mask-image")}`
      return {
        content: glass.content,
        events: glass.pointerEvents,
        height,
        filter,
        mask,
        background: glass.backgroundColor,
        image: glass.backgroundImage,
        lastCardBottom: home?.getBoundingClientRect().bottom ?? 0,
        buttonTop: buttonRect.top,
        glassTop: scrollerRect.bottom - height,
        buttonZ: getComputedStyle(button).zIndex,
        glassZ: glass.zIndex,
      }
    })
  const laid = await read()
  expect(laid).not.toBeNull()
  expect(laid?.content).not.toBe("none")
  expect(laid?.events).toBe("none")
  expect(laid?.height ?? 0).toBeGreaterThanOrEqual(72)
  expect(laid?.height ?? 0).toBeLessThanOrEqual(72 + 80)
  expect(laid?.filter ?? "").toMatch(/blur\(18px\)/)
  expect(laid?.filter ?? "").toMatch(/saturate\((1\.6|160%)\)/)
  expect(laid?.mask ?? "").toContain("gradient")
  expect(laid?.image).toBe("none")
  expect(laid?.background ?? "").toMatch(/0\.[2-7]/)
  expect(laid?.lastCardBottom ?? 0).toBeGreaterThan(120)
  expect(laid?.lastCardBottom ?? 9999).toBeLessThanOrEqual((laid?.glassTop ?? 0) + 1)
  expect(laid?.lastCardBottom ?? 9999).toBeLessThanOrEqual((laid?.buttonTop ?? 0) + 1)
  expect(Number(laid?.buttonZ)).toBeGreaterThan(Number(laid?.glassZ))

  await page.evaluate(() => document.documentElement.classList.add("dark"))
  const dark = await read()
  expect(dark?.background).not.toBe(laid?.background)
  expect(dark?.filter ?? "").toMatch(/blur\(18px\)/)

  await page.emulateMedia({ forcedColors: "active" })
  const forced = await page.evaluate(() => getComputedStyle(document.querySelector(".page-frame__column--add")!, "::after").content)
  expect(forced).toBe("none")
})
