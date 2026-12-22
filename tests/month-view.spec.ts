import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

async function pageOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function brokenWord(locator: { evaluate: <T>(fn: (element: HTMLElement) => T) => Promise<T> }) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    if (style.display === "none") return "hidden"
    if (style.overflowWrap === "anywhere" || style.wordBreak === "break-all" || style.wordBreak === "break-word") {
      return `style ${style.overflowWrap} ${style.wordBreak}`
    }
    const text = element.textContent ?? ""
    const node = element.firstChild
    if (!node || node.nodeType !== Node.TEXT_NODE) return "missing"
    const line = Number.parseFloat(style.lineHeight)
    if ((style.whiteSpace === "nowrap" || style.whiteSpace === "pre") && line > 0) {
      return element.getBoundingClientRect().height / line > 1.4 ? "wrapped" : ""
    }
    const range = document.createRange()
    let index = 0
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const start = text.indexOf(word, index)
      if (start < 0) return word
      range.setStart(node, start)
      range.setEnd(node, start + word.length)
      if (range.getClientRects().length > 1) return word
      index = start + word.length
    }
    return ""
  })
}

async function waitUntilInteractive(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function openMonth(page: Page, path = "/review?screen=month") {
  await page.goto(path, { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  await expect(page.getByRole("grid", { name: "November 2026" })).toBeVisible()
}

test("list and month switcher", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  const list = page.getByRole("button", { name: "List", exact: true })
  const month = page.getByRole("button", { name: "Month", exact: true })
  await expect(list).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()

  await month.focus()
  await month.press("Enter")
  await expect(month).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  await expect(page.getByRole("grid", { name: "November 2026" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "What's next" })).toHaveCount(0)

  await list.click()
  await expect(list).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()
  await expect(page.getByRole("grid", { name: "November 2026" })).toHaveCount(0)
})

test("previous and next month", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)
  await page.getByRole("button", { name: "Next month" }).click()
  await expect(page.getByRole("heading", { name: "December 2026" })).toBeVisible()
  await expect(page.getByRole("grid", { name: "December 2026" })).toBeVisible()
  await page.getByRole("button", { name: "Previous month" }).click()
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
})

test("a day opens its sheet and an empty day stays on month", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)

  const tripDay = page.getByRole("gridcell", { name: /Wednesday November 18/ })
  await expect(tripDay).toHaveAttribute("aria-current", "date")
  const before = await scrollTop(page)
  await tripDay.click()
  const day = page.getByRole("dialog", { name: /November 18/ })
  await expect(day).toBeVisible()
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
  await expectMonthOpen(page, "November 2026")
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(1)
  await expect(page.locator("#month-day-2026-11-18")).toHaveAttribute("aria-selected", "true")
  const plan = day.getByRole("button", { name: /TAP to Lisbon/ })
  await plan.click()
  const detail = page.getByRole("dialog", { name: "TAP to Lisbon" })
  await expect(detail.getByRole("button", { name: "Edit", exact: true })).toBeVisible()
  await detail.getByRole("button", { name: "Edit", exact: true }).click()
  const edit = page.getByRole("dialog").filter({ has: page.locator("#plan-title") })
  await expect(edit).toBeVisible()
  await expect(edit.locator("#plan-title")).toHaveValue("TAP to Lisbon")
  await page.keyboard.press("Escape")
  await expect(edit).toBeHidden()
  await expect(day).toBeVisible()
  await expect(plan).toBeFocused()
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")
  await expect(day).toBeHidden()
  await expect(tripDay).toBeFocused()

  await page.getByRole("gridcell", { name: /Monday November 2, no events/ }).click()
  const empty = page.getByRole("dialog", { name: /November 2/ })
  await expect(empty).toBeVisible()
  await expect(empty.getByText("Nothing on this day yet.")).toBeVisible()
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
  await expectMonthOpen(page, "November 2026")
})

