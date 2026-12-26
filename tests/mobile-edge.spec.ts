import { mkdirSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

mkdirSync("/opt/cursor/artifacts", { recursive: true })

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function inset(page: Page) {
  await page.addStyleTag({
    content: ":root { --safe-top: 59px !important; --safe-bottom: 34px !important; }",
  })
}

async function coveredByAdd(page: Page) {
  return page.evaluate(() => {
    const button = document.querySelector(".add-trip")
    if (!(button instanceof HTMLElement)) return ["missing add button"]
    const buttonRect = button.getBoundingClientRect()
    const covered: string[] = []
    const nodes = document.querySelectorAll<HTMLElement>(
      ".plan-card__title, .plan-card__meta, .plan-card__by, .plan-card__status, .plan-faces",
    )
    for (const node of nodes) {
      const rect = node.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) continue
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue
      const overlapX = Math.min(rect.right, buttonRect.right) - Math.max(rect.left, buttonRect.left)
      const overlapY = Math.min(rect.bottom, buttonRect.bottom) - Math.max(rect.top, buttonRect.top)
      if (overlapX > 1 && overlapY > 1) covered.push((node.textContent ?? "").trim().slice(0, 48))
    }
    return covered
  })
}

test("phone cover bleeds into the top safe area", async ({ page }, testInfo) => {
  test.skip(!["chromium", "webkit", "mobile-webkit"].includes(testInfo.project.name), "Edge audit runs on Chromium and WebKit")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-11-18", { waitUntil: "domcontentloaded" })
  await ready(page)
  await inset(page)

  const top = await page.evaluate(() => {
    const column = document.querySelector(".page-frame__column")
    const cover = document.querySelector(".trip-cover")
    if (!(column instanceof HTMLElement) || !(cover instanceof HTMLElement)) return null
    const before = getComputedStyle(column, "::before")
    const coverBox = cover.getBoundingClientRect()
    return {
      beforeContent: before.content,
      beforeHeight: before.height,
      coverTop: coverBox.top,
      coverPad: getComputedStyle(cover.querySelector(".trip-cover__content") ?? cover).paddingTop,
    }
  })
  expect(top).not.toBeNull()
  expect(top!.beforeContent === "none" || top!.beforeHeight === "0px" || top!.beforeHeight === "auto").toBe(true)
  expect(top!.coverTop).toBeLessThanOrEqual(1)
  expect(Number.parseFloat(top!.coverPad)).toBeGreaterThanOrEqual(59)

  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: "/opt/cursor/artifacts/after-trip-rest-light-390.png" })
  }
})

