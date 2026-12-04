import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const themes = [
  { theme: "", scheme: "light" as const },
  { theme: "", scheme: "dark" as const },
  { theme: "golden-hour", scheme: "light" as const },
  { theme: "dusk-rose", scheme: "light" as const },
  { theme: "coastal-infra", scheme: "light" as const },
  { theme: "sage-coast", scheme: "light" as const },
]

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function applyTheme(page: Page, theme: string, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme })
  await page.evaluate((name) => {
    if (name) document.documentElement.dataset.theme = name
    else delete document.documentElement.dataset.theme
  }, theme)
  if (scheme === "dark") {
    await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
  }
}

test("a phone shows the day under a short shared header", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Phone header runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)

  const stack = await page.evaluate(() => {
    const cover = document.querySelector(".trip-cover")?.getBoundingClientRect()
    const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect()
    const nights = document.querySelector(".trip-list .trip-nights")?.getBoundingClientRect()
    const today = document.querySelector("[data-today-screen]")?.getBoundingClientRect()
    const headerBottom = (cover?.bottom ?? 0) > (toolbar?.bottom ?? 0) ? (cover?.bottom ?? 0) : (toolbar?.bottom ?? 0)
    return {
      header: Math.round((cover?.height ?? 0) + (toolbar?.height ?? 0)),
      headerBottom: Math.round(headerBottom),
      nightsTop: Math.round(nights?.y ?? 9999),
      todayTop: Math.round(today?.y ?? 9999),
      nightsInHeader: document.querySelector("[data-trip-toolbar] .trip-nights, [data-trip-mast] .trip-nights") != null,
    }
  })
  expect(stack.header).toBeLessThan(252)
  expect(stack.nightsInHeader).toBe(false)
  expect(stack.nightsTop).toBeGreaterThan(stack.headerBottom - 2)
  expect(stack.todayTop).toBeGreaterThan(stack.nightsTop)

  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  const full = await page.evaluate(() => {
    const day = document.querySelector(".story-chapter__date")?.getBoundingClientRect()
    const home = document.querySelector("[data-trip-home]")?.getBoundingClientRect()
    const nights = document.querySelector(".trip-list .trip-nights")?.getBoundingClientRect()
    return {
      dayTop: Math.round(day?.y ?? 9999),
      homeTop: Math.round(home?.y ?? 0),
      nightsTop: Math.round(nights?.y ?? 9999),
    }
  })
  expect(full.homeTop).toBeLessThan(full.nightsTop)
  expect(full.nightsTop).toBeLessThan(full.dayTop)
  expect(full.homeTop).toBeGreaterThan(40)
  expect(full.homeTop).toBeLessThan(520)

  const listCover = await page.locator(".trip-cover").boundingBox()
  const listBar = await page.locator("[data-trip-toolbar]").boundingBox()
  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("grid", { name: /2026/ })).toBeVisible()
  const monthCover = await page.locator(".trip-cover").boundingBox()
  const monthBar = await page.locator("[data-trip-toolbar]").boundingBox()
  expect(monthCover).toEqual(listCover)
  expect(monthBar).toEqual(listBar)

  await page.getByRole("button", { name: "List", exact: true }).click()
  await page.getByRole("button", { name: "Mom, show their plans" }).click()
  await expect(page.getByText("Mom's plans ·")).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)
})