test("arrow keys move between days", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)
  const start = page.getByRole("gridcell", { name: /Wednesday November 18/ })
  await start.focus()
  const focus = await start.evaluate((element) => {
    const style = getComputedStyle(element)
    return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
  })
  expect(focus.style).not.toBe("none")
  expect(focus.width).toBeGreaterThan(0)

  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("gridcell", { name: /Thursday November 19/ })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("gridcell", { name: /Thursday November 26/ })).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("gridcell", { name: /Wednesday November 25/ })).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await expect(page.getByRole("gridcell", { name: /Wednesday November 18/ })).toBeFocused()
})

test("phone month shows stay names, plan dots, and the selected day", async ({ page }) => {
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    await openMonth(page)
    const day = page.getByRole("gridcell", { name: "Wed 18, staying in Alfama, 4 plans" })
    await expect(day).toBeVisible()
    await expect(page.locator("#month-day-2026-11-18")).toHaveAttribute("aria-selected", "true")

    const column = page.locator('.month-day__chips[data-date="2026-11-18"]')
    await expect(column.locator(".month-chip:visible")).toHaveCount(0)
    await expect(column.locator(".month-squeeze:visible")).toHaveCount(0)
    await expect(column.locator(".month-dot")).toHaveCount(3)
    await expect(column.locator(".month-dots__more")).toHaveText("+1")
    await expect(column.locator(".month-squeeze__count")).toBeHidden()

    const bar = page.locator(".month-bar", { hasText: "Alfama" }).first()
    await expect(bar).toBeVisible()
    await expect(bar.locator(".month-bar__place")).toHaveText("Alfama")
    await expect(bar.locator(".month-bar__kind")).toBeHidden()
    const barBox = await bar.boundingBox()
    const dayBox = await day.boundingBox()
    expect(barBox?.width ?? 0).toBeGreaterThan((dayBox?.width ?? 0) * 1.5)
    expect(dayBox?.width ?? 0).toBeGreaterThanOrEqual(44)
    expect(dayBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    const barFit = await bar.locator(".month-bar__place").evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        size: Number.parseFloat(style.fontSize),
        weight: Number.parseFloat(style.fontWeight),
        fits: element.scrollWidth <= element.clientWidth + 1,
        text: element.textContent,
      }
    })
    expect(barFit.size).toBeGreaterThanOrEqual(12)
    expect(barFit.size).toBeLessThanOrEqual(13.5)
    expect(barFit.weight).toBeGreaterThanOrEqual(600)
    expect(barFit.text).toBe("Alfama")
    expect(barFit.fits).toBe(true)
    const accent = await bar.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        left: Number.parseFloat(style.borderLeftWidth),
        radius: Number.parseFloat(style.borderTopRightRadius),
      }
    })
    expect(accent.left).toBeGreaterThanOrEqual(3)
    const continued = page.locator('.month-bar[data-continues-before="true"]').first()
    const continuedPaint = await continued.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        left: Number.parseFloat(style.borderLeftWidth),
        radius: Number.parseFloat(style.borderTopLeftRadius),
      }
    })
    expect(continuedPaint.left).toBe(0)
    expect(continuedPaint.radius).toBe(0)
    const trip = page.locator('.month-bg[data-trip="true"]').first()
    const tripPaint = await trip.evaluate((element) => {
      const style = getComputedStyle(element)
      return { image: style.backgroundImage, shadow: style.boxShadow }
    })
    expect(tripPaint.image).toBe("none")
    expect(tripPaint.shadow).toBe("none")
    const cells = await page.evaluate(() => {
      function luminance(color: string) {
        const canvas = document.createElement("canvas")
        const context = canvas.getContext("2d")
        if (!context) return 0
        context.fillStyle = "#000"
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data
        const channel = (value: number) => {
          const scaled = value / 255
          return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
      }
      const trip = document.querySelector('.month-bg[data-trip="true"]')
      const off = document.querySelector('.month-bg[data-trip="false"][data-outside="false"]')
      if (!(trip instanceof HTMLElement) || !(off instanceof HTMLElement)) return null
      return {
        trip: luminance(getComputedStyle(trip).backgroundColor),
        off: luminance(getComputedStyle(off).backgroundColor),
      }
    })
    expect(cells).not.toBeNull()
    expect(cells!.trip).toBeGreaterThan(cells!.off)
    const agenda = page.locator("[data-phone-day='2026-11-18']")
    await expect(agenda).toBeVisible()
    await expect(agenda.getByRole("button", { name: /TAP to Lisbon/ })).toBeVisible()
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await openMonth(page)
  const start = page.getByRole("gridcell", { name: "Wed 18, staying in Alfama, 4 plans" })
  await start.focus()
  const focus = await start.evaluate((element) => {
    const style = getComputedStyle(element)
    return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
  })
  expect(focus.style).not.toBe("none")
  expect(focus.width).toBeGreaterThan(0)
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("gridcell", { name: "Thu 19, staying in Alfama, 1 plan" })).toBeFocused()
  await page.getByRole("gridcell", { name: "Thu 19, staying in Alfama, 1 plan" }).click()
  const picked = page.locator("[data-phone-day='2026-11-19']")
  await expect(picked).toBeVisible()
  await expect(picked.getByRole("heading", { name: /November 19/ })).toBeFocused()
  await expect(picked.getByRole("button", { name: /Time Out Market/ })).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")

  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)
  const desktopDay = page.locator('.month-day__chips[data-date="2026-11-18"]')
  await expect(desktopDay.locator(".month-chip", { hasText: "TAP to Lisbon" })).toBeVisible()
  await expect(desktopDay.locator(".month-chip", { hasText: "Flight" })).toBeVisible()
  await expect(desktopDay.locator(".month-chip", { hasText: "Dinner" })).toContainText("Activity")
  await expect(desktopDay.locator(".month-chip")).toHaveCount(4)
  await expect(desktopDay.locator(".month-more")).toBeHidden()
  await expect(page.locator(".month-bar", { hasText: "Alfama apartment" })).toHaveCount(2)
  await expect(page.locator(".month-bar__kind").first()).toBeVisible()
  await expect(page.locator(".month-phone-day")).toBeHidden()
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
})

