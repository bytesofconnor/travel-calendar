import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = [
  { name: "ink", theme: "" },
  { name: "golden-hour", theme: "golden-hour" },
  { name: "dusk-rose", theme: "dusk-rose" },
  { name: "coastal-infra", theme: "coastal-infra" },
  { name: "sage-coast", theme: "sage-coast" },
] as const

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function colors(page: Page) {
  return page.evaluate(() => {
    function rgb(color: string): [number, number, number] {
      const match = color.match(/rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)/)
      if (match) return [Number(match[1]), Number(match[2]), Number(match[3])]
      const canvas = document.createElement("canvas")
      canvas.width = 1
      canvas.height = 1
      const context = canvas.getContext("2d")
      if (!context) return [0, 0, 0]
      context.fillStyle = "#000"
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const pixel = context.getImageData(0, 0, 1, 1).data
      return [pixel[0], pixel[1], pixel[2]]
    }
    function lum([r, g, b]: [number, number, number]) {
      const channel = (value: number) => {
        const unit = value / 255
        return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    function ratio(foreground: string, background: string) {
      const hi = Math.max(lum(rgb(foreground)), lum(rgb(background)))
      const lo = Math.min(lum(rgb(foreground)), lum(rgb(background)))
      return (hi + 0.05) / (lo + 0.05)
    }
    const mark = document.querySelector(".jaunt-tile__mark")
    const tile = document.querySelector(".jaunt-splash rect")
    const shell = document.querySelector("main")
    if (!mark || !tile || !shell) return null
    const background = getComputedStyle(shell).backgroundColor
    return {
      ink: ratio(getComputedStyle(mark).fill, getComputedStyle(tile).fill),
      tile: ratio(getComputedStyle(tile).fill, background),
      background,
    }
  })
}

test("a fast trip load does not flash the mark", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Loader timing runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=loading&delay=800", { waitUntil: "domcontentloaded" })
  await ready(page)
  await expect(page.getByRole("status")).toHaveCount(0)
  await expect(page.getByText("packing lists")).toHaveCount(0)
  await expect(page.locator(".loading-journey")).toHaveCount(0)
  const status = page.getByRole("status")
  await expect(status).toBeVisible()
  await expect(status).toHaveAttribute("aria-live", "polite")
  await expect(status).toHaveAccessibleName("Loading your trip")
  await expect(page.getByText("Loading your trip")).toBeVisible()
  await expect(page.getByText("Opening your calendar")).toHaveCount(0)
  const box = await page.locator(".jaunt-splash").boundingBox()
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(56)
  expect(box?.width ?? 0).toBeLessThanOrEqual(72)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  const shell = await page.locator("main").boundingBox()
  expect(shell?.height ?? 0).toBeGreaterThanOrEqual(800)
})

test("the splash mark holds still", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Loader motion runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })
  for (const motion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion: motion })
    await page.goto("/review?screen=loading&delay=0", { waitUntil: "domcontentloaded" })
    await ready(page)
    const still = await page.evaluate(() => {
      const mark = document.querySelector(".jaunt-splash")
      if (!mark) return null
      return {
        animation: getComputedStyle(mark).animationName,
        transform: getComputedStyle(mark).transform,
      }
    })
    expect(still?.animation).toBe("none")
    expect(still?.transform).toBe("none")
  }
  const layout = await page.evaluate(() => {
    const shell = document.querySelector("main")
    const mark = document.querySelector(".jaunt-splash")
    if (!shell || !mark) return null
    return {
      shellTop: shell.getBoundingClientRect().top,
      markTop: mark.getBoundingClientRect().top,
    }
  })
  await page.waitForTimeout(200)
  const layoutLater = await page.evaluate(() => {
    const shell = document.querySelector("main")
    const mark = document.querySelector(".jaunt-splash")
    if (!shell || !mark) return null
    return {
      shellTop: shell.getBoundingClientRect().top,
      markTop: mark.getBoundingClientRect().top,
    }
  })
  expect(layoutLater?.shellTop).toBe(layout?.shellTop)
  expect(layoutLater?.markTop).toBe(layout?.markTop)
  await expect(page.getByRole("status")).toHaveAccessibleName("Loading your trip")
})

test("the splash mark keeps contrast on every theme paper", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Loader contrast runs once on Chromium")
  await page.setViewportSize({ width: 390, height: 844 })
  for (const paper of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      const theme = paper.theme ? `&theme=${paper.theme}` : ""
      await page.goto(`/review?screen=loading&delay=0${theme}`, { waitUntil: "domcontentloaded" })
      await ready(page)
      if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
      await page.evaluate(() => document.fonts.ready)
      const sample = await colors(page)
      expect(sample, `${paper.name} ${scheme}`).not.toBeNull()
      expect(sample!.ink, `${paper.name} ${scheme} ink on tile`).toBeGreaterThanOrEqual(4.5)
      expect(sample!.tile, `${paper.name} ${scheme} tile`).toBeGreaterThanOrEqual(2.5)
      const results = await new AxeBuilder({ page }).include("main").analyze()
      expect(results.violations, `${paper.name} ${scheme}`).toEqual([])
    }
  }
})
