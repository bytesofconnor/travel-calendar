import { expect, test, type Page } from "@playwright/test"

const papers = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const
const longTitle = "Lisbon & Porto Family Reunion '26"

async function applyTheme(page: Page, theme: string, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
  await page.evaluate((name) => {
    if (name) document.documentElement.dataset.theme = name
    else delete document.documentElement.dataset.theme
  }, theme)
  if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
  else await expect(page.locator("html")).not.toHaveClass(/dark/)
}

async function coveredText(page: Page) {
  return page.evaluate(() => {
    const button = document.querySelector(".add-trip")
    if (!(button instanceof HTMLElement)) return ["missing add button"]
    const buttonRect = button.getBoundingClientRect()
    const covered: string[] = []
    const nodes = document.querySelectorAll<HTMLElement>(".plan-card__title, .plan-card__meta, .plan-card__by, .plan-card__status")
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

test("plan text stays clear of the add button", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-webkit", "Clearance runs on iPhone WebKit")
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&today=2026-11-18", { waitUntil: "domcontentloaded" })
  await page.addStyleTag({ content: ":root { --safe-top: 47px !important; --safe-bottom: 34px !important; }" })
  await expect(page.getByText("Day 1").first()).toBeVisible()
  const status = page.locator(".plan-card__status").first()
  await expect(status).toBeVisible()
  const align = await status.evaluate((element) => getComputedStyle(element).textAlign)
  expect(align).toBe("left")
  const ownerClear = await page.evaluate(() => {
    const owner = document.querySelector(".plan-card__by")
    const button = document.querySelector(".add-trip")
    if (!(owner instanceof HTMLElement) || !(button instanceof HTMLElement)) return null
    return button.getBoundingClientRect().left - owner.getBoundingClientRect().right
  })
  expect(ownerClear).not.toBeNull()
  expect(ownerClear!).toBeGreaterThan(4)
  for (const theme of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await applyTheme(page, theme, scheme)
      const scroller = page.locator("[data-trip-scroll]")
      const maxScroll = await scroller.evaluate((element) => element.scrollHeight - element.clientHeight)
      for (const top of [0, Math.round(maxScroll * 0.45), maxScroll]) {
        await scroller.evaluate((element, value) => {
          ;(element as HTMLElement).scrollTop = value
        }, top)
        expect(await coveredText(page), `${theme || "default"} ${scheme} @${top}`).toEqual([])
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    }
  }
})

test("a note url is a short link", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-webkit", "Note links run on iPhone WebKit")
  await page.setViewportSize({ width: 360, height: 844 })
  await page.goto("/review?screen=trip&today=2026-10-01", { waitUntil: "domcontentloaded" })
  const note = page.locator(".story-chapter__note").first()
  await expect(note).toBeVisible()
  await expect(note).toContainText("Keys in the lockbox")
  await expect(note).not.toContainText("https://")
  const link = note.getByRole("link", { name: /airbnb\.com/ })
  await expect(link).toBeVisible()
  const box = await link.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test("a long trip title stays next to the chevron", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "webkit" && testInfo.project.name !== "mobile-webkit", "Long titles run on WebKit")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 360, height: 844 })
  await page.goto(`/review?screen=trip&name=${encodeURIComponent(longTitle)}`, { waitUntil: "domcontentloaded" })
  const title = page.locator(".trip-cover__title")
  await expect(title).toHaveText(longTitle)
  const box = await page.evaluate(() => {
    const title = document.querySelector(".trip-cover__title")
    const chevron = document.querySelector(".trip-cover__chevron")
    if (!(title instanceof HTMLElement) || !(chevron instanceof Element)) return null
    const range = document.createRange()
    range.selectNodeContents(title)
    const lines = [...range.getClientRects()]
    const last = lines[lines.length - 1]
    const chevronBox = chevron.getBoundingClientRect()
    if (!last) return null
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      gap: chevronBox.left - last.right,
      sameLine: chevronBox.top < last.bottom && chevronBox.bottom > last.top,
      width: document.documentElement.clientWidth,
      chevronRight: chevronBox.right,
    }
  })
  expect(box).not.toBeNull()
  expect(box!.overflow).toBeLessThanOrEqual(1)
  expect(box!.chevronRight).toBeLessThanOrEqual(box!.width + 1)
  expect(box!.sameLine).toBe(true)
  expect(box!.gap).toBeGreaterThan(-2)
  expect(box!.gap).toBeLessThan(20)
})