test("month view stays readable at large text and 200% zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  await expect(page.locator(".month-agenda")).toBeVisible()
  const agendaTitle = page.locator(".month-agenda__title", { hasText: "Alfama apartment" }).first()
  await expect(agendaTitle).toBeVisible()
  const agendaText = await agendaTitle.evaluate((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return { whiteSpace: style.whiteSpace, text: element.textContent, right: box.right, width: box.width }
  })
  expect(agendaText.whiteSpace).not.toBe("nowrap")
  expect(agendaText.text).toBe("Alfama apartment")
  expect(agendaText.right).toBeLessThanOrEqual(320)
  expect(await brokenWord(agendaTitle)).toBe("")
  const agendaSize = await agendaTitle.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
  expect(agendaSize).toBeGreaterThanOrEqual(14)
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  const phoneTitle = page.locator(".month-agenda__title", { hasText: "TAP to Lisbon" }).first()
  await expect(page.locator(".month-agenda")).toBeVisible()
  await expect(phoneTitle).toBeVisible()
  const phoneText = await phoneTitle.evaluate((element) => getComputedStyle(element).whiteSpace)
  expect(phoneText).not.toBe("nowrap")
  expect(await brokenWord(phoneTitle)).toBe("")
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)

  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2"
  })
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)

  await page.goto("/review?screen=month", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  const zoomedAgenda = page.locator(".month-agenda__title", { hasText: "Alfama apartment" }).first()
  const zoomedBar = page.locator(".month-bar", { hasText: "Alfama apartment" }).first()
  if (await page.locator(".month-agenda").isVisible()) {
    await expect(zoomedAgenda).toBeVisible()
  } else {
    await expect(zoomedBar).toBeVisible()
  }
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
})