test("plan essentials fit in the phone dialog without scrolling", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Dialog fit runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })

  async function essentials(path: string, dateLabel: string) {
    await page.goto(path, { waitUntil: "domcontentloaded" })
    await ready(page)
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    const fit = await dialog.evaluate((node, label) => {
      const root = node as HTMLElement
      const scroller = root.querySelector(".overflow-y-auto")
      const box = root.getBoundingClientRect()
      function inside(selector: string) {
        const field = selector.startsWith("#")
          ? root.querySelector(selector)
          : [...root.querySelectorAll("label, p, button")].find((element) => element.textContent?.trim() === selector)
        if (!(field instanceof HTMLElement)) return false
        const rect = field.getBoundingClientRect()
        return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1 && rect.height > 0
      }
      return {
        scroll: scroller instanceof HTMLElement ? scroller.scrollTop : 0,
        title: inside("#plan-title"),
        date: inside(label),
        who: inside("Who's in"),
        save: inside("Add activity") || inside("Add flight") || [...root.querySelectorAll("button")].some((button) => {
          const rect = button.getBoundingClientRect()
          return button.getAttribute("type") === "submit" && rect.bottom <= box.bottom + 1 && rect.top >= box.top
        }),
      }
    }, dateLabel)
    expect(fit.scroll).toBe(0)
    expect(fit.title).toBe(true)
    expect(fit.date).toBe(true)
    expect(fit.who).toBe(true)
    expect(fit.save).toBe(true)
  }

  await essentials("/review?screen=add", "Date")
  await page.goto("/review?screen=add", { waitUntil: "domcontentloaded" })
  await ready(page)
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("radio", { name: "Travel" }).click()
  await expect(dialog.getByRole("radio", { name: "Flight" })).toBeVisible()
  await expect(dialog.getByLabel("From")).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Details" })).toBeVisible()
  const travel = await dialog.evaluate((node) => {
    const root = node as HTMLElement
    const scroller = root.querySelector(".overflow-y-auto")
    if (scroller instanceof HTMLElement) scroller.scrollTop = 0
    const box = root.getBoundingClientRect()
    function seen(name: string) {
      const labeled = [...root.querySelectorAll("label, p, button")].find((element) => element.textContent?.trim() === name)
      if (!(labeled instanceof HTMLElement)) return false
      const rect = (labeled instanceof HTMLLabelElement ? labeled.parentElement ?? labeled : labeled).getBoundingClientRect()
      return rect.bottom <= box.bottom + 1 && rect.top >= box.top - 1
    }
    return {
      scroll: scroller instanceof HTMLElement ? scroller.scrollTop : 0,
      from: seen("From"),
      depart: seen("Depart"),
      who: seen("Who's in"),
    }
  })
  expect(travel.scroll).toBe(0)
  expect(travel.from).toBe(true)
  expect(travel.depart).toBe(true)
  expect(travel.who).toBe(true)

  await dialog.getByRole("button", { name: "Details" }).click()
  await expect(dialog.getByLabel("Notes")).toBeVisible()
  await page.keyboard.press("Tab")
  await expect(page.locator("[role=dialog] :focus")).toBeVisible()
  const trapped = await page.evaluate(() => document.activeElement?.closest("[role=dialog]") != null)
  expect(trapped).toBe(true)
})

