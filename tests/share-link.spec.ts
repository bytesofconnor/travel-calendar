import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import {
  REVIEW_SHARE_TOKEN,
  REVIEW_SHARE_TOKEN_REVOKED,
  REVIEW_SHARE_TOKEN_ROTATED,
} from "../lib/share-link/review.ts"

const PUBLIC = `/s/${REVIEW_SHARE_TOKEN}`
const THEMES = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const

async function openPublic(page: Page, path = PUBLIC) {
  await page.goto(path, { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

test("signed-out share link shows Lisbon plans without edit controls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPublic(page)
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()
  await expect(page.getByText("View-only trip")).toBeVisible()
  await expect(page.getByText("TAP to Lisbon").first()).toBeVisible()
  await expect(page.getByText("Alfama apartment").first()).toBeVisible()
  await page.getByText("TAP to Lisbon").first().click()
  await expect(page.getByRole("dialog").getByText("4:40 PM – 10:55 AM")).toBeVisible()
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click()
  await expect(page.getByRole("button", { name: "Invite" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Add/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0)
  await expect(page.getByText("blake.noodleman@example.test")).toHaveCount(0)
  await expect(page.getByText("Lockbox")).toHaveCount(0)

  const titleFont = await page.locator(".trip-cover__title").evaluate((node) => {
    const style = getComputedStyle(node)
    return { family: style.fontFamily, weight: style.fontWeight, style: style.fontStyle }
  })
  expect(titleFont.family.toLowerCase()).toContain("archivo")
  expect(titleFont.weight).toBe("800")
  expect(titleFont.style).toBe("italic")

  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("button", { name: /Add something/ })).toHaveCount(0)
  await noSideScroll(page)
})

test("share link at 390px keeps list, month, today, and 44px targets", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openPublic(page, `${PUBLIC}?today=2026-11-19`)
  await expect(page.getByText("View-only trip")).toBeVisible()
  await expect(page.getByRole("heading", { name: /Cais do Sodré|Today|Lisbon/ }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Full trip" })).toBeVisible()
  await page.getByRole("button", { name: "Full trip" }).click()
  await expect(page.getByText("TAP to Lisbon").first()).toBeVisible()
  await page.getByRole("button", { name: "Month", exact: true }).click()
  await expect(page.getByRole("gridcell", { name: /staying in Alfama/ }).first()).toBeVisible()
  for (const name of ["List", "Month"] as const) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
  await noSideScroll(page)

  await page.setViewportSize({ width: 360, height: 800 })
  await noSideScroll(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  await noSideScroll(page)
})

test("revoked and rotated share tokens show the 404", async ({ page }) => {
  for (const token of [REVIEW_SHARE_TOKEN_REVOKED, REVIEW_SHARE_TOKEN_ROTATED, "not-a-real-token"]) {
    const response = await page.goto(`/s/${token}`, { waitUntil: "domcontentloaded" })
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "That page is not here." })).toBeVisible()
    const font = await page.locator("h1").evaluate((node) => {
      const style = getComputedStyle(node)
      return { family: style.fontFamily, weight: style.fontWeight, style: style.fontStyle }
    })
    expect(font.family.toLowerCase()).toContain("archivo")
    expect(font.weight).toBe("800")
    expect(font.style).toBe("italic")
  }
})

test("share link contrast holds on the five papers in light and dark", async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  test.skip(testInfo.project.name !== "chromium" && testInfo.project.name !== "mobile-webkit", "Axe runs on Chromium and phone WebKit")
  for (const theme of THEMES) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      const query = theme ? `?theme=${theme}` : ""
      await openPublic(page, `${PUBLIC}${query}`)
      if (scheme === "dark") {
        await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 })
      }
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([])
    }
  }
})

test("invite sheet toggles, copies, and rotates the read-only link", async ({ page, context, browserName }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
  }
  await page.goto("/review?screen=invite", { waitUntil: "domcontentloaded" })
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Read-only link")).toBeVisible()
  await expect(dialog.getByText("Anyone with the link can view confirmed plans without signing in.")).toBeVisible()

  const toggle = dialog.getByRole("switch", { name: "Read-only link" })
  await expect.poll(async () => (await toggle.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
  await expect.poll(async () => (await toggle.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44)
  await toggle.click()
  await expect(dialog.locator("#read-only-url")).toContainText(`/s/${REVIEW_SHARE_TOKEN}`)

  const copy = dialog.getByRole("button", { name: "Copy link" })
  await expect.poll(async () => (await copy.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
  await copy.click()
  await expect(dialog.getByRole("button", { name: "Read-only link copied" })).toBeVisible()

  const rotate = dialog.getByRole("button", { name: "Rotate link" })
  await expect.poll(async () => (await rotate.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
  await rotate.click()
  await expect(dialog.locator("#read-only-url")).toContainText(`/s/${REVIEW_SHARE_TOKEN_ROTATED}`)

  await toggle.click()
  await expect(dialog.locator("#read-only-url")).toHaveCount(0)
  const overflow = await dialog.evaluate((node) => node.scrollWidth > node.clientWidth + 1)
  expect(overflow).toBe(false)
})