test("month view keeps contrast in light, dark, and each theme pack", async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  const themes = [
    { path: "/review?screen=month", scheme: "light" as const },
    { path: "/review?screen=month", scheme: "dark" as const },
    { path: "/review?screen=month&theme=golden-hour", scheme: "light" as const },
    { path: "/review?screen=month&theme=golden-hour", scheme: "dark" as const },
    { path: "/review?screen=month&theme=dusk-rose", scheme: "light" as const },
    { path: "/review?screen=month&theme=dusk-rose", scheme: "dark" as const },
    { path: "/review?screen=month&theme=coastal-infra", scheme: "light" as const },
    { path: "/review?screen=month&theme=coastal-infra", scheme: "dark" as const },
    { path: "/review?screen=month&theme=sage-coast", scheme: "light" as const },
    { path: "/review?screen=month&theme=sage-coast", scheme: "dark" as const },
  ]
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.scheme })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openMonth(page, theme.path)
    if (theme.scheme === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
    }
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 800 })
      const sample = await page.evaluate(() => {
      function rgb(color: string) {
        const canvas = document.createElement("canvas")
        const context = canvas.getContext("2d")
        if (!context) return [0, 0, 0]
        context.fillStyle = "#000"
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      function luminance(channels: number[]) {
        const channel = (value: number) => {
          const scaled = value / 255
          return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * channel(channels[0]) + 0.7152 * channel(channels[1]) + 0.0722 * channel(channels[2])
      }
      function contrast(foreground: string, background: string) {
        const lighter = Math.max(luminance(rgb(foreground)), luminance(rgb(background)))
        const darker = Math.min(luminance(rgb(foreground)), luminance(rgb(background)))
        return (lighter + 0.05) / (darker + 0.05)
      }
      const fill = document.querySelector('.month-bg[data-trip="true"]')
      const offFill = document.querySelector('.month-bg[data-trip="false"][data-outside="false"]')
      const date = document.querySelector(".month-day__date")
      const tripDate = document.querySelector('.month-day__num[data-trip="true"] .month-day__date:not([data-selected="true"]):not([data-today="true"])')
      const offDate = document.querySelector('.month-day__num[data-trip="false"][data-outside="false"] .month-day__date')
      const chip = document.querySelector(".month-chip")
      const title = document.querySelector(".month-chip__title")
      const bar = document.querySelector(".month-bar")
      const dot = chip?.querySelector(".month-chip__dot")
      const more = document.querySelector(".month-more")
      if (!(fill instanceof HTMLElement) || !(offFill instanceof HTMLElement) || !(date instanceof HTMLElement) || !(tripDate instanceof HTMLElement) || !(offDate instanceof HTMLElement) || !(chip instanceof HTMLElement) || !(title instanceof HTMLElement) || !(bar instanceof HTMLElement)) {
        return null
      }
      const fillStyle = getComputedStyle(fill)
      const dateStyle = getComputedStyle(date)
      const chipStyle = getComputedStyle(chip)
      const titleStyle = getComputedStyle(title)
      const barStyle = getComputedStyle(bar)
      const dotStyle = dot instanceof HTMLElement ? getComputedStyle(dot) : null
      const moreStyle = more instanceof HTMLElement ? getComputedStyle(more) : null
      return {
        dateOnFill: contrast(dateStyle.color, fillStyle.backgroundColor),
        tripDate: contrast(getComputedStyle(tripDate).color, fillStyle.backgroundColor),
        offDate: contrast(getComputedStyle(offDate).color, getComputedStyle(offFill).backgroundColor),
        offLuminance: luminance(rgb(getComputedStyle(offFill).backgroundColor)),
        chip: contrast(chipStyle.color, chipStyle.backgroundColor),
        bar: contrast(barStyle.color, barStyle.backgroundColor),
        dot: dotStyle && dotStyle.display !== "none" ? contrast(dotStyle.backgroundColor, chipStyle.backgroundColor) : null,
        more: moreStyle && moreStyle.display !== "none" ? contrast(moreStyle.color, fillStyle.backgroundColor) : null,
        fillLuminance: luminance(rgb(fillStyle.backgroundColor)),
        titleSize: Number.parseFloat(titleStyle.fontSize),
        titleSpace: titleStyle.whiteSpace,
        chipWrap: chipStyle.flexWrap,
        rail: Number.parseFloat(chipStyle.borderLeftWidth) >= 3 ? contrast(chipStyle.borderLeftColor, chipStyle.backgroundColor) : null,
        shortSpace: (() => {
          const labels = [...chip.querySelectorAll(".month-chip__short, .month-chip__route")].filter(
            (node): node is HTMLElement => node instanceof HTMLElement && getComputedStyle(node).display !== "none",
          )
          return labels[0] ? getComputedStyle(labels[0]).whiteSpace : null
        })(),
        shortWrap: (() => {
          const labels = [...chip.querySelectorAll(".month-chip__short, .month-chip__route")].filter(
            (node): node is HTMLElement => node instanceof HTMLElement && getComputedStyle(node).display !== "none",
          )
          return labels[0] ? getComputedStyle(labels[0]).overflowWrap : null
        })(),
      }
    })
    expect(sample, `${theme.path} ${width}`).not.toBeNull()
    expect(sample!.dateOnFill, `${theme.path} ${theme.scheme}`).toBeGreaterThanOrEqual(4.5)
    expect(sample!.tripDate, `${theme.path} ${theme.scheme}`).toBeGreaterThanOrEqual(4.5)
    expect(sample!.offDate, `${theme.path} ${theme.scheme}`).toBeGreaterThanOrEqual(4.5)
    if (width === 390) expect(sample!.fillLuminance, `${theme.path} ${theme.scheme}`).toBeGreaterThan(sample!.offLuminance)
    expect(sample!.chip, theme.path).toBeGreaterThanOrEqual(4.5)
    expect(sample!.bar, theme.path).toBeGreaterThanOrEqual(4.5)
    if (sample!.dot != null) expect(sample!.dot, theme.path).toBeGreaterThanOrEqual(3)
    if (sample!.rail != null) expect(sample!.rail, theme.path).toBeGreaterThanOrEqual(3)
    if (sample!.more != null) expect(sample!.more, theme.path).toBeGreaterThanOrEqual(4.5)
    expect(sample!.titleSize, theme.path).toBeGreaterThanOrEqual(14)
    expect(sample!.chipWrap, theme.path).toBe("nowrap")
    if (width === 1280) expect(sample!.titleSpace, theme.path).toBe("nowrap")
    if (sample!.shortSpace != null) {
      expect(sample!.shortSpace, theme.path).toBe("nowrap")
      expect(sample!.shortWrap, theme.path).not.toBe("anywhere")
    }
      if (theme.scheme === "light") {
        expect(sample!.fillLuminance, theme.path).toBeGreaterThan(0.75)
      }
    }
    if (testInfo.project.name === "firefox") continue
    await page.setViewportSize({ width: 390, height: 844 })
    const phoneResults = await new AxeBuilder({ page }).include("[data-month-view]").analyze()
    expect(phoneResults.violations, `${theme.path} 390`).toEqual([])
    await page.setViewportSize({ width: 1280, height: 800 })
    const desktopResults = await new AxeBuilder({ page }).include("[data-month-view]").analyze()
    expect(desktopResults.violations, `${theme.path} 1280`).toEqual([])
  }
})