test("the signed-out landing is high contrast and filled in", async ({ page }, testInfo) => {
  for (const width of [390, 1440]) {
    const height = width === 390 ? 844 : 900
    await page.setViewportSize({ width, height })
    await page.goto("/", { waitUntil: "domcontentloaded" })
    const heading = page.getByRole("heading", { name: "The trip, in one place." })
    const google = page.getByRole("button", { name: "Sign in with Google" }).first()
    await expect(heading).toBeVisible()
    await expect(google).toBeVisible()
    const cta = await google.boundingBox()
    expect(cta).not.toBeNull()
    expect(cta!.y).toBeGreaterThanOrEqual(0)
    expect(cta!.y + cta!.height).toBeLessThanOrEqual(height + 1)
    expect(cta!.height).toBeGreaterThanOrEqual(44)
    await google.evaluate((element) => {
      if (element instanceof HTMLElement) element.focus({ focusVisible: true })
    })
    const ring = await google.evaluate((element) => {
      const style = getComputedStyle(element)
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
    })
    expect(ring.style).not.toBe("none")
    expect(ring.width).toBeGreaterThan(0)

    await expect(page.locator(".landing-hero video")).toHaveCount(0)
    await expect(page.getByRole("button", { name: /^(Pause|Play)$/ })).toHaveCount(0)
    await expect(page.locator(".landing-hero .landing-hills")).toHaveCount(1)
    const lines = await heading.locator(".landing-hero__line").evaluateAll((nodes) => {
      const tops = nodes.map((node) => Math.round(node.getBoundingClientRect().top))
      return new Set(tops).size
    })
    expect(lines).toBe(width === 390 ? 2 : 1)
    const sun = await page.locator(".landing-sun").evaluate((element) => {
      const style = getComputedStyle(element)
      return { width: Number.parseFloat(style.borderTopWidth), color: style.borderTopColor }
    })
    expect(sun.width).toBeGreaterThan(0)
    expect(sun.color).not.toBe("rgba(0, 0, 0, 0)")
    const signIn = page.getByRole("button", { name: "Sign in", exact: true })
    await expect(signIn).toBeVisible()
    const signBox = await signIn.boundingBox()
    expect(signBox?.height ?? 0).toBeGreaterThanOrEqual(44)

    const board = page.locator(".landing-board")
    await board.scrollIntoViewIfNeeded()
    await expect(board).toContainText("Vietnam '27")
    await expect(board).toContainText("Alex is handling this")
    await expect(board).toContainText("Hoi An house")
    await expect(page.locator(".landing-dock .tile").first()).toBeVisible()
    await expect(page.locator(".landing-place")).toHaveCount(0)
    await expect(page.getByRole("article", { name: "The same hills." })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Start the trip together." })).toBeVisible()
    const ground = await page.locator(".landing-ground").evaluate((element) => getComputedStyle(element).backgroundColor)
    const paper = await page.locator(".landing").evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(ground).not.toBe(paper)
    const straddle = await page.evaluate(() => {
      const tile = document.querySelector(".landing-dock .tile")
      const band = document.querySelector(".landing-ground")
      if (!(tile instanceof HTMLElement) || !(band instanceof HTMLElement)) return 0
      return band.getBoundingClientRect().top - tile.getBoundingClientRect().top
    })
    expect(straddle).toBeGreaterThan(8)
    const stay = page.getByRole("article", { name: "Hoi An house" })
    await expect(stay).toHaveAttribute("data-rail", "stay")
    const open = stay.getByRole("link", { name: /Open/ })
    await expect(open).toHaveAttribute("href", "https://www.airbnb.com")
    await expect(open).toContainText("airbnb.com")
    const openBox = await open.boundingBox()
    expect(openBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    await expect(page.locator(".landing-faces")).toHaveCount(2)
    const photo = await stay.locator(".landing-photo").boundingBox()
    expect(photo).not.toBeNull()
    expect(photo!.width).toBeGreaterThan(photo!.height)
    const stayBox = await stay.boundingBox()
    expect(Math.abs((photo?.width ?? 0) - ((stayBox?.width ?? 0) - 24))).toBeLessThan(48)
    await expect(stay.locator(".landing-hills")).toHaveCount(1)
    const hills = await page.evaluate(() => {
      const button = document.querySelector(".landing-hero .landing-primary")
      const hill = document.querySelector(".landing-hero__hills")
      const tile = document.querySelector(".landing-dock .tile")
      if (!(button instanceof Element) || !(hill instanceof Element) || !(tile instanceof Element)) return null
      const buttonBox = button.getBoundingClientRect()
      const hillBox = hill.getBoundingClientRect()
      const tileBox = tile.getBoundingClientRect()
      return {
        height: hillBox.height,
        underButton: hillBox.top - buttonBox.bottom,
        aboveTile: tileBox.top - hillBox.top,
      }
    })
    expect(hills?.height ?? 0).toBeGreaterThan(140)
    expect(hills?.underButton ?? 99).toBeLessThan(40)
    expect(hills?.aboveTile ?? 0).toBeGreaterThan(80)
    const chip = await page.locator(".landing-rows li").first().evaluate((element) => {
      const style = getComputedStyle(element)
      return { width: Number.parseFloat(style.borderTopWidth), style: style.borderTopStyle }
    })
    expect(chip.style).toBe("solid")
    expect(chip.width).toBeGreaterThan(0)
    const paperColor = await page.locator(".landing").evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(paperColor).toBe("rgb(245, 244, 239)")
    const tone = await page.locator(".landing-rest .landing-month__grid").evaluate((grid) => {
      function channels(color: string) {
        const rgb = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
        if (rgb) return Number(rgb[1]) + Number(rgb[2]) + Number(rgb[3])
        const oklab = color.match(/oklab\(([0-9.]+)/)
        if (oklab) return Number(oklab[1]) * 765
        const lab = color.match(/lab\(([0-9.]+)/)
        return lab ? Number(lab[1]) * 7.65 : 0
      }
      const range = grid.querySelector(".is-range")
      const claim = grid.querySelector(".is-claim")
      return {
        range: range ? channels(getComputedStyle(range).backgroundColor) : 0,
        claim: claim ? channels(getComputedStyle(claim).backgroundColor) : 999,
        dot: claim ? Number.parseFloat(getComputedStyle(claim, "::after").width) : 0,
      }
    })
    expect(tone.range).toBeGreaterThan(500)
    expect(tone.claim).toBeLessThan(400)
    expect(tone.dot).toBeGreaterThan(0)
    const sunPlace = await page.evaluate(() => {
      const tile = document.querySelector(".landing-interlude")
      const sun = document.querySelector(".landing-interlude__sun")
      if (!(tile instanceof HTMLElement) || !(sun instanceof HTMLElement)) return null
      const tileBox = tile.getBoundingClientRect()
      const sunBox = sun.getBoundingClientRect()
      const background = getComputedStyle(tile).backgroundColor
      const rgb = background.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      const oklab = background.match(/oklab\(([0-9.]+)/)
      const lab = background.match(/lab\(([0-9.]+)/)
      const tone = rgb
        ? Number(rgb[1]) + Number(rgb[2]) + Number(rgb[3])
        : oklab
          ? Number(oklab[1]) * 765
          : lab
            ? Number(lab[1]) * 7.65
            : 0
      return {
        inside: sunBox.top >= tileBox.top - 1 && sunBox.bottom <= tileBox.bottom + 1 && sunBox.right <= tileBox.right + 1,
        fromTop: (sunBox.top - tileBox.top) / tileBox.height,
        light: tone > 500,
      }
    })
    expect(sunPlace?.inside).toBe(true)
    expect(sunPlace?.light).toBe(true)
    expect(sunPlace?.fromTop ?? 0).toBeGreaterThan(0.15)
    expect(sunPlace?.fromTop ?? 1).toBeLessThan(0.55)
    if (width !== 390) {
      const column = await page.evaluate(() => {
        const list = document.querySelector(".landing-dock > .tile")
        const stack = document.querySelector(".landing-stack")
        if (!(list instanceof HTMLElement) || !(stack instanceof HTMLElement)) return 99
        return Math.abs(list.getBoundingClientRect().bottom - stack.getBoundingClientRect().bottom)
      })
      expect(column).toBeLessThanOrEqual(2)
    }
    const slack = await page.locator(".landing-dock .tile", { hasText: "Who's handling it" }).evaluate((element) => {
      const tile = element.getBoundingClientRect()
      const copy = element.querySelector(".tile__copy")?.getBoundingClientRect()
      return tile.bottom - (copy?.bottom ?? tile.bottom)
    })
    expect(slack).toBeLessThan(48)
    const dockShadow = await page.locator(".landing-dock .tile").first().evaluate((element) => getComputedStyle(element).boxShadow)
    expect(dockShadow).not.toBe("none")
    const laterShadow = await page.locator(".landing-rest .tile").first().evaluate((element) => getComputedStyle(element).boxShadow)
    expect(laterShadow).toBe("none")
    expect(await overflow(page)).toBeLessThanOrEqual(1)
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  if (testInfo.project.name !== "firefox") {
    for (const theme of themes) {
      await applyTheme(page, theme.theme, theme.scheme)
      const results = await new AxeBuilder({ page }).include("#main-content").analyze()
      expect(results.violations, `${theme.theme || "default"} ${theme.scheme}`).toEqual([])
      if (theme.theme) {
        const themed = await page.locator(".landing").evaluate((element) => getComputedStyle(element).backgroundColor)
        expect(themed).not.toBe("rgb(245, 244, 239)")
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.getByRole("heading", { name: "The trip, in one place." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  await page.locator(".landing-board").scrollIntoViewIfNeeded()
  await expect(page.locator(".landing-board")).toContainText("Vietnam '27")
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  await expect(page.locator(".story-chapter__date").first()).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("heading", { name: "Lisbon with you" })).toBeVisible()
  const zoomed = await page.evaluate(() => {
    const day = document.querySelector(".story-chapter__date")
    if (!(day instanceof HTMLElement)) return null
    day.scrollIntoView({ block: "nearest" })
    const rect = day.getBoundingClientRect()
    return {
      width: rect.width,
      height: rect.height,
      text: day.textContent,
      overflow: day.scrollWidth - day.clientWidth,
    }
  })
  expect(zoomed?.text).toContain("NOV 18")
  expect(zoomed?.width ?? 0).toBeGreaterThan(20)
  expect(zoomed?.height ?? 0).toBeGreaterThan(8)
  expect(zoomed?.overflow ?? 99).toBeLessThanOrEqual(1)
  expect(await overflow(page)).toBeLessThanOrEqual(1)
})

test("the landing holds still when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  const google = page.getByRole("button", { name: "Sign in with Google" }).first()
  await expect(google).toBeVisible()
  await expect(page.locator(".landing-hero video")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0)
  const held = await page.locator(".landing-hero").evaluate((hero) => {
    const drift = hero.querySelector(".landing-hills__drift")
    const title = hero.querySelector(".landing-hero__title")
    return {
      hills: hero.querySelectorAll(".landing-hills").length,
      drift: drift ? getComputedStyle(drift).animationName : "",
      title: title ? getComputedStyle(title).animationName : "",
      poster: getComputedStyle(hero).backgroundImage,
    }
  })
  expect(held.hills).toBe(1)
  expect(held.drift).toBe("none")
  expect(held.title).toBe("none")
  expect(held.poster).not.toContain("landing-hero-poster")
  const box = await google.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(box!.y + box!.height).toBeLessThanOrEqual(845)
  await google.focus()
  await expect(google).toBeFocused()
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await expect(page.locator(".landing-board")).toContainText("Vietnam '27")
})

test("the phone list keeps one rhythm and the first plan near the top", async ({ page }) => {
  async function rhythm(width: number) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    await page.goto("/review?screen=vietnam&today=2026-11-29", { waitUntil: "domcontentloaded" })
    await ready(page)
    await page.getByRole("button", { name: "List", exact: true }).click()
    await expect(page.locator(".plan-card").first()).toBeVisible()
    return page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() ?? null
      const chrome = document.querySelector(".story-chrome")
      const rows = chrome
        ? [...chrome.children].map((el) => el.getBoundingClientRect()).sort((a, b) => a.top - b.top)
        : []
      let rowGap = 0
      for (let i = 1; i < rows.length; i++) {
        if (rows[i].top >= rows[i - 1].bottom - 2) rowGap = Math.round(rows[i].top - rows[i - 1].bottom)
      }
      const rule = document.querySelector("[data-trip-toolbar] .border-b")
      const title = box(".trip-nights__title")
      const night = box(".trip-nights__night")
      const date = box(".story-chapter__date")
      const plan = box(".plan-card")
      const home = box("[data-trip-home]")
      const cover = box(".trip-cover")
      const toolbar = box("[data-trip-toolbar]")
      let above = 0
      let below = 0
      if (rule instanceof HTMLElement && rows.length && title) {
        const edge = rule.getBoundingClientRect()
        const border = Number.parseFloat(getComputedStyle(rule).borderBottomWidth) || 0
        above = Math.round(edge.bottom - border - rows[rows.length - 1].bottom)
        below = Math.round(title.top - edge.bottom)
      }
      const sections = [...document.querySelectorAll(".trip-list__story section")]
      const dayGaps: number[] = []
      for (let i = 1; i < Math.min(sections.length, 4); i++) {
        const cards = [...sections[i - 1].querySelectorAll(".plan-card")]
        const last = cards[cards.length - 1]
        const next = sections[i].querySelector(".story-chapter__date")
        if (last && next) dayGaps.push(Math.round(next.getBoundingClientRect().top - last.getBoundingClientRect().bottom))
      }
      const ideas = document.querySelector(".trip-tool-link")
      return {
        firstPlan: plan ? Math.round(plan.top) : 9999,
        homeTop: home ? Math.round(home.top) : 9999,
        header: Math.round((cover?.height ?? 0) + (toolbar?.height ?? 0)),
        rowGap,
        above,
        below,
        nightsToDate: night && date ? Math.round(date.top - night.bottom) : 9999,
        dayGaps,
        nightLeft: night ? night.left : -1,
        planLeft: plan ? plan.left : -1,
        ideasHeight: ideas ? Math.round(ideas.getBoundingClientRect().height) : 0,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
  }

  const phone = await rhythm(390)
  expect(phone.homeTop).toBeLessThanOrEqual(452)
  expect(phone.homeTop).toBeLessThan(phone.firstPlan)
  expect(phone.header).toBeLessThan(252)
  expect(phone.rowGap).toBeGreaterThanOrEqual(8)
  expect(phone.rowGap).toBeLessThanOrEqual(12)
  expect(phone.above).toBeGreaterThanOrEqual(8)
  expect(phone.nightsToDate).toBeGreaterThanOrEqual(12)
  expect(phone.nightsToDate).toBeLessThanOrEqual(20)
  expect(phone.dayGaps.length).toBeGreaterThan(0)
  for (const gap of phone.dayGaps) expect(Math.abs(gap - phone.nightsToDate)).toBeLessThanOrEqual(4)
  expect(Math.abs(phone.nightLeft - phone.planLeft)).toBeLessThanOrEqual(1)
  expect(phone.ideasHeight).toBeGreaterThanOrEqual(44)
  expect(phone.overflow).toBeLessThanOrEqual(0)

  const narrow = await rhythm(320)
  expect(narrow.homeTop).toBeLessThanOrEqual(phone.homeTop + 8)
  expect(Math.abs(narrow.nightLeft - narrow.planLeft)).toBeLessThanOrEqual(1)
  expect(narrow.overflow).toBeLessThanOrEqual(0)
  expect(narrow.ideasHeight).toBeGreaterThanOrEqual(44)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/review?screen=vietnam&today=2026-11-29", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "List", exact: true }).click()
  const desktopPad = await page.evaluate(() => {
    const header = document.querySelector("[data-day-header]")
    return header ? getComputedStyle(header).paddingTop : ""
  })
  expect(desktopPad).toBe("24px")
})
