import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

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
  else await expect(page.locator("html")).not.toHaveClass(/dark/)
}

async function inset(page: Page) {
  await page.addStyleTag({
    content: ":root { --safe-top: 47px !important; --safe-bottom: 34px !important; } nextjs-portal { display: none !important; }",
  })
}

test("proposal cards show changed fields and Confirm Dismiss", async ({ page }) => {
  await page.goto("/review?screen=confirm")
  const update = page.locator("#proposal-queue-prop_checkin")
  await expect(update.getByText("Proposed by Gus Butterfield")).toBeVisible()
  await expect(update.getByText("Blake Noodleman still needs to confirm")).toBeVisible()
  await expect(update.getByText("Notes", { exact: true })).toBeVisible()
  await expect(update.locator(".proposal-card__before")).toContainText("Keys in the lockbox")
  await expect(update.locator(".proposal-card__after")).toContainText("Check in after 3 PM")
  await expect(update.getByText("Title", { exact: true })).toHaveCount(0)

  const add = page.locator("#proposal-queue-prop_market")
  await expect(add.getByText("Proposed by Marcus Pringle · grok")).toBeVisible()
  await expect(add.getByText("Time Out Market", { exact: true })).toBeVisible()
  await expect(add.locator(".proposal-card__before")).toHaveCount(0)

  const confirm = add.getByRole("button", { name: "Confirm" })
  const dismiss = add.getByRole("button", { name: "Dismiss" })
  expect((await confirm.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect((await dismiss.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
})

test("inline Confirm and Dismiss work on the Lisbon list", async ({ page }) => {
  await page.goto("/review?screen=proposals")
  const inline = page.locator("#proposal-prop_market")
  await expect(inline).toBeVisible()
  await inline.getByRole("button", { name: "Confirm" }).click()
  const confirmed = page.getByRole("status").filter({ hasText: "Confirmed." })
  await expect(confirmed).toBeVisible()
  await expect
    .poll(async () => {
      const box = await confirmed.boundingBox()
      const viewport = page.viewportSize()
      if (!box || !viewport) return false
      return box.y >= 0 && box.y + box.height <= viewport.height
    })
    .toBe(true)
  await expect(page.locator("[data-proposal-card='prop_market']")).toHaveCount(0)

  const update = page.locator("#proposal-prop_checkin")
  await update.getByRole("button", { name: "Dismiss" }).click()
  const dismissed = page.getByRole("status").filter({ hasText: "Dismissed." })
  await expect(dismissed).toBeVisible()
  await expect
    .poll(async () => {
      const box = await dismissed.boundingBox()
      const viewport = page.viewportSize()
      if (!box || !viewport) return false
      return box.y >= 0 && box.y + box.height <= viewport.height
    })
    .toBe(true)
  await expect(page.locator("[data-proposal-card='prop_checkin']")).toHaveCount(0)
})

test("a viewer sees read-only proposal status", async ({ page }) => {
  await page.goto("/review?screen=proposals&viewer=1")
  const card = page.locator("#proposal-prop_market")
  await expect(card.getByRole("status")).toHaveText("Waiting for a writer to confirm")
  await expect(card.getByRole("button", { name: "Confirm" })).toHaveCount(0)
  await expect(card.getByRole("button", { name: "Dismiss" })).toHaveCount(0)
})

for (const viewport of [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const) {
  test(`proposal deep link lands on the inline card at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/review?screen=proposals&proposal=prop_tiles")
    const card = page.locator("#proposal-prop_tiles")
    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute("data-highlighted", "true")
    await expect(card).toBeFocused()
    await expect(card.getByText("Place", { exact: true })).toBeVisible()
    await expect(card.locator(".proposal-card__before").filter({ hasText: "Azulejo" })).toBeVisible()
    await expect(card.locator(".proposal-card__after").filter({ hasText: "Alfama, Lisbon" })).toBeVisible()
    await expect
      .poll(async () => {
        const box = await card.boundingBox()
        if (!box) return false
        const header = await page.evaluate(() => {
          const compact = document.querySelector("[data-trip-compact][data-visible='true']")
          if (compact instanceof HTMLElement) return compact.getBoundingClientRect().bottom
          const toolbar = document.querySelector("[data-trip-toolbar]")
          if (toolbar instanceof HTMLElement) return toolbar.getBoundingClientRect().bottom
          return 0
        })
        return box.y >= header - 1 && box.y < viewport.height && box.y + Math.min(box.height, 44) > header
      })
      .toBe(true)
  })
}

test("old confirm links still open the proposal", async ({ page }) => {
  await page.goto("/review?screen=proposals&confirm=prop_market")
  await expect(page.locator("#proposal-prop_market")).toHaveAttribute("data-highlighted", "true")
})

test("proposal cards stay on screen at 360 and 390", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/review?screen=proposals&proposal=prop_checkin")
    await inset(page)
    await expect(page.locator("#proposal-prop_checkin")).toBeVisible()
    await expect(page.locator("#proposal-queue-prop_checkin")).toBeVisible()
    expect(await overflow(page), `${width}`).toBeLessThanOrEqual(1)

    await page.addStyleTag({ content: "html { font-size: 200% !important; }" })
    expect(await overflow(page), `${width} 200%`).toBeLessThanOrEqual(1)
  }
})

test("proposal cards pass axe on the five papers", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=proposals")
  await inset(page)
  await expect(page.locator("#proposal-prop_market")).toBeVisible()
  for (const theme of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await applyTheme(page, theme, scheme)
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations.filter(
        (violation) => violation.impact === "serious" || violation.impact === "critical",
      )
      expect(serious, `${theme || "default"} ${scheme}`).toEqual([])
    }
  }
})