test("home, end, and page keys move through the month", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Key map runs once on Chromium")
  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)
  const start = page.getByRole("gridcell", { name: /Wednesday November 18/ })
  await start.focus()
  await page.keyboard.press("PageDown")
  await expect(page.getByRole("heading", { name: "December 2026" })).toBeVisible()
  await expect(page.getByRole("gridcell", { name: /Friday December 18/ })).toBeFocused()
  await page.keyboard.press("PageUp")
  await expect(page.getByRole("gridcell", { name: /Wednesday November 18/ })).toBeFocused()
  await page.keyboard.press("Home")
  await expect(page.getByRole("gridcell", { name: /Sunday November 15/ })).toBeFocused()
  await page.keyboard.press("End")
  await expect(page.getByRole("gridcell", { name: /Saturday November 21/ })).toBeFocused()
  await page.keyboard.press("Control+Home")
  await expect(page.getByRole("gridcell", { name: /Sunday November 1, no events/ })).toBeFocused()
  await page.keyboard.press("Control+End")
  await expect(page.getByRole("gridcell", { name: /Monday November 30/ })).toBeFocused()
})

test("the month grid fills the width without horizontal overflow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Width matrix runs once on Chromium")
  for (const width of [320, 390, 768, 1280, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    await openMonth(page)
    expect(await pageOverflow(page), `overflow at ${width}`).toBeLessThanOrEqual(1)
    const grid = page.locator(".month-grid")
    await expect(grid).toBeVisible()
    const gridBox = await grid.boundingBox()
    const viewBox = await page.locator(".month-view").boundingBox()
    expect(gridBox?.width ?? 0).toBeGreaterThan((viewBox?.width ?? 1) * 0.85)
    if (width >= 768 && width <= 1920) {
      expect(gridBox?.width ?? 0).toBeGreaterThan(width * 0.75)
    }
    if (width >= 1280) {
      expect(gridBox?.height ?? 0).toBeGreaterThan(420)
    }
    if (width === 2560) {
      expect(gridBox?.width ?? 0).toBeGreaterThan(1400)
      expect(gridBox?.width ?? 0).toBeLessThan(2000)
      const left = gridBox?.x ?? 0
      const right = width - ((gridBox?.x ?? 0) + (gridBox?.width ?? 0))
      expect(Math.abs(left - right)).toBeLessThan(48)
    }
  }
})