test("bottom cards stay sharp and clear of the add button", async ({ page }, testInfo) => {
  test.skip(!["chromium", "webkit", "mobile-webkit"].includes(testInfo.project.name), "Edge audit runs on Chromium and WebKit")
  test.setTimeout(90_000)
  for (const size of [
    { width: 390, height: 844 },
    { width: 375, height: 667 },
    { width: 360, height: 800 },
  ] as const) {
    await page.setViewportSize(size)
    await page.goto("/review?screen=trip&today=2026-11-18", { waitUntil: "domcontentloaded" })
    await ready(page)
    await inset(page)
    const overlay = await page.evaluate(() => {
      const column = document.querySelector(".page-frame__column--add")
      if (!(column instanceof HTMLElement)) return null
      const after = getComputedStyle(column, "::after")
      const button = document.querySelector(".add-trip")?.getBoundingClientRect()
      return {
        content: after.content,
        height: Number.parseFloat(after.height) || 0,
        filter: `${after.backdropFilter} ${after.getPropertyValue("-webkit-backdrop-filter")}`,
        buttonHeight: button?.height ?? 0,
        buttonWidth: button?.width ?? 0,
        buttonBottom: button?.bottom ?? 0,
      }
    })
    expect(overlay, `${size.width}`).not.toBeNull()
    expect(overlay!.content === "none" || overlay!.height === 0, `${size.width}`).toBe(true)
    expect(overlay!.filter, `${size.width}`).not.toMatch(/blur\(/)
    expect(overlay!.buttonHeight, `${size.width}`).toBeGreaterThanOrEqual(44)
    expect(overlay!.buttonWidth, `${size.width}`).toBeGreaterThanOrEqual(44)
    expect(overlay!.buttonBottom, `${size.width}`).toBeLessThanOrEqual(size.height - 34 + 1)

    const scroller = page.locator("[data-trip-scroll]")
    const maxScroll = await scroller.evaluate((element) => element.scrollHeight - element.clientHeight)
    for (const top of [0, Math.round(maxScroll * 0.4), maxScroll]) {
      await scroller.evaluate((element, value) => {
        ;(element as HTMLElement).scrollTop = value
      }, top)
      expect(await coveredByAdd(page), `${size.width} @${top}`).toEqual([])
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `${size.width}`).toBeLessThanOrEqual(1)
  }

  if (testInfo.project.name === "chromium") {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/review?screen=trip&today=2026-11-18", { waitUntil: "domcontentloaded" })
    await ready(page)
    await inset(page)
    await page.locator("[data-trip-scroll]").evaluate((element) => {
      ;(element as HTMLElement).scrollTop = (element as HTMLElement).scrollHeight
    })
    await page.screenshot({ path: "/opt/cursor/artifacts/after-trip-end-light-390.png" })
    await page.emulateMedia({ colorScheme: "dark" })
    await page.goto("/review?screen=trip&today=2026-11-18", { waitUntil: "domcontentloaded" })
    await ready(page)
    await inset(page)
    await page.screenshot({ path: "/opt/cursor/artifacts/after-trip-rest-dark-390.png" })
  }
})

test("404 follows a dark OS even before theme script", async ({ browser }, testInfo) => {
  test.skip(!["chromium", "webkit"].includes(testInfo.project.name), "404 theme runs on Chromium and WebKit")
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
    javaScriptEnabled: false,
  })
  const page = await context.newPage()
  const response = await page.goto("/missing-page", { waitUntil: "domcontentloaded" })
  expect(response?.status()).toBe(404)
  await expect(page.getByRole("heading", { name: "That page is not here." })).toBeVisible()
  const paint = await page.evaluate(() => {
    const sample = (color: string) => {
      const canvas = document.createElement("canvas")
      canvas.width = 1
      canvas.height = 1
      const context = canvas.getContext("2d")
      if (!context) return 255
      context.fillStyle = "#000"
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const pixel = context.getImageData(0, 0, 1, 1).data
      return (pixel[0] + pixel[1] + pixel[2]) / 3
    }
    const main = document.querySelector("main")
    return {
      body: sample(getComputedStyle(document.body).backgroundColor),
      main: main ? sample(getComputedStyle(main).backgroundColor) : 255,
      color: main ? sample(getComputedStyle(main).color) : 0,
    }
  })
  expect(paint.body).toBeLessThan(80)
  expect(paint.main).toBeLessThan(80)
  expect(paint.color).toBeGreaterThan(160)
  const chrome = await page.evaluate(() => {
    const sample = (color: string) => {
      const canvas = document.createElement("canvas")
      canvas.width = 1
      canvas.height = 1
      const context = canvas.getContext("2d")
      if (!context) return 0
      context.fillStyle = "#000"
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const pixel = context.getImageData(0, 0, 1, 1).data
      return (pixel[0] + pixel[1] + pixel[2]) / 3
    }
    const mark = document.querySelector(".jaunt-home__mark")
    const home = document.querySelector(".jaunt-home")
    const back = [...document.querySelectorAll("a")].find((node) => (node.textContent ?? "").includes("Back to"))
    return {
      markWidth: mark instanceof SVGElement ? mark.getBoundingClientRect().width : 0,
      mark: mark ? sample(getComputedStyle(mark).color) : 0,
      home: home ? sample(getComputedStyle(home).color) : 0,
      back: back ? sample(getComputedStyle(back).color) : 0,
    }
  })
  expect(chrome.markWidth).toBeGreaterThan(24)
  expect(chrome.markWidth).toBeLessThan(64)
  expect(chrome.mark).toBeGreaterThan(160)
  expect(chrome.home).toBeGreaterThan(160)
  expect(chrome.back).toBeGreaterThan(160)
  await expect(page.getByRole("link", { name: /Back to/ })).toBeVisible()
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: "/opt/cursor/artifacts/after-404-dark-nojs-390.png" })
  }
  await context.close()
})

test("landing share example is code, and a fake share path is a real 404", async ({ page }, testInfo) => {
  test.skip(!["chromium", "webkit"].includes(testInfo.project.name), "Landing link check runs on Chromium and WebKit")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  const example = page.locator(".landing-share code").filter({ hasText: "/s/nyc27read" })
  await example.scrollIntoViewIfNeeded()
  await expect(example).toBeVisible()
  await expect(page.locator('a[href="/s/nyc27read"]')).toHaveCount(0)
  const tag = await example.evaluate((element) => element.tagName)
  expect(tag).toBe("CODE")

  const dead = await page.goto("/s/nyc27read", { waitUntil: "domcontentloaded" })
  expect(dead?.status()).toBe(404)
  await expect(page.getByRole("heading", { name: "That page is not here." })).toBeVisible()
})
