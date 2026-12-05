import { mkdirSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

mkdirSync("/opt/cursor/artifacts", { recursive: true })

const shots = "/opt/cursor/artifacts"
const themes = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

function watchProblems(page: Page) {
  const problems: string[] = []
  page.on("console", (message) => {
    if (message.type() !== "error") return
    const text = message.text()
    if (text.includes("localhost:59316") && text.includes("due to access control checks")) return
    if (text.startsWith("Failed to load resource")) return
    if (text.includes("/_vercel/")) return
    if (text.includes("Viewport argument key \"interactive-widget\" not recognized")) return
    problems.push(text)
  })
  page.on("pageerror", (error) => {
    const text = error.message
    if (text.includes("localhost:59316") && text.includes("due to access control checks")) return
    problems.push(text)
  })
  return problems
}

function contrast(foreground: string, background: string) {
  const parse = (value: string) => {
    const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    if (!match) return null
    return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) }
  }
  const fg = parse(foreground)
  const bg = parse(background)
  if (!fg || !bg) return 0
  const channel = (value: number) => {
    const s = value / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const lum = (rgb: { r: number; g: number; b: number }) =>
    0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
  const lighter = Math.max(lum(fg), lum(bg))
  const darker = Math.min(lum(fg), lum(bg))
  return (lighter + 0.05) / (darker + 0.05)
}

async function paint(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      height: box.height,
      radius: style.borderTopLeftRadius,
      border: style.borderTopWidth,
      size: style.fontSize,
      weight: style.fontWeight,
      shadow: style.boxShadow,
      color: style.color,
      background: style.backgroundColor,
      outline: style.outlineStyle,
    }
  })
}