test("a multi-day stay is one bar that wraps at the week", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto("/review?screen=vietnam", { waitUntil: "domcontentloaded" })
    await waitUntilInteractive(page)
    await expect(page.getByRole("heading", { name: "June 2027" })).toBeVisible()
    const bars = page.locator(".month-bar", { hasText: "Old Quarter apartment" })
    await expect(bars).toHaveCount(2)
    const first = await bars.nth(0).boundingBox()
    const fridayName = width === 390 ? /Fri 11, staying in Hanoi/ : /Friday June 11/
    const friday = await page.getByRole("gridcell", { name: fridayName }).boundingBox()
    expect(first?.width ?? 0).toBeGreaterThan((friday?.width ?? 0) * 1.5)
    const flight = page.locator(".month-chip:visible", { hasText: "SFO to HAN" })
    if (width === 1440) {
      await expect(flight).toBeVisible()
      await expect(flight).toContainText("Flight")
      await expect(flight).toContainText("SFO to HAN")
    } else {
      const column = page.locator('.month-day__chips[data-date="2027-06-11"]')
      await expect(column.locator(".month-chip:visible")).toHaveCount(0)
      await expect(column.locator(".month-dot").first()).toBeVisible()
      const day = page.getByRole("gridcell", { name: /Fri 11, staying in Hanoi/ })
      await expect(day).toBeVisible()
      await day.click()
      const agenda = page.locator("[data-phone-day='2027-06-11']")
      await expect(agenda.getByText("SFO to HAN")).toBeVisible()
      await expect(page.getByRole("dialog")).toHaveCount(0)
    }
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
  }
})

test("a column too narrow for three letters shows a count instead of a fragment", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const install = () => {
      if (document.getElementById("chip-test-size")) return
      const style = document.createElement("style")
      style.id = "chip-test-size"
      style.textContent = ".month-chip { font-size: 28px !important; letter-spacing: 0.3em !important; }"
      ;(document.head ?? document.documentElement).appendChild(style)
    }
    if (document.head) install()
    document.addEventListener("DOMContentLoaded", install)
  })
  await openMonth(page)
  const column = page.locator('.month-day__chips[data-date="2026-11-18"]')
  await expect(column.locator(".month-dot")).toHaveCount(3)
  await expect(column.locator(".month-dots__more")).toHaveText("+1")
  await expect(column.locator(".month-chip:visible")).toHaveCount(0)
  const day = page.getByRole("gridcell", { name: "Wed 18, staying in Alfama, 4 plans" })
  await expect(day).toBeVisible()
  const dot = column.locator(".month-dot").first()
  const rail = await dot.evaluate((element) => {
    const mark = getComputedStyle(element)
    const plate = getComputedStyle(element.parentElement ?? element)
    return { mark: mark.backgroundColor, plate: plate.backgroundColor, height: element.getBoundingClientRect().height }
  })
  expect(rail.mark).not.toBe(rail.plate)
  expect(rail.height).toBeGreaterThanOrEqual(3)
  await expect(page.locator(".month-bar__place", { hasText: "Alfama" }).first()).toBeVisible()
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
})

