import { expect, test, type Page } from "@playwright/test"

const shots = "/opt/cursor/artifacts"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function applyScheme(page: Page, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
  if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
}

async function shot(page: Page, project: string, locator: string, name: string) {
  if (project !== "chromium") return
  await page.locator(locator).first().screenshot({ path: `${shots}/${name}.png` })
}

async function segmentPaint(page: Page, label: string) {
  return page.locator(`[aria-label="${label}"]`).evaluate((element) => {
    const track = getComputedStyle(element)
    const selected = element.querySelector("[aria-pressed='true']")
    if (!(selected instanceof HTMLElement)) return null
    const paint = getComputedStyle(selected)
    return {
      border: track.borderTopColor,
      width: track.borderTopWidth,
      background: paint.backgroundColor,
      color: paint.color,
      height: selected.getBoundingClientRect().height,
    }
  })
}

async function pageScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test("list and mine share one ink control", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await applyScheme(page, "light")

  const lightList = await segmentPaint(page, "Calendar view")
  const lightMine = await segmentPaint(page, "Whose plans")
  expect(lightList).not.toBeNull()
  expect(lightMine).not.toBeNull()
  expect(lightList?.border).toBe(lightMine?.border)
  expect(lightList?.background).toBe(lightMine?.background)
  expect(lightList?.color).toBe(lightMine?.color)
  expect(lightList?.width).toBe("1px")
  expect(lightList?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(await pageScroll(page)).toBeLessThanOrEqual(1)
  await shot(page, testInfo.project.name, ".story-chrome", "toggles-390-light")
  await shot(page, testInfo.project.name, ".trip-mast", "header-390-light")

  const cover = await page.locator(".trip-cover--compact").boundingBox()
  expect(cover?.height ?? 0).toBeGreaterThan(72)
  const toolbarMin = await page.locator("[data-trip-toolbar] .story-chrome").evaluate((element) => getComputedStyle(element).minHeight)
  expect(toolbarMin).toBe("52px")

  const ideas = page.getByRole("button", { name: /Ideas,/ })
  const must = page.getByRole("button", { name: /Must-haves,/ })
  const ideaBox = await ideas.boundingBox()
  const mustBox = await must.boundingBox()
  expect(Math.abs((ideaBox?.y ?? 0) - (mustBox?.y ?? 0))).toBeLessThanOrEqual(2)
  expect(ideaBox?.height ?? 0).toBeGreaterThanOrEqual(44)

  await applyScheme(page, "dark")
  const darkList = await segmentPaint(page, "Calendar view")
  const darkMine = await segmentPaint(page, "Whose plans")
  expect(darkList?.border).toBe(darkMine?.border)
  expect(darkList?.background).toBe(darkMine?.background)
  expect(darkList?.color).toBe(darkMine?.color)
  expect(darkList?.background).not.toBe(lightList?.background)
  await shot(page, testInfo.project.name, ".story-chrome", "toggles-390-dark")
  await shot(page, testInfo.project.name, ".trip-mast", "header-390-dark")
})