test("phone header pins a glass bar and the list fades under the add button", async ({ page }, testInfo) => {
  const problems = watchProblems(page)
  const project = testInfo.project.name
  const save = project === "chromium" || project === "mobile-webkit" || project === "webkit"
  const prefix = project === "chromium" ? "" : `${project}-`

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-10-01&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" })

  await expect(page.locator("[data-trip-compact]")).toHaveCount(0)
  const padding = await page.locator("[data-trip-scroll]").evaluate((element) => getComputedStyle(element).scrollPaddingTop)
  expect(padding).toContain("96px")

  const family = await page.evaluate(() => {
    const segment = document.querySelector(".mara-segment__btn")
    const chip = document.querySelector(".trip-tool-link")
    const invite = document.querySelector(".story-chrome__invite")
    const menu = document.querySelector(".story-chrome__hit")
    const audience = document.querySelector(".story-chrome__audience")
    if (!(segment instanceof HTMLElement) || !(chip instanceof HTMLElement)) return null
    if (!(invite instanceof HTMLElement) || !(menu instanceof HTMLElement)) return null
    if (!(audience instanceof HTMLElement)) return null
    const box = (element: HTMLElement) => element.getBoundingClientRect()
    const segmentBox = box(segment)
    const chipBox = box(chip)
    const inviteBox = box(invite)
    const menuBox = box(menu)
    const audienceBox = box(audience)
    const sameRow = (a: DOMRect, b: DOMRect) => Math.abs(a.top - b.top) <= 2
    return {
      chipHeight: chipBox.height,
      segmentHeight: document.querySelector(".mara-segment")?.getBoundingClientRect().height ?? 0,
      inviteHeight: inviteBox.height,
      menuHeight: menuBox.height,
      inviteAligned: sameRow(chipBox, inviteBox),
      menuAligned: sameRow(chipBox, menuBox),
      rowsStacked: chipBox.top > segmentBox.bottom - 2,
      rightEdge: Math.abs(menuBox.right - audienceBox.right),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  expect(family).not.toBeNull()
  expect(family?.segmentHeight ?? 0).toBeGreaterThanOrEqual(44)
  expect(family?.segmentHeight ?? 99).toBeLessThanOrEqual(48)
  expect(family?.chipHeight ?? 0).toBeGreaterThanOrEqual(44)
  expect(family?.inviteHeight ?? 0).toBeGreaterThanOrEqual(44)
  expect(family?.menuHeight ?? 0).toBeGreaterThanOrEqual(44)
  expect(family?.inviteAligned).toBe(true)
  expect(family?.menuAligned).toBe(true)
  expect(family?.rowsStacked).toBe(true)
  expect(family?.rightEdge ?? 99).toBeLessThanOrEqual(2)
  expect(family?.overflow ?? 1).toBeLessThanOrEqual(1)

  const segment = await paint(page, ".mara-segment")
  const chip = await paint(page, ".trip-tool-link")
  const button = await paint(page, ".mara-segment__btn")
  expect(chip.radius).toBe(segment.radius)
  expect(chip.border).toBe(segment.border)
  expect(chip.border).toBe("1px")
  expect(chip.size).toBe(button.size)
  expect(chip.weight).toBe(button.weight)
  expect(chip.shadow).toBe("none")
  expect(segment.shadow === "none" || segment.shadow === "").toBe(true)

  if (save) {
    await page.screenshot({
      path: `${shots}/${prefix}header-rest-light.png`,
      clip: { x: 0, y: 0, width: 390, height: 320 },
    })
  }

  const ideas = page.locator("[data-trip-toolbar]").getByRole("button", { name: /Ideas,/ })
  await ideas.focus()
  const ring = await ideas.evaluate((element) => getComputedStyle(element).outlineStyle)
  expect(ring).not.toBe("none")
  await ideas.blur()

  await page.locator("[data-trip-scroll]").evaluate((element) => {
    const scroller = element as HTMLElement
    const mast = scroller.querySelector("[data-trip-mast]")
    const toolbar = scroller.querySelector("[data-trip-toolbar]")
    const height = (mast?.getBoundingClientRect().height ?? 0) + (toolbar?.getBoundingClientRect().height ?? 0)
    scroller.scrollTop = height + 80
  })
  const compact = page.locator("[data-trip-compact]")
  await expect(compact).toHaveAttribute("data-visible", "true")
  await expect(compact).toHaveCSS("opacity", "1")
  const bar = await compact.evaluate((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    const title = element.querySelector(".trip-compact__title")?.getBoundingClientRect()
    const tools = element.querySelector(".trip-compact__tools")?.getBoundingClientRect()
    const mark = element.querySelector(".jaunt-home")?.getBoundingClientRect()
    const name = element.querySelector(".trip-compact__name")?.getBoundingClientRect()
    const buttons = [...element.querySelectorAll("button, a")].flatMap((node) => {
      if (!(node instanceof HTMLElement)) return []
      const paint = getComputedStyle(node)
      if (paint.display === "none" || paint.visibility === "hidden") return []
      const rect = node.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return []
      return [{ left: rect.left, right: rect.right, height: rect.height, top: rect.top }]
    })
    return {
      height: box.height,
      top: box.top,
      opacity: style.opacity,
      transform: style.transform,
      transition: style.transitionProperty,
      filter: style.backdropFilter,
      webkit: style.getPropertyValue("-webkit-backdrop-filter"),
      background: style.backgroundColor,
      titleBottom: title?.bottom ?? 0,
      toolsTop: tools?.top ?? 0,
      markTop: mark?.top ?? 0,
      nameTop: name?.top ?? 0,
      buttons,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  expect(bar.top).toBeLessThanOrEqual(1)
  expect(bar.height).toBeGreaterThanOrEqual(96)
  expect(bar.height).toBeLessThanOrEqual(96 + 59)
  expect(bar.opacity).toBe("1")
  expect(bar.transition).toMatch(/opacity/)
  expect(bar.transition).toMatch(/transform/)
  expect(`${bar.filter} ${bar.webkit}`).toMatch(/blur\(/)
  if (project.includes("webkit")) expect(bar.webkit).toMatch(/blur\(/)
  expect(bar.titleBottom).toBeLessThanOrEqual(bar.toolsTop + 1)
  expect(Math.abs(bar.markTop - bar.nameTop)).toBeLessThanOrEqual(16)
  expect(bar.overflow).toBeLessThanOrEqual(1)
  expect(bar.buttons.length).toBeGreaterThan(3)
  const compactFace = await compact.locator("[data-traveler-face]").count()
  expect(compactFace).toBe(0)
  const edge = await compact.evaluate((element) => {
    const style = getComputedStyle(element)
    return { border: style.borderBottomWidth, background: style.backgroundColor }
  })
  expect(edge.border).toBe("1px")
  expect(edge.background).not.toBe("rgba(0, 0, 0, 0)")
  expect(edge.background).not.toBe("transparent")
  for (const buttonBox of bar.buttons) {
    expect(Math.round(buttonBox.height)).toBeGreaterThanOrEqual(44)
    expect(buttonBox.left).toBeGreaterThanOrEqual(-1)
    expect(buttonBox.right).toBeLessThanOrEqual(391)
  }
  await expect(compact.getByRole("button", { name: "List", exact: true })).toBeVisible()
  await expect(compact.getByRole("button", { name: "Everyone", exact: true })).toBeVisible()

  if (save) {
    await page.screenshot({
      path: `${shots}/${prefix}sticky-midscroll-light.png`,
      clip: { x: 0, y: 0, width: 390, height: 180 },
    })
  }

  await page.addStyleTag({ content: ":root { --safe-bottom: 34px !important; }" })
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    const scroller = element as HTMLElement
    scroller.scrollTop = Math.min(scroller.scrollHeight * 0.55, scroller.scrollHeight - scroller.clientHeight)
  })
  const glass = await page.evaluate(() => {
    const column = document.querySelector(".page-frame__column--add")
    const scroller = document.querySelector("[data-trip-scroll]")
    if (!(column instanceof HTMLElement) || !(scroller instanceof HTMLElement)) return null
    const style = getComputedStyle(column, "::after")
    const safe = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-bottom")) || 0
    return {
      content: style.content,
      filter: `${style.backdropFilter} ${style.getPropertyValue("-webkit-backdrop-filter")}`,
      height: Number.parseFloat(style.height),
      safe,
      scrollerBottom: scroller.getBoundingClientRect().bottom,
      columnBottom: column.getBoundingClientRect().bottom,
    }
  })
  expect(glass?.content).not.toBe("none")
  expect(glass?.filter ?? "").toMatch(/blur\(10px\)/)
  expect(glass?.safe ?? 0).toBeGreaterThanOrEqual(34)
  expect(glass?.height ?? 999).toBeLessThanOrEqual(56 + (glass?.safe ?? 0) + 0.5)
  expect(glass?.scrollerBottom ?? 0).toBeGreaterThanOrEqual((glass?.columnBottom ?? 0) - 1)
  if (save) {
    await page.screenshot({
      path: `${shots}/${prefix}glass-midscroll-light.png`,
      clip: { x: 0, y: 560, width: 390, height: 284 },
    })
  }

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" })
  await expect(page.locator("html")).toHaveClass(/dark/)
  if (save) {
    await page.locator("[data-trip-scroll]").evaluate((element) => {
      const scroller = element as HTMLElement
      scroller.scrollTop = Math.min(scroller.scrollHeight * 0.55, scroller.scrollHeight - scroller.clientHeight)
    })
    await page.screenshot({
      path: `${shots}/${prefix}glass-midscroll-dark.png`,
      clip: { x: 0, y: 560, width: 390, height: 284 },
    })
    await page.locator("[data-trip-scroll]").evaluate((element) => {
      ;(element as HTMLElement).scrollTop = 0
    })
    await expect(page.locator("[data-trip-compact]")).toHaveCount(0)
    await page.screenshot({
      path: `${shots}/${prefix}header-rest-dark.png`,
      clip: { x: 0, y: 0, width: 390, height: 320 },
    })
    await page.locator("[data-trip-scroll]").evaluate((element) => {
      const scroller = element as HTMLElement
      const mast = scroller.querySelector("[data-trip-mast]")
      const toolbar = scroller.querySelector("[data-trip-toolbar]")
      const height = (mast?.getBoundingClientRect().height ?? 0) + (toolbar?.getBoundingClientRect().height ?? 0)
      scroller.scrollTop = height + 120
    })
    await expect(compact).toHaveAttribute("data-visible", "true")
    await expect(compact).toHaveCSS("opacity", "1")
    await page.screenshot({
      path: `${shots}/${prefix}sticky-midscroll-dark.png`,
      clip: { x: 0, y: 0, width: 390, height: 180 },
    })
  }

  await page.setViewportSize({ width: 360, height: 740 })
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    ;(element as HTMLElement).scrollTop = 0
  })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(1)
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    const scroller = element as HTMLElement
    const mast = scroller.querySelector("[data-trip-mast]")
    const toolbar = scroller.querySelector("[data-trip-toolbar]")
    scroller.scrollTop = (mast?.getBoundingClientRect().height ?? 0) + (toolbar?.getBoundingClientRect().height ?? 0) + 40
  })
  await expect(compact).toHaveAttribute("data-visible", "true")
  const narrow = await compact.evaluate((element) => {
    const buttons = [...element.querySelectorAll("button, a")].flatMap((node) => {
      if (!(node instanceof HTMLElement)) return []
      const paint = getComputedStyle(node)
      if (paint.display === "none") return []
      const rect = node.getBoundingClientRect()
      if (rect.width < 1) return []
      return [rect.right]
    })
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      right: Math.max(...buttons, 0),
    }
  })
  expect(narrow.overflow).toBeLessThanOrEqual(1)
  expect(narrow.right).toBeLessThanOrEqual(361)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    ;(element as HTMLElement).scrollTop = 0
  })
  await expect(page.locator("[data-trip-compact]")).toHaveCount(0)
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    const scroller = element as HTMLElement
    const mast = scroller.querySelector("[data-trip-mast]")
    const toolbar = scroller.querySelector("[data-trip-toolbar]")
    scroller.scrollTop = (mast?.getBoundingClientRect().height ?? 0) + (toolbar?.getBoundingClientRect().height ?? 0) + 20
  })
  await expect(compact).toHaveAttribute("data-visible", "true")
  const motion = await compact.evaluate((element) => getComputedStyle(element).transitionDuration)
  const instant = motion.split(",").every((part) => {
    const value = part.trim()
    if (value === "0s" || value === "0ms") return true
    const milliseconds = value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
    return milliseconds <= 1
  })
  expect(instant, `reduced-motion duration was ${motion}`).toBe(true)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: "domcontentloaded" })
  await ready(page)
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" })
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "no-preference" })
    if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
    else await expect(page.locator("html")).not.toHaveClass(/dark/)
    for (const theme of themes) {
      await page.evaluate((name) => {
        if (name) document.documentElement.dataset.theme = name
        else delete document.documentElement.dataset.theme
      }, theme)
      const colors = await page.locator("[data-trip-toolbar] .trip-tool-link").first().evaluate((element) => {
        const rgb = (value: string) => {
          const canvas = document.createElement("canvas")
          canvas.width = 1
          canvas.height = 1
          const context = canvas.getContext("2d")
          if (!context) return "rgb(0, 0, 0)"
          context.fillStyle = "#000"
          context.fillStyle = value
          context.fillRect(0, 0, 1, 1)
          const [r, g, b] = context.getImageData(0, 0, 1, 1).data
          return `rgb(${r}, ${g}, ${b})`
        }
        const style = getComputedStyle(element)
        let node: Element | null = element
        let background = style.backgroundColor
        while (node && (background === "rgba(0, 0, 0, 0)" || background === "transparent")) {
          node = node.parentElement
          background = node ? getComputedStyle(node).backgroundColor : background
        }
        return { color: rgb(style.color), background: rgb(background) }
      })
      const selected = await page.locator("[data-trip-toolbar] .mara-segment__btn[aria-pressed='true']").first().evaluate((element) => {
        const rgb = (value: string) => {
          const canvas = document.createElement("canvas")
          canvas.width = 1
          canvas.height = 1
          const context = canvas.getContext("2d")
          if (!context) return "rgb(0, 0, 0)"
          context.fillStyle = "#000"
          context.fillStyle = value
          context.fillRect(0, 0, 1, 1)
          const [r, g, b] = context.getImageData(0, 0, 1, 1).data
          return `rgb(${r}, ${g}, ${b})`
        }
        const style = getComputedStyle(element)
        return { color: rgb(style.color), background: rgb(style.backgroundColor) }
      })
      const label = `${scheme} ${theme || "default"} ${colors.color} on ${colors.background}`
      expect(contrast(colors.color, colors.background), label).toBeGreaterThanOrEqual(4.5)
      expect(contrast(selected.color, selected.background), `${label} selected ${selected.color} on ${selected.background}`).toBeGreaterThanOrEqual(4.5)
    }
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.locator("[data-trip-scroll]").evaluate((element) => {
    ;(element as HTMLElement).scrollTop = 400
  })
  await expect(page.locator("[data-trip-compact]")).toHaveCount(0)
  const sticky = await page.locator("[data-trip-toolbar]").evaluate((element) => getComputedStyle(element).position)
  expect(sticky).toBe("sticky")
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)

  expect(problems, problems.join("\n")).toEqual([])
})

