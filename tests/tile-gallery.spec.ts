import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const themes = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  await page.evaluate(() => document.fonts.ready)
}

function galleryPath(theme: string) {
  return theme ? `/design?theme=${theme}` : "/design"
}

test("the gallery shows every size, variant, and state", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
  await page.goto("/design", { waitUntil: "domcontentloaded" })
  await ready(page)
  for (const size of ["1x1", "1x2", "2x1", "2x2", "4x1"]) {
    await expect(page.locator(`.tile[data-size="${size}"]`).first()).toBeVisible()
  }
  for (const variant of ["light", "dark", "hills"]) {
    await expect(page.locator(`.tile[data-variant="${variant}"]`).first()).toBeVisible()
  }
  for (const state of ["rest", "hover", "focus", "selected", "empty", "loading"]) {
    await expect(page.locator(`.tile[data-state="${state}"]`).first()).toBeVisible()
  }
  await expect(page.getByRole("heading", { name: "Tiles" })).toBeVisible()
  const open = page.getByRole("button", { name: "Open" }).first()
  const box = await open.boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
  await open.focus()
  const ring = await open.evaluate((element) => getComputedStyle(element).boxShadow)
  expect(ring).not.toBe("none")
  const dither = await page.locator('.tile[data-motion="dither"]').evaluate((element) => getComputedStyle(element).animationDuration)
  expect(Number.parseFloat(dither)).toBeLessThan(0.05)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

test("tiles stack to one column at 390 and keep their spans at 1440", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/design", { waitUntil: "domcontentloaded" })
  await ready(page)
  const phone = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll("#tile-sizes ~ .bento .tile, #tile-sizes + .bento .tile")]
    const box = (size: string) => document.querySelector(`.tile[data-size="${size}"]`)?.getBoundingClientRect().width ?? 0
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      narrow: box("1x1"),
      wide: box("4x1"),
      count: tiles.length,
    }
  })
  expect(phone.overflow).toBeLessThanOrEqual(1)
  expect(phone.narrow).toBeGreaterThan(280)
  expect(Math.abs(phone.narrow - phone.wide)).toBeLessThanOrEqual(2)

  await page.setViewportSize({ width: 1440, height: 900 })
  const desk = await page.evaluate(() => {
    const box = (size: string) => document.querySelector(`.tile[data-size="${size}"]`)?.getBoundingClientRect().width ?? 0
    return { one: box("1x1"), two: box("2x1"), four: box("4x1"), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
  expect(desk.overflow).toBeLessThanOrEqual(1)
  expect(desk.two).toBeGreaterThan(desk.one * 1.7)
  expect(desk.four).toBeGreaterThan(desk.two * 1.7)
})

test("tiles keep contrast on the five papers in light and dark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  for (const theme of themes) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(galleryPath(theme), { waitUntil: "domcontentloaded" })
      await ready(page)
      if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
      if (theme) await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
      let results = await new AxeBuilder({ page }).include("#main-content").analyze()
      if (results.violations.some((violation) => violation.id === "color-contrast")) {
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        results = await new AxeBuilder({ page }).include("#main-content").analyze()
      }
      expect(results.violations, `${theme || "default"} ${scheme}`).toEqual([])
    }
  }
})

test("tiles stay on the screen at 200% text and 400% zoom", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/design", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.getByRole("heading", { name: "Tiles" })).toBeVisible()
  const text = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(text).toBeLessThanOrEqual(1)
  const grown = await page.getByRole("button", { name: "Open" }).first().boundingBox()
  expect(grown?.height ?? 0).toBeGreaterThanOrEqual(44)

  await page.goto("/design", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})