test("four faces fit a wide row and a plan opens read-only", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await applyScheme(page, "light")

  const faces = page.locator("[data-traveler-face]")
  await expect(faces).toHaveCount(4)
  await expect(page.locator("[data-traveler-extra]")).toHaveCount(0)
  const hues = await faces.evaluateAll((nodes) =>
    nodes.map((node) => node.querySelector("[data-avatar]")?.getAttribute("data-hue") ?? ""),
  )
  expect(new Set(hues).size).toBe(4)
  expect(await pageScroll(page)).toBeLessThanOrEqual(1)
  await shot(page, testInfo.project.name, ".story-chrome", "toggles-desktop")
  await shot(page, testInfo.project.name, "[data-travelers]", "faces-desktop")
  await shot(page, testInfo.project.name, ".trip-mast", "header-desktop")
  await shot(page, testInfo.project.name, "[data-travelers]", "person-header-light")

  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  const header = page.locator("[data-traveler-face][data-person='user_connor'] .avatar")
  const cardFace = page.locator(".plan-card .avatar[data-person='user_connor']").first()
  await expect(cardFace).toBeVisible()
  const lightHeader = await header.evaluate((element) => getComputedStyle(element).borderTopColor)
  const lightCard = await cardFace.evaluate((element) => getComputedStyle(element).borderTopColor)
  expect(lightHeader).toBe(lightCard)
  expect(await header.getAttribute("data-hue")).toBe(await cardFace.getAttribute("data-hue"))
  const headerPhoto = await header.locator(".avatar__photo").evaluate((element) => getComputedStyle(element).backgroundImage)
  const cardPhoto = await cardFace.locator(".avatar__photo").evaluate((element) => getComputedStyle(element).backgroundImage)
  expect(headerPhoto).toContain("/avatars/connor.svg")
  expect(cardPhoto).toBe(headerPhoto)
  const marcusHeader = page.locator("[data-traveler-face][data-person='user_alex'] .avatar")
  const marcusCard = page.locator(".plan-card .avatar[data-person='user_alex']").first()
  await expect(marcusHeader).toHaveAttribute("data-initials", "MP")
  await expect(marcusCard).toHaveAttribute("data-initials", "MP")
  expect(await marcusHeader.getAttribute("data-hue")).toBe(await marcusCard.getAttribute("data-hue"))
  const stay = page.getByRole("button", { name: /Stay: Alfama apartment/ }).first()
  await expect(stay.locator(".avatar")).toHaveCount(4)
  await expect(stay).toHaveAttribute("aria-label", /Going: Blake Noodleman, Marcus Pringle, Gus Butterfield, and Tilly Fizz/)
  const box = await cardFace.boundingBox()
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(24)
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(24)
  if (testInfo.project.name === "chromium") {
    await page.locator(".plan-card").filter({ has: page.locator(".avatar") }).first().screenshot({ path: `${shots}/person-card-light.png` })
  }

  await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "TAP to Lisbon" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Edit", exact: true })).toBeVisible()
  await expect(dialog.locator("#plan-title")).toHaveCount(0)
  await expect(page.getByRole("listbox")).toHaveCount(0)
  await page.waitForTimeout(400)
  await expect(page.getByRole("listbox")).toHaveCount(0)
  await shot(page, testInfo.project.name, "[role=dialog]", "plan-detail-desktop")

  await dialog.getByRole("button", { name: "Edit", exact: true }).click()
  await expect(dialog.locator("#plan-title")).toBeVisible()
  expect(await page.evaluate(() => document.activeElement?.tagName ?? "")).not.toBe("INPUT")
  await page.waitForTimeout(400)
  await expect(page.getByRole("listbox")).toHaveCount(0)
  await dialog.locator("#plan-location").focus()
  await expect(page.getByRole("listbox")).toBeVisible()

  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog.getByRole("button", { name: "Edit", exact: true })).toBeVisible()
  await expect(dialog.locator("#plan-title")).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  await applyScheme(page, "dark")
  const darkHeader = await header.evaluate((element) => getComputedStyle(element).borderTopColor)
  const darkCard = await cardFace.evaluate((element) => getComputedStyle(element).borderTopColor)
  expect(darkHeader).toBe(darkCard)
  if (testInfo.project.name === "chromium") {
    await page.locator("[data-travelers]").screenshot({ path: `${shots}/person-header-dark.png` })
    await page.locator(".plan-card").filter({ has: page.locator(".avatar") }).first().screenshot({ path: `${shots}/person-card-dark.png` })
  }
})

test("a plan on a phone opens on the detail, not the form", async ({ page }, testInfo) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
    await ready(page)
    await applyScheme(page, scheme)
    await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByRole("heading", { name: "TAP to Lisbon" })).toBeVisible()
    await expect(page.getByRole("listbox")).toHaveCount(0)
    const scrolled = await dialog.evaluate((element) => {
      const scroller = element.querySelector(".plan-sheet__body")
      return scroller instanceof HTMLElement ? scroller.scrollTop : 0
    })
    expect(scrolled).toBe(0)
    expect(await pageScroll(page)).toBeLessThanOrEqual(1)
    await shot(page, testInfo.project.name, "[role=dialog]", scheme === "light" ? "plan-detail-390-light" : "plan-detail-390-dark")
    await page.keyboard.press("Escape")
  }
})

test("faces stay visible at 768 and collapse only when the row cannot fit", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 800 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await expect(page.locator("[data-traveler-face]")).toHaveCount(4)
  await expect(page.locator("[data-traveler-extra]")).toHaveCount(0)

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  expect(await pageScroll(page)).toBeLessThanOrEqual(1)
  const faces = await page.locator("[data-traveler-face]").count()
  const extra = await page.locator("[data-traveler-extra]").count()
  expect(faces + extra).toBeGreaterThan(0)
  expect(faces).toBeLessThanOrEqual(4)
})

test("what's missing skips airport rides and offers I'm on it", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=vietnam", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.getByRole("button", { name: "List", exact: true }).click()
  await applyScheme(page, "light")
  const pulse = page.getByRole("button", { name: /^Next:|^\d+ missing$/ })
  if (await pulse.isVisible()) await pulse.click()
  await expect(page.getByText(/No ride/)).toHaveCount(0)
  await expect(page.getByText("I'm on it puts your face on this. It doesn't add the plan.")).toBeVisible()
  await expect(page.getByRole("button", { name: /I'm on it:/ }).first()).toBeVisible()
  expect(await pageScroll(page)).toBeLessThanOrEqual(1)
  await shot(page, testInfo.project.name, "[data-trip-home]", "whats-missing-390-light")

  await applyScheme(page, "dark")
  await shot(page, testInfo.project.name, "[data-trip-home]", "whats-missing-390-dark")

  await page.setViewportSize({ width: 1280, height: 800 })
  await shot(page, testInfo.project.name, "[data-trip-home]", "whats-missing-desktop")
})
