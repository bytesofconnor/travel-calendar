import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

async function openEdit(page: Page) {
  await page.goto("/review?screen=edit", { waitUntil: "domcontentloaded" })
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("heading", { name: "Edit activity" })).toBeVisible()
  return dialog
}

test("a member can include or exclude faces on a plan", async ({ page }) => {
  const dialog = await openEdit(page)
  await expect(dialog.getByText("Tap a face to leave someone out")).toBeVisible()
  await expect(dialog.getByText("2 of 4 · not Gus or Tilly", { exact: true })).toBeVisible()

  const mom = dialog.getByRole("button", { name: "Gus, not included, toggle" })
  const connor = dialog.getByRole("button", { name: "Blake, included, toggle" })
  await dialog.locator("#plan-time").focus()
  for (let step = 0; step < 4; step += 1) {
    if (await connor.evaluate((element) => element === document.activeElement)) break
    await page.keyboard.press("Tab")
  }
  await expect(connor).toBeFocused()
  const focus = await connor.evaluate((element) => getComputedStyle(element).outlineStyle)
  expect(focus).not.toBe("none")
  await expect.poll(async () => (await mom.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44)
  await expect.poll(async () => (await mom.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)

  await mom.press("Space")
  await expect(dialog.getByRole("button", { name: "Gus, included, toggle" })).toHaveAttribute("aria-pressed", "true")
  await expect(mom.locator(".who-face__mark--out")).toHaveCount(0)
  await expect(dialog.getByText("3 of 4 · not Tilly", { exact: true })).toBeVisible()

  await connor.click()
  await expect(dialog.getByRole("button", { name: "Blake, not included, toggle" })).toHaveAttribute("aria-pressed", "false")
  await expect(dialog.getByRole("button", { name: "Blake, not included, toggle" }).locator(".who-face__mark--out")).toBeVisible()
  await dialog.getByRole("button", { name: "Save", exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  await page.getByRole("button", { name: "Everyone", exact: true }).click()

  const card = page.getByRole("button", { name: /Activity: Time Out Market/ })
  await expect(card.locator(".avatar")).toHaveCount(2)
  await expect(card).toHaveAttribute("aria-label", /Going: Marcus Pringle and Gus Butterfield/)
})

test("a new plan starts as Everyone", async ({ page }) => {
  await page.goto("/review?screen=add", { waitUntil: "domcontentloaded" })
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Everyone", { exact: true })).toBeVisible()
  for (const name of ["Blake", "Marcus", "Gus", "Tilly"]) {
    await expect(dialog.getByRole("button", { name: `${name}, included, toggle` })).toHaveAttribute("aria-pressed", "true")
  }
})

test("every plan card names who's going, including a plan for everyone", async ({ page }) => {
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await page.getByRole("button", { name: "Full trip", exact: true }).click()
  const dinner = page.getByRole("button", { name: /Activity: Time Out Market/ })
  await expect(dinner).toHaveAttribute("aria-label", /Going: Blake Noodleman and Marcus Pringle/)
  await expect(dinner.locator(".avatar")).toHaveCount(2)
  const stay = page.getByRole("button", { name: /Stay: Alfama apartment/ }).first()
  await expect(stay).toHaveAttribute("aria-label", /Going: Blake Noodleman, Marcus Pringle, Gus Butterfield, and Tilly Fizz/)
  await expect(stay.locator(".avatar")).toHaveCount(4)
  const flight = page.getByRole("button", { name: /Flight: TAP to Lisbon/ })
  await expect(flight).toHaveAttribute("aria-label", /Going: Blake Noodleman, Marcus Pringle, Gus Butterfield, and Tilly Fizz/)
  await expect(flight.locator(".avatar")).toHaveCount(4)
})

test("who's in keeps contrast in light, dark, and each theme pack", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  const themes = [
    { path: "/review?screen=edit", scheme: "light" as const },
    { path: "/review?screen=edit", scheme: "dark" as const },
    { path: "/review?screen=edit&theme=golden-hour", scheme: "light" as const },
    { path: "/review?screen=edit&theme=dusk-rose", scheme: "light" as const },
    { path: "/review?screen=edit&theme=coastal-infra", scheme: "light" as const },
    { path: "/review?screen=edit&theme=sage-coast", scheme: "light" as const },
  ]
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: "reduce" })
    await page.goto(theme.path, { waitUntil: "domcontentloaded" })
    if (theme.scheme === "dark") {
      await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
    }
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByRole("button", { name: "Gus, not included, toggle" })).toBeVisible()
    const results = await new AxeBuilder({ page }).include("[data-who=in]").analyze()
    expect(results.violations).toEqual([])
  }
})

test("who's in stays on screen at large text and 200% zoom", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Large text runs once on Chromium")
  await page.setViewportSize({ width: 375, height: 667 })
  await page.addInitScript(() => {
    const bump = () => {
      document.documentElement.style.fontSize = "32px"
    }
    bump()
    document.addEventListener("DOMContentLoaded", bump)
  })
  const dialog = await openEdit(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  await expect(dialog.getByRole("button", { name: "Gus, not included, toggle" })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  const dad = dialog.getByRole("button", { name: "Tilly, not included, toggle" })
  await expect.poll(async () => (await dad.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44)
  await expect.poll(async () => (await dad.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)

  await page.setViewportSize({ width: 320, height: 568 })
  await expect.poll(async () => dad.evaluate((element) => {
    element.scrollIntoView({ block: "center", inline: "nearest" })
    const button = element.getBoundingClientRect()
    const scroller = element.closest(".overflow-y-auto")?.getBoundingClientRect()
    if (!scroller) return 0
    const inside = button.top >= scroller.top - 1 && button.bottom <= scroller.bottom + 1
    return inside ? Math.min(button.width, button.height) : 0
  })).toBeGreaterThanOrEqual(44)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "2"
  })
  await expect(dialog.getByText("2 of 4 · not Gus or Tilly", { exact: true })).toBeVisible()
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})