test("month and list share the bottom glass edge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })

  async function edge(path: string) {
    await page.goto(path, { waitUntil: "domcontentloaded" })
    await ready(page)
    await page.addStyleTag({ content: ":root { --safe-bottom: 34px !important; }" })
    return page.evaluate(() => {
      const column = document.querySelector(".page-frame__column--add")
      const scroller = document.querySelector("[data-trip-scroll]")
      if (!(column instanceof HTMLElement) || !(scroller instanceof HTMLElement)) return null
      const style = getComputedStyle(column, "::after")
      const box = scroller.getBoundingClientRect()
      return {
        content: style.content,
        height: Number.parseFloat(style.height),
        filter: `${style.backdropFilter} ${style.getPropertyValue("-webkit-backdrop-filter")}`.trim(),
        mask: `${style.maskImage} ${style.getPropertyValue("-webkit-mask-image")}`.trim(),
        scrollerBottom: box.bottom,
        viewport: window.innerHeight,
      }
    })
  }

  const list = await edge("/review?screen=trip")
  const month = await edge("/review?screen=month")
  expect(list).not.toBeNull()
  expect(month).not.toBeNull()
  expect(month!.content).toBe(list!.content)
  expect(month!.content).not.toBe("none")
  expect(month!.height).toBeCloseTo(list!.height, 0)
  expect(month!.height).toBeCloseTo(56 + 34, 0)
  expect(month!.filter).toBe(list!.filter)
  expect(month!.filter).toMatch(/blur\(10px\)/)
  expect(month!.mask).toBe(list!.mask)
  expect(month!.scrollerBottom).toBeGreaterThanOrEqual(month!.viewport - 1)
  expect(list!.scrollerBottom).toBeGreaterThanOrEqual(list!.viewport - 1)
})
