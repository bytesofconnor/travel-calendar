import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

async function applyTheme(page: Page, theme: string, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme })
  await page.evaluate((name) => {
    if (name) document.documentElement.dataset.theme = name
    else delete document.documentElement.dataset.theme
  }, theme)
  if (scheme === "dark") {
    await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
  } else {
    await expect(page.locator("html")).not.toHaveClass(/dark/, { timeout: 5000 })
  }
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test("create and join use the paper, the J, and the segmented control", async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: "reduce" })

  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const screen of ["create", "join"] as const) {
      await page.goto(`/review?screen=${screen}`, { waitUntil: "domcontentloaded" })
      await expect(page.getByRole("heading", { name: screen === "join" ? "Join a trip" : "Start a trip" })).toBeVisible()
      await expect(page.getByText("Together")).toHaveCount(0)
      await expect(page.locator(".create-join__media, .spectrum-hairline, video")).toHaveCount(0)
      await expect(page.locator(".jaunt-home__mark")).toBeVisible()
      await expect(page.getByRole("button", { name: "Create", exact: true })).toHaveAttribute("aria-pressed", screen === "create" ? "true" : "false")
      await expect(page.getByRole("button", { name: "Join", exact: true })).toHaveAttribute("aria-pressed", screen === "join" ? "true" : "false")
      const submit = page.getByRole("button", { name: screen === "create" ? "Create trip" : "Join trip" })
      await expect(submit).toBeVisible()
      const targets = [
        page.locator(".jaunt-home"),
        page.getByRole("button", { name: "Trips" }),
        page.getByRole("button", { name: "Sign out" }),
        page.getByRole("button", { name: "Create", exact: true }),
        page.getByRole("button", { name: "Join", exact: true }),
        submit,
      ]
      for (const target of targets) {
        const box = await target.boundingBox()
        expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44)
        expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44)
      }
      const type = await page.locator(".create-join__title").evaluate((element) => {
        const style = getComputedStyle(element)
        return { family: style.fontFamily, weight: style.fontWeight, style: style.fontStyle, stretch: style.fontStretch }
      })
      expect(type.family.toLowerCase()).toContain("archivo")
      expect(Number(type.weight)).toBe(800)
      expect(type.style).toBe("italic")
      expect(Number.parseFloat(type.stretch)).toBe(110)
      expect(await overflow(page)).toBeLessThanOrEqual(1)
    }
  }

  if (testInfo.project.name === "firefox") return
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=create", { waitUntil: "domcontentloaded" })
  await page.getByRole("textbox").nth(0).fill("Blake Noodleman")
  await page.getByRole("textbox").nth(1).fill("Lisbon '26")
  await page.locator("input[type=date]").nth(0).fill("2026-11-18")
  await page.locator("input[type=date]").nth(1).fill("2026-11-24")
  for (const theme of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await applyTheme(page, theme, scheme)
      const results = await new AxeBuilder({ page }).include("#main-content").analyze()
      expect(results.violations, `${theme || "default"} ${scheme}`).toEqual([])
    }
  }
})

test("signed-out /trips/new shows sign-in, not the 404", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Make the most of your next jaunt." })).toBeVisible()
  await expect(page.getByText("Sign in to start the trip.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign in with Google" }).first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "That page is not here." })).toHaveCount(0)
  expect(await overflow(page)).toBeLessThanOrEqual(1)
})

test("signed-out /trips/new sends /trips/new as Google redirectTo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.route("https://accounts.google.com/**", (route) => route.abort())
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" })
  await expect(page.getByText("Sign in to start the trip.")).toBeVisible()
  const signIn = page.waitForRequest((request) => {
    if (request.method() !== "POST" || !request.url().includes("/api/auth")) return false
    const body = request.postData() ?? ""
    return body.includes("auth:signIn") && body.includes("google")
  })
  await page.getByRole("button", { name: "Sign in with Google" }).first().click()
  const payload = JSON.parse((await signIn).postData() ?? "{}") as {
    args?: { params?: { redirectTo?: string } }
  }
  expect(payload.args?.params?.redirectTo).toBe("/trips/new")
})
