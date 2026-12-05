import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const themes = [
  { theme: "", scheme: "light" as const },
  { theme: "", scheme: "dark" as const },
  { theme: "golden-hour", scheme: "light" as const },
  { theme: "golden-hour", scheme: "dark" as const },
  { theme: "dusk-rose", scheme: "light" as const },
  { theme: "dusk-rose", scheme: "dark" as const },
  { theme: "coastal-infra", scheme: "light" as const },
  { theme: "coastal-infra", scheme: "dark" as const },
  { theme: "sage-coast", scheme: "light" as const },
  { theme: "sage-coast", scheme: "dark" as const },
]

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function applyTheme(page: Page, theme: string, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
  await page.evaluate((name) => {
    if (name) document.documentElement.dataset.theme = name
    else delete document.documentElement.dataset.theme
  }, theme)
  if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
}

function parseColor(value: string) {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return null
  return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) }
}

function contrast(foreground: string, background: string) {
  const fg = parseColor(foreground)
  const bg = parseColor(background)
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

async function textContrast(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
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
    let node: HTMLElement | null = element as HTMLElement
    let background = style.backgroundColor
    while (node && (background === "rgba(0, 0, 0, 0)" || background === "transparent")) {
      node = node.parentElement
      background = node ? getComputedStyle(node).backgroundColor : background
    }
    return { color: rgb(style.color), background: rgb(background) }
  })
}