async function scrollTop(page: Page) {
  return page.locator("[data-trip-scroll]").evaluate((element) => (element instanceof HTMLElement ? element.scrollTop : 0))
}

function monthToggle(page: Page) {
  return page.locator('[aria-label="Calendar view"] button').filter({ hasText: /^Month$/ }).first()
}

async function expectMonthOpen(page: Page, name: string) {
  await expect(page.locator("#month-view-title")).toHaveText(name)
  const box = await page.locator(".month-grid").boundingBox()
  expect(box?.width ?? 0).toBeGreaterThan(100)
  expect(box?.height ?? 0).toBeGreaterThan(100)
}

test("tapping a month day or chip opens that day and keeps month", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.emulateMedia({ reducedMotion: width === 390 ? "reduce" : "no-preference" })
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await openMonth(page)
    const dayName = width === 390 ? "Sat 21, staying in Alfama" : /Saturday November 21/
    const day = page.getByRole("gridcell", { name: dayName })
    const before = await scrollTop(page)
    const box = await day.boundingBox()
    expect(box).not.toBeNull()
    await page.mouse.click(box!.x + box!.width / 2, box!.y + 8)
    if (width === 390) {
      const agenda = page.locator("[data-phone-day='2026-11-21']")
      await expect(agenda).toBeVisible()
      await expect(agenda.getByRole("heading", { name: /November 21/ })).toBeFocused()
      await expect(page.getByRole("dialog")).toHaveCount(0)
      await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
      await expectMonthOpen(page, "November 2026")
      expect((await scrollTop(page)) + 1).toBeGreaterThanOrEqual(before)
      await expect(page.locator("#month-day-2026-11-21")).toHaveAttribute("aria-selected", "true")
    } else {
      const sheet = page.getByRole("dialog", { name: /November 21/ })
      await expect(sheet).toBeVisible()
      await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
      await expectMonthOpen(page, "November 2026")
      expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(1)
      await expect(page.locator("#month-day-2026-11-21")).toHaveAttribute("aria-selected", "true")
      await page.keyboard.press("Escape")
      await expect(sheet).toBeHidden()
      await page.locator("[data-slot=dialog-overlay]").waitFor({ state: "detached" })
      await expect(day).toBeFocused()
    }

    const beforeChip = await scrollTop(page)
    const chip = width === 390
      ? page.locator('[data-date="2026-11-19"] .month-dot').first()
      : page.locator('[data-date="2026-11-19"] .month-chip[data-plan]').first()
    const chipBox = await chip.boundingBox()
    expect(chipBox).not.toBeNull()
    await page.mouse.click(chipBox!.x + chipBox!.width / 2, chipBox!.y + chipBox!.height / 2)
    if (width === 390) {
      await expect(page.locator("[data-phone-day='2026-11-19']")).toBeVisible()
      await expect(page.getByRole("dialog")).toHaveCount(0)
      await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
      await expectMonthOpen(page, "November 2026")
    } else {
      const chipSheet = page.getByRole("dialog", { name: /November 19/ })
      await expect(chipSheet).toBeVisible()
      await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
      await expectMonthOpen(page, "November 2026")
      expect(Math.abs((await scrollTop(page)) - beforeChip)).toBeLessThanOrEqual(1)
      await page.keyboard.press("Escape")
    }
  }

  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })
  await openMonth(page)
  const before = await scrollTop(page)
  const chip = page.locator('[data-date="2026-11-19"] .month-dot').first()
  const chipBox = await chip.boundingBox()
  expect(chipBox).not.toBeNull()
  await page.mouse.click(chipBox!.x + chipBox!.width / 2, chipBox!.y + chipBox!.height / 2)
  const agenda = page.locator("[data-phone-day='2026-11-19']")
  await expect(agenda).toBeVisible()
  await expect(agenda.getByRole("button", { name: /Time Out Market/ })).toBeVisible()
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
  expect((await scrollTop(page)) + 1).toBeGreaterThanOrEqual(before)
  await expect(page.getByRole("dialog")).toHaveCount(0)

  await openMonth(page)
  const emptyCell = page.getByRole("gridcell", { name: "Mon 2, no plans" })
  await emptyCell.focus()
  await page.keyboard.press("Enter")
  const empty = page.locator("[data-phone-day='2026-11-02']")
  await expect(empty).toBeVisible()
  await expect(empty.getByText("Nothing on this day yet.")).toBeVisible()
  await expect(empty.getByRole("heading", { name: /November 2/ })).toBeFocused()
})

