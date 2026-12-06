import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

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
  expect(stack.todayTop).toBeGreaterThan(stack.headerBottom - 2)
  expect(stack.nightsTop).toBeGreaterThan(stack.todayTop)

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
  expect(full.homeTop).toBeLessThan(full.dayTop)
  expect(full.dayTop).toBeLessThan(full.nightsTop)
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
  await page.getByRole("button", { name: "Gus, show their plans" }).click()
  await expect(page.getByText("Gus's plans ·")).toBeVisible()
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
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: "no-preference" })
  for (const width of [360, 390, 1440]) {
    const height = width === 1440 ? 900 : 844
    await page.setViewportSize({ width, height })
    await page.goto("/", { waitUntil: "domcontentloaded" })
    const heading = page.getByRole("heading", { name: "Make the most of your next jaunt." })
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
    await expect(page.locator(".landing-hero .landing-hills")).toHaveCount(1)
    await expect(heading).toHaveText("Make the most of your next jaunt.")
    if (width <= 390) {
      await expect
        .poll(() =>
          page.locator(".landing-hero__copy").evaluate((element) => {
            const transform = getComputedStyle(element).transform
            return transform === "none" || transform === "matrix(1, 0, 0, 1, 0, 0)"
          }),
        )
        .toBe(true)
      const hero = await page.evaluate(() => {
        const bar = document.querySelector(".landing-bar")
        const title = document.querySelector(".landing-hero__title")
        const sub = document.querySelector(".landing-hero__sub")
        const button = document.querySelector(".landing-hero .landing-primary")
        if (!(bar instanceof HTMLElement) || !(title instanceof HTMLElement) || !(sub instanceof HTMLElement) || !(button instanceof HTMLElement)) {
          return null
        }
        const range = document.createRange()
        range.selectNodeContents(title)
        const center = (element: HTMLElement) => {
          const box = element.getBoundingClientRect()
          return box.x + box.width / 2
        }
        const centers = [center(title), center(sub), center(button)]
        return {
          gap: title.getBoundingClientRect().top - bar.getBoundingClientRect().bottom,
          lines: range.getClientRects().length,
          spread: Math.max(...centers) - Math.min(...centers),
        }
      })
      expect(hero).not.toBeNull()
      expect(hero!.gap).toBeGreaterThanOrEqual(56)
      expect(hero!.gap).toBeLessThanOrEqual(80)
      expect(hero!.lines).toBe(2)
      expect(hero!.spread).toBeLessThanOrEqual(6)
    }
    await expect(page.locator(".landing-sun")).toHaveCount(0)
    await expect(page.locator(".landing-hills__posts")).toHaveCount(0)
    const signIn = page.getByRole("button", { name: "Sign in", exact: true })
    await expect(signIn).toBeVisible()
    const signBox = await signIn.boundingBox()
    expect(signBox?.height ?? 0).toBeGreaterThanOrEqual(44)

    const board = page.locator(".landing-board")
    await board.scrollIntoViewIfNeeded()
    await expect(board).toContainText("New York")
    await expect(board).toContainText("The Ludlow")
    await expect(board).toContainText("Lower East Side")
    await expect(board).toContainText("Blake, Marcus, Gus, and Tilly")
    await expect(board).not.toContainText("Jane Street")
    await expect(board).toContainText("Dinner on Grove")
    await expect(board).toContainText("Tilly has Dinner on Grove. Gus has the train.")
    await expect(board).toContainText("Sleep here tonight")
    await expect(board).toContainText("Flight")
    await expect(board).toContainText("New York to Philadelphia")
    await expect(board).toContainText("Blake Noodleman")
    await expect(board).toContainText("Marcus Pringle")
    await expect(board).not.toContainText("Maya")
    await expect(board).not.toContainText("Luis")
    await expect(board).not.toContainText("Priya")
    await expect(board).not.toContainText("Jonah")
    await expect(board).not.toContainText("Mia")
    await expect(board).not.toContainText("Alex")
    await expect(page.getByRole("heading", { name: "Blake has the flight. Marcus has the stay." })).toBeVisible()
    await expect(page.getByText("Tilly has Dinner on Grove. Gus has the train.")).toBeVisible()
    const blakeWindow = page.locator(".landing-window--blake")
    const marcusWindow = page.locator(".landing-window--marcus")
    await expect(blakeWindow).toContainText("Has the flight in")
    await expect(blakeWindow).toContainText("SFO to JFK")
    await expect(blakeWindow).not.toContainText("Dinner on Grove")
    await expect(blakeWindow).not.toContainText("The Ludlow")
    await expect(marcusWindow).toContainText("Has the stay")
    await expect(marcusWindow).toContainText("The Ludlow")
    await expect(marcusWindow).not.toContainText("Dinner on Grove")
    await expect(marcusWindow).not.toContainText("SFO to JFK")
    const ownerLines = await page.locator(".landing-window .plan-card__by").evaluateAll((nodes) =>
      nodes.map((node) => node.getClientRects().length),
    )
    expect(ownerLines.length).toBeGreaterThan(0)
    expect(ownerLines.every((count) => count === 1)).toBe(true)
    await expect(page.locator(".landing-dots")).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Every night, accounted for." })).toBeVisible()
    await expect(page.getByText("See where everyone sleeps, and catch the nights nobody's booked.")).toBeVisible()
    await expect(page.getByText("No stay")).toHaveCount(0)
    await expect(page.locator(".landing-moons")).toHaveAttribute("aria-hidden", "true")
    await expect(page.locator(".landing-moons__glyph")).toHaveCount(5)
    await expect(page.locator(".landing-window__chrome .avatar")).toHaveCount(0)
    await expect(page.locator(".plan-card .avatar[data-size='card']").first()).toBeVisible()
    await expect(page.locator(".landing-g").first()).toBeVisible()
    await expect(page.getByRole("heading", { name: "Everyone sees the plan." })).toHaveCount(0)
    const type = await page.evaluate(() => {
      const title = getComputedStyle(document.querySelector(".landing-hero__title")!)
      return {
        display: title.fontFamily,
        weight: title.fontWeight,
        style: title.fontStyle,
        stretch: title.fontStretch,
        mono: getComputedStyle(document.querySelector(".landing-kicker")!).fontFamily,
        ui: getComputedStyle(document.querySelector(".plan-card")!).fontFamily,
      }
    })
    expect(type.display.toLowerCase()).toContain("archivo")
    expect(type.display.toLowerCase()).not.toContain("instrument")
    expect(Number(type.weight)).toBe(800)
    expect(type.style).toBe("italic")
    expect(Number.parseFloat(type.stretch)).toBe(110)
    expect(type.mono.toLowerCase()).toMatch(/dm sans|sans-serif/)
    expect(type.mono.toLowerCase()).not.toMatch(/dm mono/)
    expect(type.ui.toLowerCase()).toMatch(/dm sans|sans-serif/)
    await expect(page.locator(".landing-window")).toHaveCount(2)
    await expect(page.locator(".landing-place")).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Start the trip together." })).toBeVisible()
    await expect(page.getByRole("article", { name: "The same hills." })).toHaveCount(0)
    const credit = page.getByRole("link", { name: "Made by bytesofconnor" })
    await expect(credit).toHaveAttribute("href", "https://github.com/bytesofconnor")
    await expect(page.locator(".landing-footer")).toContainText("© 2026–2027")
    const creditBox = await credit.boundingBox()
    expect(creditBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    const frame = await page.locator(".landing-window").first().evaluate((element) => {
      const style = getComputedStyle(element)
      return { width: Number.parseFloat(style.borderTopWidth), style: style.borderTopStyle }
    })
    expect(frame.style).toBe("solid")
    expect(frame.width).toBeGreaterThan(0)
    expect(frame.width).toBeLessThan(2)
    await page.locator(".landing-desk").scrollIntoViewIfNeeded()
    await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0)
    await expect
      .poll(() =>
        page.locator(".landing-window--blake .landing-rise").first().evaluate((element) => {
          const name = getComputedStyle(element).animationName
          return name === "landing-rise" || element.getAttribute("data-shown") === "true"
        }),
      )
      .toBe(true)
    const hills = await page.evaluate(() => {
      const button = document.querySelector(".landing-hero .landing-primary")
      const hill = document.querySelector(".landing-hero__hills")
      const stage = document.querySelector(".landing-stage")
      if (!(button instanceof Element) || !(hill instanceof Element) || !(stage instanceof Element)) return null
      const buttonBox = button.getBoundingClientRect()
      const hillBox = hill.getBoundingClientRect()
      const stageBox = stage.getBoundingClientRect()
      return {
        height: hillBox.height,
        underButton: hillBox.top - buttonBox.bottom,
        overlap: hillBox.bottom - stageBox.top,
      }
    })
    expect(hills?.height ?? 0).toBeGreaterThan(140)
    expect(hills?.underButton ?? 99).toBeLessThan(40)
    expect(hills?.overlap ?? 0).toBeGreaterThan(40)
    const paperColor = await page.locator(".landing").evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(paperColor).toBe("rgb(245, 244, 239)")
    const sky = await page.locator(".landing-hero").evaluate((element) => getComputedStyle(element).backgroundImage)
    expect(sky).toContain("gradient")
    expect(await overflow(page)).toBeLessThanOrEqual(1)
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  if (testInfo.project.name !== "firefox") {
    for (const theme of papers) {
      for (const scheme of ["light", "dark"] as const) {
        await applyTheme(page, theme, scheme)
        const results = await new AxeBuilder({ page }).include("#main-content").analyze()
        expect(results.violations, `${theme || "default"} ${scheme}`).toEqual([])
        if (theme && scheme === "light") {
          const themed = await page.locator(".landing").evaluate((element) => getComputedStyle(element).backgroundColor)
          expect(themed).not.toBe("rgb(245, 244, 239)")
        }
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.getByRole("heading", { name: "Make the most of your next jaunt." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  await page.locator(".landing-board").scrollIntoViewIfNeeded()
  await expect(page.locator(".landing-board")).toContainText("New York")
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  await expect(page.locator(".story-chapter__date").first()).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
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
  const moons = await page.locator(".landing-moons__glyph").first().evaluate((element) => getComputedStyle(element).animationName)
  expect(moons).toBe("none")
  await expect(page.locator(".landing-moons__glyph")).toHaveCount(5)
  expect(held.poster).not.toContain("landing-hero-poster")
  const box = await google.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(box!.y + box!.height).toBeLessThanOrEqual(845)
  await google.focus()
  await expect(google).toBeFocused()
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await expect(page.locator(".landing-board")).toContainText("Dinner on Grove")
  await expect
    .poll(() =>
      page.locator(".landing-window--blake .landing-rise").first().evaluate((element) => getComputedStyle(element).animationName),
    )
    .toBe("none")
})

test("landing sign-in buttons invert on hover and return when pressed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.addInitScript(() => {
    window.addEventListener(
      "click",
      (event) => {
        const target = event.target
        if (!(target instanceof Element)) return
        if (target.closest(".landing-bar__sign, .landing-primary")) {
          event.preventDefault()
          event.stopPropagation()
        }
      },
      true,
    )
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  const sign = page.getByRole("button", { name: "Sign in", exact: true })
  const hero = page.getByRole("button", { name: "Sign in with Google" }).first()
  const bottom = page.getByRole("button", { name: "Sign in with Google" }).nth(1)
  await expect(sign).toBeVisible()
  await expect(bottom).toBeVisible()

  async function paint(locator: typeof sign) {
    return locator.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        bg: style.backgroundColor,
        fg: style.color,
        shadow: style.boxShadow,
        transform: style.transform,
        duration: style.transitionDuration,
      }
    })
  }

  async function pressCycle(locator: typeof sign, swapText: boolean) {
    const rest = await paint(locator)
    await locator.hover()
    await expect.poll(async () => (await paint(locator)).bg).toBe(rest.fg)
    const hover = await paint(locator)
    expect(hover.bg).toBe(rest.fg)
    expect(hover.fg).not.toBe(rest.fg)
    if (swapText) expect(hover.fg).toBe(rest.bg)
    expect(hover.shadow).toBe("none")
    expect(hover.transform).toBe("none")
    expect(hover.duration).toMatch(/0\.16s|160ms/)
    await page.mouse.down()
    await expect.poll(async () => (await paint(locator)).bg).toBe(rest.bg)
    const pressed = await paint(locator)
    expect(pressed.fg).toBe(rest.fg)
    expect(pressed.shadow).toBe("none")
    expect(pressed.transform).toBe("none")
    await page.mouse.up()
    const box = await locator.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
  }

  await pressCycle(sign, false)
  await pressCycle(hero, true)
  await bottom.scrollIntoViewIfNeeded()
  await pressCycle(bottom, true)

  await page.emulateMedia({ colorScheme: "dark" })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.locator("html")).toHaveClass(/dark/)
  const darkHero = page.getByRole("button", { name: "Sign in with Google" }).first()
  await pressCycle(darkHero, true)
  expect(await overflow(page)).toBeLessThanOrEqual(1)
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
      const nightTop = night ? Math.round(night.top) : 9999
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
        nightTop,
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
  expect(phone.firstPlan).toBeLessThan(844)
  expect(phone.nightTop).toBeGreaterThan(phone.firstPlan)
  expect(phone.dayGaps.length).toBeGreaterThan(0)
  for (const gap of phone.dayGaps) {
    expect(gap).toBeGreaterThanOrEqual(12)
    expect(gap).toBeLessThanOrEqual(20)
  }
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
