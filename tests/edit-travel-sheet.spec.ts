import { mkdirSync } from "node:fs"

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

test("the list stays sharp above the add button", async ({ page }, testInfo) => {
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
      const overlay = getComputedStyle(column, "::after")
      const buttonRect = button.getBoundingClientRect()
      const cards = [...scroller.querySelectorAll(".plan-card")]
      const maxScroll = scroller.scrollHeight - scroller.clientHeight
      scroller.scrollTop = maxScroll
      const lastCard = cards.at(-1)
      const restingBottom = lastCard?.getBoundingClientRect().bottom ?? 0
      const covered: string[] = []
      for (const node of scroller.querySelectorAll<HTMLElement>(".plan-card__title, .plan-card__meta, .plan-card__by, .plan-card__status")) {
        const rect = node.getBoundingClientRect()
        if (rect.width < 2 || rect.height < 2) continue
        if (rect.bottom < 0 || rect.top > window.innerHeight) continue
        const overlapX = Math.min(rect.right, buttonRect.right) - Math.max(rect.left, buttonRect.left)
        const overlapY = Math.min(rect.bottom, buttonRect.bottom) - Math.max(rect.top, buttonRect.top)
        if (overlapX > 1 && overlapY > 1) covered.push((node.textContent ?? "").trim().slice(0, 48))
      }
      return {
        overlay: overlay.content,
        overlayHeight: Number.parseFloat(overlay.height) || 0,
        filter: `${overlay.backdropFilter} ${overlay.getPropertyValue("-webkit-backdrop-filter")}`,
        restingBottom,
        buttonTop: buttonRect.top,
        buttonHeight: buttonRect.height,
        buttonWidth: buttonRect.width,
        covered,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        scrollerBottom: scroller.getBoundingClientRect().bottom,
        columnBottom: column.getBoundingClientRect().bottom,
      }
    })

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    const laid = await read()
    expect(laid, `${width}`).not.toBeNull()
    expect(laid?.overlay === "none" || (laid?.overlayHeight ?? 1) === 0, `${width}`).toBe(true)
    expect(laid?.filter ?? "", `${width}`).not.toMatch(/blur\(/)
    expect(laid?.restingBottom ?? 9999, `${width}`).toBeLessThanOrEqual((laid?.buttonTop ?? 0) + 1)
    expect(laid?.buttonHeight ?? 0, `${width}`).toBeGreaterThanOrEqual(44)
    expect(laid?.buttonWidth ?? 0, `${width}`).toBeGreaterThanOrEqual(44)
    expect(laid?.covered, `${width}`).toEqual([])
    expect(laid?.pageOverflow ?? 1, `${width}`).toBeLessThanOrEqual(0)
    expect(laid?.scrollerBottom ?? 0, `${width}`).toBeGreaterThanOrEqual((laid?.columnBottom ?? 0) - 1)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.addStyleTag({ content: ":root { --safe-top: 59px !important; --safe-bottom: 34px !important; }" })
  const inset = await read()
  expect(inset?.restingBottom ?? 9999).toBeLessThanOrEqual((inset?.buttonTop ?? 0) + 1)
  expect(inset?.covered).toEqual([])

  if (testInfo.project.name === "mobile-webkit") {
    mkdirSync("/opt/cursor/artifacts", { recursive: true })
    await page.screenshot({ path: "/opt/cursor/artifacts/list-edge-end-light.png", scale: "css" })
  }

  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  const month = await page.evaluate(() => {
    const column = document.querySelector(".page-frame__column--add")
    const scroller = document.querySelector("[data-trip-scroll]")
    if (!(column instanceof HTMLElement) || !(scroller instanceof HTMLElement)) return null
    const overlay = getComputedStyle(column, "::after")
    return {
      overlay: overlay.content,
      overlayHeight: Number.parseFloat(overlay.height) || 0,
      marginBottom: getComputedStyle(scroller).marginBottom,
    }
  })
  expect(month?.overlay === "none" || month?.overlayHeight === 0).toBe(true)
  expect(month?.marginBottom).toBe("0px")
})
