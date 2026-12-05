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

test("the list scrolls under a glass edge", async ({ page, browserName }, testInfo) => {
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
      const glass = getComputedStyle(column, "::after")
      const columnRect = column.getBoundingClientRect()
      const scrollerRect = scroller.getBoundingClientRect()
      const buttonRect = button.getBoundingClientRect()
      const height = Number.parseFloat(glass.height)
      const glassBottomInset = Number.parseFloat(glass.bottom)
      const glassTop = columnRect.bottom - glassBottomInset - height
      const glassBottomEdge = columnRect.bottom - glassBottomInset
      const cards = [...scroller.querySelectorAll(".plan-card")]
      let cardInBand = false
      const maxScroll = scroller.scrollHeight - scroller.clientHeight
      const saved = scroller.scrollTop
      for (let top = 0; top <= maxScroll; top += 24) {
        scroller.scrollTop = top
        for (const card of cards) {
          const rect = card.getBoundingClientRect()
          const visibleTop = Math.max(rect.top, scrollerRect.top)
          const visibleBottom = Math.min(rect.bottom, scrollerRect.bottom)
          const inBand =
            visibleBottom > buttonRect.top + 8 &&
            visibleTop < glassBottomEdge - 4 &&
            rect.left < buttonRect.left - 8
          if (inBand) {
            cardInBand = true
            break
          }
        }
        if (cardInBand) break
      }
      scroller.scrollTop = maxScroll
      const lastCard = [...scroller.querySelectorAll(".plan-card")].at(-1)
      const restingBottom = lastCard?.getBoundingClientRect().bottom ?? 0
      let cardClear = false
      for (let top = 0; top <= maxScroll && !cardClear; top += 24) {
        scroller.scrollTop = top
        for (const card of cards) {
          const rect = card.getBoundingClientRect()
          if (rect.height < 44 || rect.height > window.innerHeight * 0.75) continue
          if (rect.top >= 8 && rect.bottom <= buttonRect.top - 4) cardClear = true
        }
      }
      const filter = `${glass.backdropFilter} ${glass.getPropertyValue("-webkit-backdrop-filter")}`
      const mask = `${glass.maskImage} ${glass.getPropertyValue("-webkit-mask-image")}`
      const laid = {
        content: glass.content,
        events: glass.pointerEvents,
        height,
        filter,
        mask,
        background: glass.backgroundColor,
        image: glass.backgroundImage,
        paper: getComputedStyle(document.documentElement).getPropertyValue("--background").trim(),
        restingBottom,
        cardClear,
        buttonTop: buttonRect.top,
        buttonZ: getComputedStyle(button).zIndex,
        glassZ: glass.zIndex,
        glassTop,
        glassBottomEdge,
        columnBottom: columnRect.bottom,
        columnWidth: columnRect.width,
        glassLeft: glass.left,
        glassRight: glass.right,
        scrollerBottom: scrollerRect.bottom,
        cardInBand,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        scrollerOverflow: scroller.scrollWidth - scroller.clientWidth,
      }
      scroller.scrollTop = saved
      return laid
    })

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    const laid = await read()
    expect(laid, `${width}`).not.toBeNull()
    expect(laid?.content, `${width}`).not.toBe("none")
    expect(laid?.events, `${width}`).toBe("none")
    expect(laid?.height ?? 0, `${width}`).toBeGreaterThanOrEqual(56 - 0.5)
    expect(laid?.height ?? 0, `${width}`).toBeLessThanOrEqual(56 + 0.5)
    const blur = Number(/blur\(([0-9.]+)px\)/.exec(laid?.filter ?? "")?.[1] ?? 0)
    expect(blur, `${width}`).toBeGreaterThanOrEqual(8)
    expect(blur, `${width}`).toBeLessThanOrEqual(12)
    expect(laid?.filter ?? "", `${width}`).toMatch(/blur\(10px\)/)
    expect(laid?.image ?? "", `${width}`).toContain("gradient")
    expect(laid?.mask ?? "", `${width}`).toContain("gradient")
    // `to top, black 40%` serializes as black at 60% of a bottom-origin gradient.
    expect(laid?.mask ?? "", `${width}`).toContain("rgb(0, 0, 0) 60%")
    expect(laid?.glassLeft, `${width}`).toBe("0px")
    expect(laid?.glassRight, `${width}`).toBe("0px")
    expect(laid?.glassBottomEdge ?? 0, `${width}`).toBeGreaterThanOrEqual((laid?.columnBottom ?? 0) - 1)
    expect(laid?.scrollerBottom ?? 0, `${width}`).toBeGreaterThanOrEqual((laid?.columnBottom ?? 0) - 1)
    expect(laid?.cardInBand, `${width}`).toBe(true)
    expect(laid?.cardClear, `${width}`).toBe(true)
    expect(laid?.restingBottom ?? 0, `${width}`).toBeGreaterThan(80)
    expect(laid?.restingBottom ?? 9999, `${width}`).toBeLessThanOrEqual((laid?.buttonTop ?? 0) + 1)
    expect(Number(laid?.buttonZ), `${width}`).toBeGreaterThan(Number(laid?.glassZ))
    expect(laid?.pageOverflow ?? 1, `${width}`).toBeLessThanOrEqual(0)
    expect(laid?.scrollerOverflow ?? 1, `${width}`).toBeLessThanOrEqual(1)
    const faces = await page.evaluate(() => {
      const button = document.querySelector(".add-trip")?.getBoundingClientRect()
      if (!button) return []
      return [...document.querySelectorAll(".trip-home__row .plan-faces")].map((node) => {
        const face = node.getBoundingClientRect()
        return {
          overlapX: Math.min(face.right, button.right) - Math.max(face.left, button.left),
          overlapY: Math.min(face.bottom, button.bottom) - Math.max(face.top, button.top),
          gap: button.left - face.right,
        }
      })
    })
    for (const face of faces) {
      if (face.overlapY <= 0) continue
      expect(face.gap, `${width} face gap`).toBeGreaterThanOrEqual(4)
      expect(face.overlapX, `${width} face overlap`).toBeLessThanOrEqual(0)
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  const light = await read()
  await page.evaluate(() => document.documentElement.classList.add("dark"))
  const dark = await read()
  expect(dark?.image).not.toBe(light?.image)
  expect(dark?.paper).not.toBe(light?.paper)
  expect(dark?.filter ?? "").toMatch(/blur\(10px\)/)

  const themes = ["golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const
  const papers = new Set<string>([light?.paper ?? ""])
  for (const theme of themes) {
    await page.evaluate((name) => {
      document.documentElement.dataset.theme = name
    }, theme)
    const themed = await read()
    expect(themed?.filter ?? "", theme).toMatch(/blur\(10px\)/)
    expect(themed?.image ?? "", theme).toContain("gradient")
    expect(themed?.mask ?? "", theme).toContain("rgb(0, 0, 0) 60%")
    papers.add(themed?.paper ?? "")
  }
  expect(papers.size).toBe(5)
  await page.evaluate(() => {
    delete document.documentElement.dataset.theme
    document.documentElement.classList.remove("dark")
  })

  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" })
  await expect(page.locator("html")).not.toHaveClass(/dark/)
  await page.addStyleTag({ content: ":root { --safe-bottom: 34px !important; }" })
  const homeInset = 34
  const band = async (where: string) => {
    const box = await page.evaluate(() => {
      const column = document.querySelector(".page-frame__column--add")
      if (!(column instanceof HTMLElement)) return null
      const glass = getComputedStyle(column, "::after")
      const safe = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-bottom")) || 0
      return {
        height: Number.parseFloat(glass.height),
        safe,
        bottom: glass.bottom,
      }
    })
    expect(box, where).not.toBeNull()
    const cap = Math.min(box!.safe, 80)
    expect(box!.safe, where).toBeGreaterThanOrEqual(homeInset)
    expect(box!.bottom, where).toBe("0px")
    expect(box!.height, where).toBeLessThanOrEqual(56 + homeInset + 0.5)
    expect(box!.height, where).toBeLessThanOrEqual(56 + cap + 0.5)
    expect(box!.height, where).toBeGreaterThanOrEqual(56 + cap - 0.5)
    return box
  }
  const scroller = page.locator("[data-trip-scroll]")
  const saveEdge = testInfo.project.name === "mobile-webkit"
  if (saveEdge) mkdirSync("/opt/cursor/artifacts", { recursive: true })
  const shoot = async (name: string) => {
    if (!saveEdge) return
    await page.screenshot({ path: `/opt/cursor/artifacts/${name}.png`, scale: "css" })
  }
  const faceClearance = () =>
    page.evaluate(() => {
      const button = document.querySelector(".add-trip")?.getBoundingClientRect()
      if (!button) return []
      return [...document.querySelectorAll(".trip-home__row .plan-faces")].map((node) => {
        const face = node.getBoundingClientRect()
        return {
          overlapX: Math.min(face.right, button.right) - Math.max(face.left, button.left),
          overlapY: Math.min(face.bottom, button.bottom) - Math.max(face.top, button.top),
          gap: button.left - face.right,
        }
      })
    })
  const expectFacesClear = async (where: string) => {
    const rows = await faceClearance()
    expect(rows.length, where).toBeGreaterThan(0)
    for (const row of rows) {
      if (row.overlapY <= 0) continue
      expect(row.gap, where).toBeGreaterThanOrEqual(4)
      expect(row.overlapX, where).toBeLessThanOrEqual(0)
    }
  }
  const scrollBy = async (top: number | "end") => {
    await scroller.evaluate((element, target) => {
      const node = element as HTMLElement
      node.scrollTop = target === "end" ? node.scrollHeight : target
    }, top)
  }
  const rest = async (where: string) => {
    await scrollBy(0)
    await expect(page.locator("[data-trip-compact]"), where).toHaveCount(0)
    await band(where)
    await expectFacesClear(where)
  }
  await rest("34px inset at rest")
  await shoot("glass-edge-rest-light")
  await scrollBy(
    await scroller.evaluate((element) => {
      const node = element as HTMLElement
      return Math.min(node.scrollHeight * 0.45, node.scrollHeight - node.clientHeight)
    }),
  )
  await expect(page.locator("[data-trip-compact]")).toHaveAttribute("data-visible", "true")
  await expect(page.locator("[data-trip-compact]")).toHaveCSS("opacity", "1")
  await band("34px inset mid-scroll")
  await shoot("glass-edge-scroll-light")
  await scrollBy("end")
  await band("34px inset end")
  await expect(page.locator("[data-trip-compact]")).toHaveAttribute("data-visible", "true")
  await shoot("glass-edge-end-light")
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" })
  await expect(page.locator("html")).toHaveClass(/dark/)
  await rest("34px inset dark rest")
  await shoot("glass-edge-rest-dark")
  await scrollBy(
    await scroller.evaluate((element) => {
      const node = element as HTMLElement
      return Math.min(node.scrollHeight * 0.45, node.scrollHeight - node.clientHeight)
    }),
  )
  await expect(page.locator("[data-trip-compact]")).toHaveAttribute("data-visible", "true")
  await expect(page.locator("[data-trip-compact]")).toHaveCSS("opacity", "1")
  await band("34px inset dark mid-scroll")
  await shoot("glass-edge-scroll-dark")
  await scrollBy("end")
  await band("34px inset dark end")
  await shoot("glass-edge-end-dark")

  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "no-preference" })
    if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
    else await expect(page.locator("html")).not.toHaveClass(/dark/)
    for (const theme of ["", ...themes]) {
      const label = `${scheme} ${theme || "default"}`
      await scrollBy(
        await scroller.evaluate((element) => {
          const node = element as HTMLElement
          const mast = node.querySelector("[data-trip-mast]")
          const toolbar = node.querySelector("[data-trip-toolbar]")
          return (mast?.getBoundingClientRect().height ?? 0) + (toolbar?.getBoundingClientRect().height ?? 0) + 40
        }),
      )
      await expect(page.locator("[data-trip-compact]"), `${label} scrolled`).toHaveAttribute("data-visible", "true")
      await page.evaluate((name) => {
        if (name) document.documentElement.dataset.theme = name
        else delete document.documentElement.dataset.theme
      }, theme)
      await scrollBy(0)
      await expect(page.locator("[data-trip-compact]"), `${label} at rest after theme change`).toHaveCount(0)
    }
  }
  await page.evaluate(() => {
    delete document.documentElement.dataset.theme
  })
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" })

  if (browserName === "chromium") {
    const client = await page.context().newCDPSession(page)
    await client.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    })
    const reduced = await page.evaluate(() => {
      const glass = getComputedStyle(document.querySelector(".page-frame__column--add")!, "::after")
      return {
        filter: `${glass.backdropFilter} ${glass.getPropertyValue("-webkit-backdrop-filter")}`,
        image: glass.backgroundImage,
        mask: `${glass.maskImage} ${glass.getPropertyValue("-webkit-mask-image")}`,
        content: glass.content,
      }
    })
    expect(reduced.content).not.toBe("none")
    expect(reduced.filter).not.toMatch(/blur/)
    expect(reduced.image).toContain("gradient")
    expect(reduced.mask).not.toContain("gradient")
    await client.send("Emulation.setEmulatedMedia", { features: [] })
  }

  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  const month = await page.evaluate(() => {
    const column = document.querySelector(".page-frame__column--add")
    const scroller = document.querySelector("[data-trip-scroll]")
    if (!(column instanceof HTMLElement) || !(scroller instanceof HTMLElement)) return null
    const glass = getComputedStyle(column, "::after")
    return {
      content: glass.content,
      marginBottom: getComputedStyle(scroller).marginBottom,
    }
  })
  expect(month?.content).toBe("none")
  expect(Number.parseFloat(month?.marginBottom ?? "0")).toBeGreaterThan(56)

  await page.emulateMedia({ forcedColors: "active" })
  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  const forced = await page.evaluate(() => getComputedStyle(document.querySelector(".page-frame__column--add")!, "::after").content)
  expect(forced).toBe("none")
})
