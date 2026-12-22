import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"

const retired = [
  ".landing-display",
  ".landing-chip",
  ".landing-quote",
  ".landing-shell",
  ".landing-widget",
  ".mara-app-shell",
  ".mara-atmosphere",
  ".mara-topbar",
  ".mara-content-panel",
  ".mara-tab-strip",
  ".mara-footer",
  ".mara-surface",
  ".mara-halo",
]

test("unused landing and mara rules are gone, and live screens still render", async ({ page }) => {
  const css = readFileSync("app/globals.css", "utf8")
  for (const selector of retired) {
    expect(css, selector).not.toContain(selector)
  }
  expect(css).toContain(".mara-segment")
  expect(css).toContain(".mara-empty")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })

  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Make the most of your next jaunt." })).toBeVisible()

  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Lisbon '26" })).toBeVisible()

  await page.goto("/review?screen=create", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible()

  await page.goto("/review?screen=join", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Join a trip" })).toBeVisible()
})