test("list and month default to my plans, and everyone is one tap", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Full trip", exact: true }).click()

  const mine = page.getByRole("button", { name: "Mine", exact: true })
  const everyone = page.getByRole("button", { name: "Everyone", exact: true })
  const whose = page.getByRole("group", { name: "Whose plans" })
  await expect(mine).toHaveAttribute("aria-pressed", "true")
  await expect(everyone).toHaveAttribute("aria-pressed", "false")
  await expect(page.locator(".audience-more")).toHaveText("3 plans hidden (only for others) · Show")
  await expect(page.getByRole("button", { name: "Show 3 plans that only include others" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Tile museum/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Fado night/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Pastel run/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Stay: Alfama apartment/ }).first()).toBeVisible()
  await expect(page.getByText(/No ride/)).toHaveCount(0)
  const pulse = page.getByRole("button", { name: /^Next: / })
  if (await pulse.isVisible()) await pulse.click()
  await expect(page.getByRole("status")).toHaveText("Everything's covered")

  const ideas = await page.getByRole("button", { name: /Ideas/ }).boundingBox()
  const group = await whose.boundingBox()
  expect(ideas && group && ideas.y).toBeGreaterThan((group?.y ?? 0) + 20)
  const mineBox = await mine.boundingBox()
  const everyoneBox = await everyone.boundingBox()
  expect(mineBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(mineBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(everyoneBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(everyoneBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.getByRole("button", { name: "List", exact: true }).focus()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  await expect(mine).toBeFocused()
  const ring = await mine.evaluate((element) => getComputedStyle(element).outlineStyle)
  expect(ring).not.toBe("none")
  await page.keyboard.press("Tab")
  await expect(everyone).toBeFocused()
  await page.keyboard.press("Enter")

  await expect(everyone).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: "Show 3 plans that only include others" })).toHaveCount(0)
  await expect(page.getByText("3 plans hidden (only for others)")).toHaveCount(0)
  await expect(page.locator(".trip-home__row[data-for='others']", { hasText: "Tile museum" })).toBeVisible()
  const tile = page.getByRole("button", { name: /Activity: Tile museum/ })
  await expect(tile).toBeVisible()
  await expect(tile).toHaveAttribute("data-for", "others")
  await expect(tile).toHaveAttribute("aria-label", /Marcus/)
  await expect(tile).toHaveAttribute("aria-label", /Not you/)
  await expect(tile.locator(".avatar")).not.toHaveCount(0)
  const title = await tile.locator(".plan-card__title").evaluate((element) => {
    const style = getComputedStyle(element)
    return { color: style.color, opacity: style.opacity }
  })
  expect(title.opacity).toBe("1")

  await page.reload({ waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  await expect(page.getByRole("button", { name: "Everyone", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: /Activity: Tile museum/ })).toBeVisible()

  await page.getByRole("button", { name: "Mine", exact: true }).click()
  await expect(page.getByRole("button", { name: "Show 3 plans that only include others" })).toBeVisible()
  const showOthers = page.getByRole("button", { name: "Show 3 plans that only include others" })
  const showBox = await showOthers.boundingBox()
  expect(showBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(showBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  await showOthers.click()
  await expect(page.getByRole("button", { name: "Everyone", exact: true })).toHaveAttribute("aria-pressed", "true")

  await page.setViewportSize({ width: 320, height: 568 })
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  const narrowIdeas = await page.getByRole("button", { name: /Ideas/ }).boundingBox()
  const narrowGroup = await page.getByRole("group", { name: "Whose plans" }).boundingBox()
  expect(narrowIdeas && narrowGroup && narrowIdeas.y).toBeGreaterThan((narrowGroup?.y ?? 0) + 20)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("grid", { name: /November 2026/ })).toBeVisible()
  const day = page.getByRole("gridcell", { name: /Fri 20, staying in Alfama, 1 plan/ })
  await expect(day).toHaveAccessibleName(/Fri 20, staying in Alfama, 1 plan/)
  await day.click()
  const agenda = page.locator("[data-phone-day='2026-11-20']")
  const museum = agenda.getByRole("button", { name: /Tile museum/ })
  await expect(museum).toHaveAttribute("data-for", "others")
  await expect(museum).toHaveAttribute("aria-label", /not you/)
  await expect(agenda.locator(".avatar").first()).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)
})

test("whose plans stays on the tools row at 200% text and 400% zoom", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.getByRole("group", { name: "Whose plans" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Mine", exact: true })).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.zoom = "4"
  })
  await expect(page.getByRole("button", { name: "Everyone", exact: true })).toBeVisible()
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})

test("other people's plans stay AA in every theme", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium" && testInfo.project.name !== "webkit" && testInfo.project.name !== "firefox", "Theme contrast runs on the three desktop engines. Phone sizes are emulated in the behavior test.")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  await page.getByRole("button", { name: "Everyone", exact: true }).click()
  const card = page.getByRole("button", { name: /Activity: Tile museum/ })
  await expect(card).toBeVisible()

  for (const theme of themes) {
    await applyTheme(page, theme.theme, theme.scheme)
    const title = await textContrast(page, ".plan-card--others .plan-card__title")
    expect(contrast(title.color, title.background), `${theme.theme || "paper"} ${theme.scheme} title`).toBeGreaterThanOrEqual(4.5)
    const label = await textContrast(page, "[aria-label='Whose plans'] .mara-segment__btn[aria-pressed='false']")
    expect(contrast(label.color, label.background), `${theme.theme || "paper"} ${theme.scheme} toggle`).toBeGreaterThanOrEqual(4.5)
    const selected = await textContrast(page, "[aria-label='Whose plans'] .mara-segment__btn[aria-pressed='true']")
    expect(contrast(selected.color, selected.background), `${theme.theme || "paper"} ${theme.scheme} selected`).toBeGreaterThanOrEqual(4.5)
    const more = page.getByRole("button", { name: "Mine", exact: true })
    await more.click()
    const hint = await textContrast(page, ".audience-more")
    expect(contrast(hint.color, hint.background), `${theme.theme || "paper"} ${theme.scheme} count`).toBeGreaterThanOrEqual(4.5)
    await page.getByRole("button", { name: "Everyone", exact: true }).click()
  }

  if (testInfo.project.name !== "firefox") {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
    const results = await new AxeBuilder({ page }).include(".story-chrome").include(".plan-card--others").analyze()
    expect(results.violations).toEqual([])
  }
})