test("text spacing does not overflow the month", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Text spacing runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const style = document.createElement("style")
    style.textContent = `
      * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
      p { margin-bottom: 2em !important; }
    `
    document.head.appendChild(style)
  })
  await openMonth(page)
  await expect(page.getByRole("heading", { name: "November 2026" })).toBeVisible()
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
})

test("add uses the day in view, and add from the sheet uses that day", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=vietnam", { waitUntil: "domcontentloaded" })
  await waitUntilInteractive(page)
  await expect(page.getByRole("heading", { name: "June 2027" })).toBeVisible()
  await page.getByRole("button", { name: "Add to the trip" }).click()
  const add = page.getByRole("dialog").filter({ has: page.locator("#plan-start") })
  await expect(add.locator("#plan-start")).toHaveValue("2027-06-01")
  await page.keyboard.press("Escape")

  const day = page.getByRole("gridcell", { name: "Mon 21, no plans" })
  await day.click()
  const agenda = page.locator("[data-phone-day='2027-06-21']")
  await expect(agenda).toBeVisible()
  await expect(monthToggle(page)).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Add to the trip" }).click()
  const fromDay = page.getByRole("dialog").filter({ has: page.locator("#plan-start") })
  await expect(fromDay.locator("#plan-start")).toHaveValue("2027-06-21")
  await page.keyboard.press("Escape")
  await expect(agenda).toBeVisible()
  await expectMonthOpen(page, "June 2027")
})

test("the day sheet stays on screen at 320 and at 200% text", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Sheet fit runs once on Chromium")
  await page.setViewportSize({ width: 1280, height: 800 })
  await openMonth(page)
  await page.getByRole("gridcell", { name: /Wednesday November 18/ }).click()
  const openSheet = page.getByRole("dialog", { name: /November 18/ })
  await expect(openSheet).toBeVisible()
  const results = await new AxeBuilder({ page }).include("[role=dialog]").analyze()
  expect(results.violations).toEqual([])
  await page.keyboard.press("Escape")

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    await openMonth(page)
    await page.getByRole("gridcell", { name: "Wed 18, staying in Alfama, 4 plans" }).click()
    const agenda = page.locator("[data-phone-day='2026-11-18']")
    await expect(agenda).toBeVisible()
    await expect(agenda.getByText("Check-in")).toBeVisible()
    const row = agenda.getByRole("button", { name: /TAP to Lisbon/ })
    const rowBox = await row.boundingBox()
    expect(rowBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
    await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
    await expect(page.locator(".month-agenda")).toBeVisible()
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
    await page.keyboard.press("Escape")
  }
})

test("month view does not animate when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openMonth(page)
  const motion = await page.locator("[data-month-view]").evaluate((element) => {
    const style = getComputedStyle(element)
    return { name: style.animationName, duration: style.animationDuration }
  })
  expect(motion.name === "none" || motion.duration === "0s" || motion.duration.startsWith("0.01")).toBe(true)
})
