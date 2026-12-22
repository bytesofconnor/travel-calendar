import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const papers = [
  { name: "ink", theme: "" },
  { name: "golden-hour", theme: "golden-hour" },
  { name: "dusk-rose", theme: "dusk-rose" },
  { name: "coastal-infra", theme: "coastal-infra" },
  { name: "sage-coast", theme: "sage-coast" },
] as const

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function waitForTripCache(page: Page) {
  await expect
    .poll(async () => {
      return page.evaluate(async () => {
        const last = window.localStorage.getItem("jaunt:offline:last-trip-id")
        if (!last) return false
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open("jaunt-offline", 1)
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
        const row = await new Promise<unknown>((resolve, reject) => {
          const request = db.transaction("trips", "readonly").objectStore("trips").get(last)
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
        db.close()
        return Boolean(row)
      })
    })
    .toBe(true)
}

test("the web manifest and iOS tags describe an installable Jaunt app", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Manifest checks run once on Chromium")
  const response = await request.get("/manifest.webmanifest")
  expect(response.ok()).toBe(true)
  const manifest = (await response.json()) as {
    name: string
    short_name: string
    display: string
    start_url: string
    background_color: string
    theme_color: string
    icons: Array<{ src: string; sizes?: string; type?: string }>
  }
  expect(manifest.name).toBe("Jaunt Calendar")
  expect(manifest.short_name).toBe("Jaunt")
  expect(manifest.display).toBe("standalone")
  expect(manifest.start_url).toBe("/")
  expect(manifest.background_color.toLowerCase()).toBe("#f7f5ef")
  expect(manifest.theme_color.toLowerCase()).toBe("#0e0f12")
  expect(manifest.icons.some((icon) => icon.src === "/icon-192.png")).toBe(true)
  expect(manifest.icons.some((icon) => icon.src === "/icon-512.png")).toBe(true)
  expect(manifest.icons.some((icon) => icon.src === "/icon.svg")).toBe(true)

  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest")
  await expect(page.locator('link[rel="apple-touch-icon"]').first()).toHaveAttribute("href", "/apple-touch-icon.png")
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes")
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute(
    "content",
    "black-translucent",
  )
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/)

  const icon = await request.get("/apple-touch-icon.png")
  expect(icon.ok()).toBe(true)
  const svg = await request.get("/icon.svg")
  expect(await svg.text()).toContain(
    "M124 57h103l-23 98c-11 47-35 72-83 72-31 0-55-14-68-36l34-23c8 15 20 22 35 22 23 0 33-13 39-37l14-55h-75l24-41Z",
  )
})

test("the service worker leaves auth routes alone", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Service worker source runs once on Chromium")
  const source = await (await request.get("/sw.js")).text()
  expect(source).toContain("/api/auth")
  expect(source).toContain("code")
  expect(source).not.toContain("convex.cloud")
})

test("offline Lisbon plans stay readable at 390px", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Offline cache runs on Chromium")
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Flight: TAP to Lisbon/ })).toBeVisible()
  await waitForTripCache(page)
  await page.waitForFunction(async () => {
    if (!navigator.serviceWorker?.controller) return false
    const keys = await caches.keys()
    for (const key of keys) {
      const cache = await caches.open(key)
      const requests = await cache.keys()
      if (requests.some((request) => request.url.includes("/_next/static/"))) return true
    }
    return false
  })

  await context.setOffline(true)
  await expect(page.getByRole("status").filter({ hasText: "Offline — saved" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Flight: TAP to Lisbon/ })).toBeVisible()
  const add = page.getByRole("button", { name: "Add waits until you are back online" })
  await expect(add).toBeDisabled()
  const addBox = await add.boundingBox()
  expect(addBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(addBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.getByRole("button", { name: /Flight: TAP to Lisbon/ }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "TAP to Lisbon" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Edit" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.reload({ waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole("status").filter({ hasText: "Offline — saved" })).toBeVisible()
  await expect(page.getByText("TAP to Lisbon").first()).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 360, height: 844 })
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%"
  })
  expect(await overflow(page)).toBeLessThanOrEqual(1)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ""
  })

  for (const paper of papers) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await page.evaluate((theme) => {
        if (theme) document.documentElement.dataset.theme = theme
        else delete document.documentElement.dataset.theme
      }, paper.theme)
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations, `${paper.name} ${scheme}`).toEqual([])
    }
  }

  await context.setOffline(false)
})
