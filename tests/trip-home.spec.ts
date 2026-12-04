import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const widths = [320, 375, 390, 1280] as const

async function openTrip(page: Page, path = "/review?screen=trip") {
  await page.goto(path, { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Lisbon with you" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()
}

async function pageOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test("trip home shows what's next, and a covered trip has no ride holes", async ({ page }) => {
  await openTrip(page)
  await expect(page.getByText("Tomorrow").first()).toBeVisible()
  await expect(page.getByText(/No ride/)).toHaveCount(0)
  await expect(page.getByRole("status")).toHaveText("Everything's covered")
  await expect(page.getByRole("button", { name: /I'm on it/ })).toHaveCount(0)
})

test("claiming a missing night shows your face and undo", async ({ page }) => {
  await page.goto("/review?screen=vietnam", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
  await page.getByRole("button", { name: "List", exact: true }).click()
  const gap = "No stay in Hanoi · Jun 19–22 · 4 nights"
  await expect(page.getByText("I'm on it puts your face on this.")).toBeVisible()
  await expect(page.getByText(/No ride/)).toHaveCount(0)
  const claim = page.getByRole("button", { name: `I'm on it: ${gap}` })
  await claim.evaluate((element) => {
    if (element instanceof HTMLElement) element.focus({ focusVisible: true })
  })
  const focus = await claim.evaluate((element) => {
    const style = getComputedStyle(element)
    return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
  })
  expect(focus.style).not.toBe("none")
  expect(focus.width).toBeGreaterThan(0)
  await claim.press("Enter")
  await expect(page.getByText("You're on it").first()).toBeVisible()
  await expect(page.locator(".trip-home__live")).toHaveText(`You're on it: ${gap}`)
  await expect(page.getByRole("button", { name: `Undo: ${gap}` })).toBeVisible()
  await expect(page.locator(".trip-home__who .avatar").first()).toBeVisible()

  await page.getByRole("button", { name: `Add stay: ${gap}` }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog.locator("#plan-title")).toBeVisible()
})

test("a covered trip says everything is covered", async ({ page }) => {
  await page.goto("/review?screen=covered", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()
  await expect(page.getByRole("status")).toHaveText("Everything's covered")
  await expect(page.getByRole("button", { name: /I'm on it/ })).toHaveCount(0)
})

test("trip home stays on the screen at phone widths and at 200% text", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Width sweep runs once on Chromium")
  for (const width of widths) {
    await page.setViewportSize({ width, height: width >= 1024 ? 800 : 844 })
    await openTrip(page)
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
    const button = page.getByRole("button", { name: "Add to the trip" })
    const box = await button.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }

  await page.setViewportSize({ width: 375, height: 667 })
  await page.addInitScript(() => {
    const bump = () => {
      document.documentElement.style.fontSize = "32px"
    }
    bump()
    document.addEventListener("DOMContentLoaded", bump)
  })
  await openTrip(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "2"
  })
  await expect(page.getByRole("heading", { name: "What's next" })).toBeVisible()
  expect(await pageOverflow(page)).toBeLessThanOrEqual(1)
})

test("trip home keeps contrast in light, dark, and each theme pack", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  const themes = [
    { path: "/review?screen=trip", scheme: "light" as const },
    { path: "/review?screen=trip", scheme: "dark" as const },
    { path: "/review?screen=trip&theme=golden-hour", scheme: "light" as const },
    { path: "/review?screen=trip&theme=dusk-rose", scheme: "light" as const },
    { path: "/review?screen=trip&theme=coastal-infra", scheme: "light" as const },
    { path: "/review?screen=trip&theme=sage-coast", scheme: "light" as const },
  ]
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.scheme })
    await openTrip(page, theme.path)
    if (theme.scheme === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
    }
    const results = await new AxeBuilder({ page }).include("[data-trip-home]").analyze()
    expect(results.violations).toEqual([])
    const reading = await page.evaluate(() => {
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
      function ratio(foreground: string, background: string) {
        const lighter = Math.max(luminance(rgb(foreground)), luminance(rgb(background)))
        const darker = Math.min(luminance(rgb(foreground)), luminance(rgb(background)))
        return (lighter + 0.05) / (darker + 0.05)
      }
      function sample(selector: string) {
        const node = document.querySelector(selector)
        if (!(node instanceof HTMLElement) || getComputedStyle(node).display === "none") return null
        const style = getComputedStyle(node)
        const parent = node.parentElement
        const background = parent ? getComputedStyle(parent).backgroundColor : style.backgroundColor
        return ratio(style.color, background === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.body).backgroundColor : background)
      }
      return {
        meta: sample(".plan-card__meta"),
        place: sample(".story-chapter__place"),
        weather: sample(".weather-chip"),
      }
    })
    if (reading.meta != null) expect(reading.meta).toBeGreaterThanOrEqual(4.5)
    if (reading.place != null) expect(reading.place).toBeGreaterThanOrEqual(4.5)
    if (reading.weather != null) expect(reading.weather).toBeGreaterThanOrEqual(4.5)
  }
})

test("trip home does not animate when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openTrip(page)
  const motion = await page.locator("[data-trip-home]").evaluate((element) => {
    const style = getComputedStyle(element)
    return { name: style.animationName, duration: style.animationDuration }
  })
  expect(motion.name === "none" || motion.duration === "0s" || motion.duration.startsWith("0.01")).toBe(true)
})
