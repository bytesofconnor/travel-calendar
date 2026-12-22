import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

const screens = [
  { path: "/", ready: "Make the most of your next jaunt." },
  { path: "/review?screen=trips", ready: "Lisbon '26" },
  { path: "/review?screen=month", ready: "Lisbon '26" },
  { path: "/review?screen=create", ready: "Start a trip" },
  { path: "/review?screen=theme", ready: "Golden Hour" },
]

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

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function shortTargets(page: Page) {
  return page.evaluate(() => {
    const found: string[] = []
    const nodes = document.querySelectorAll<HTMLElement>("a[href], button, [role='button'], [role='tab'], [role='menuitem'], [role='menuitemradio']")
    for (const node of nodes) {
      if (node.closest("nextjs-portal, [inert], [aria-hidden='true']")) continue
      const style = getComputedStyle(node)
      if (style.display === "none" || style.visibility === "hidden") continue
      const rect = node.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) continue
      const role = node.getAttribute("role")
      const control = node.tagName === "BUTTON" || role === "button" || role === "tab" || role === "menuitem" || role === "menuitemradio"
      const short = control ? rect.width < 43.5 || rect.height < 43.5 : rect.height < 43.5
      if (!short) continue
      const label = (node.getAttribute("aria-label") || node.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48)
      found.push(`${Math.round(rect.width)}x${Math.round(rect.height)} ${node.tagName} ${label}`)
    }
    return found.slice(0, 8)
  })
}

test("phone guards hold at 360 and 390", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-webkit", "Phone guards run on iPhone WebKit")
  test.setTimeout(180_000)
  await page.emulateMedia({ reducedMotion: "reduce" })

  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const screen of screens) {
      await page.goto(screen.path, { waitUntil: "domcontentloaded" })
      await inset(page)
      await expect(page.getByText(screen.ready).first()).toBeVisible()
      expect(await overflow(page), `${width} ${screen.path}`).toBeLessThanOrEqual(1)
      await expect.poll(() => shortTargets(page), { timeout: 3000, message: `${width} ${screen.path}` }).toEqual([])
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=confirm", { waitUntil: "domcontentloaded" })
  await inset(page)
  const confirm = page.getByRole("button", { name: "Confirm" }).first()
  await expect(confirm).toBeVisible()
  const confirmBox = await confirm.boundingBox()
  expect(confirmBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  const dismiss = page.getByRole("button", { name: "Dismiss" }).first()
  await expect(dismiss).toBeVisible()
  const dismissBox = await dismiss.boundingBox()
  expect(dismissBox?.height ?? 0).toBeGreaterThanOrEqual(44)

  await page.goto("/privacy", { waitUntil: "domcontentloaded" })
  await inset(page)
  const mail = page.getByRole("link", { name: "connor.steven.barrett@gmail.com" })
  const mailBox = await mail.boundingBox()
  expect(mailBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.goto("/review?screen=theme", { waitUntil: "domcontentloaded" })
  await inset(page)
  await expect(page.getByRole("menuitemradio", { name: "Golden Hour" })).toBeVisible()
  const skip = page.locator('a[href="#main-content"]')
  await expect(skip).toHaveAttribute("aria-hidden", "true")
  await expect
    .poll(async () =>
      skip.evaluate((element) => {
        const node = element as HTMLElement
        return node.inert || node.closest("[inert]") != null
      }),
    )
    .toBe(true)
  await expect
    .poll(async () =>
      page.locator("#main-content").evaluate((element) => {
        const node = element as HTMLElement
        return node.inert || node.closest("[inert]") != null
      }),
    )
    .toBe(true)
  for (const theme of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await applyTheme(page, theme, scheme)
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      expect(serious, `${theme || "default"} ${scheme}`).toEqual([])
    }
  }
  await page.mouse.click(16, 420)
  await expect(page.getByRole("menuitemradio", { name: "Golden Hour" })).toHaveCount(0)
})
