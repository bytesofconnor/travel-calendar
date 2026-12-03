import { mkdirSync } from "node:fs"

import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Locator, type Page } from "@playwright/test"

mkdirSync("/opt/cursor/artifacts", { recursive: true })

const shots = "/opt/cursor/artifacts"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width - 1 && a.x + a.width > b.x + 1 && a.y < b.y + b.height - 1 && a.y + a.height > b.y + 1
}

async function box(locator: Locator) {
  const value = await locator.boundingBox()
  if (!value) throw new Error("missing box")
  return value
}

test("a booking link names the site and save sits clear of edit", async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const detail = page.getByRole("dialog", { name: "Alfama apartment" })
  const booking = detail.getByRole("link", { name: /booking\.com/ })
  await expect(booking).toBeVisible()
  await expect(booking).toHaveAttribute("target", "_blank")
  await expect(booking).toHaveAttribute("rel", /noopener/)
  await expect(booking.locator("svg")).toBeVisible()
  await expect(detail.getByRole("link", { name: /^Booking\b/ })).toHaveCount(0)
  await expect(detail.getByText(/hotel\/pt\/alfama/)).toHaveCount(0)
  const note = detail.getByRole("link", { name: /airbnb\.com/ })
  await expect(note).toBeVisible()
  await expect(note).toHaveAttribute("target", "_blank")
  await expect(note).toHaveAttribute("rel", /noopener/)
  const bookingBox = await box(booking)
  expect(bookingBox.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  if (testInfo.project.name === "chromium") {
    await detail.screenshot({ path: `${shots}/after-booking-link-390.png` })
  }

  const edit = detail.getByRole("button", { name: "Edit", exact: true })
  const editBox = await box(edit)
  expect(editBox.height).toBeGreaterThanOrEqual(44)
  expect(editBox.width).toBeGreaterThanOrEqual(44)
  await edit.click()
  const editing = page.getByRole("dialog", { name: "Edit stay" })
  const save = editing.getByRole("button", { name: "Save", exact: true })
  const cancel = editing.getByRole("button", { name: "Cancel", exact: true })
  await expect(save).toBeDisabled()
  await page.mouse.click(editBox.x + editBox.width / 2, editBox.y + editBox.height / 2)
  await expect(editing.getByRole("heading", { name: "Edit stay" })).toBeVisible()
  await expect(editing.getByText("Delete this plan?")).toHaveCount(0)
  const saveBox = await box(save)
  const cancelBox = await box(cancel)
  expect(overlaps(editBox, saveBox)).toBe(false)
  expect(saveBox.x + saveBox.width).toBeLessThanOrEqual(editBox.x + 1)
  expect(cancelBox.x).toBeGreaterThanOrEqual(saveBox.x + saveBox.width - 1)
  expect(cancelBox.x - (saveBox.x + saveBox.width)).toBeLessThanOrEqual(16)
  expect(saveBox.height).toBeGreaterThanOrEqual(44)
  expect(cancelBox.height).toBeGreaterThanOrEqual(44)
  await expect(save).toBeEnabled()
  if (testInfo.project.name === "chromium") {
    await editing.screenshot({ path: `${shots}/after-edit-save-390.png` })
  }

  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const wide = page.getByRole("dialog", { name: "Alfama apartment" })
  await expect(wide.getByRole("link", { name: /booking\.com/ })).toBeVisible()
  if (testInfo.project.name === "chromium") {
    await wide.screenshot({ path: `${shots}/after-booking-link-desktop.png` })
  }
  const wideEdit = await box(wide.getByRole("button", { name: "Edit", exact: true }))
  await wide.getByRole("button", { name: "Edit", exact: true }).click()
  const wideDialog = page.getByRole("dialog", { name: "Edit stay" })
  const wideSaveButton = wideDialog.getByRole("button", { name: "Save", exact: true })
  await expect(wideSaveButton).toBeDisabled()
  const wideSave = await box(wideSaveButton)
  expect(overlaps(wideEdit, wideSave)).toBe(false)
  expect(wideSave.x + wideSave.width).toBeLessThanOrEqual(wideEdit.x + 1)
  await expect(wideSaveButton).toBeEnabled()
  if (testInfo.project.name === "chromium") {
    await wideDialog.screenshot({ path: `${shots}/after-edit-save-desktop.png` })
  }
})

test("edit save stays on screen at large text and zoom", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=edit-stay", { waitUntil: "domcontentloaded" })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  const dialog = page.getByRole("dialog", { name: "Edit stay" })
  await expect(dialog.getByRole("button", { name: "Save", exact: true })).toBeEnabled()
  const crowded = await page.evaluate(() => {
    const dialog = document.querySelector("[data-slot=dialog-content]")
    const save = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Save")
    return {
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : 99,
      height: save?.getBoundingClientRect().height ?? 0,
    }
  })
  expect(crowded.page).toBeLessThanOrEqual(1)
  expect(crowded.dialog).toBeLessThanOrEqual(1)
  expect(crowded.height).toBeGreaterThanOrEqual(44)

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "4"
  })
  const zoomed = await page.evaluate(() => {
    const dialog = document.querySelector("[data-slot=dialog-content]")
    return {
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : 99,
    }
  })
  expect(zoomed.page).toBeLessThanOrEqual(1)
  expect(zoomed.dialog).toBeLessThanOrEqual(1)
})

test("the booking link keeps contrast on each theme paper", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  test.skip(testInfo.project.name !== "chromium" && testInfo.project.name !== "webkit", "theme contrast runs on Chromium and WebKit")
  test.setTimeout(120_000)
  const themes = ["", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"]
  for (const theme of themes) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await page.setViewportSize({ width: 390, height: 844 })
      const query = theme ? `&theme=${theme}` : ""
      await page.goto(`/review?screen=trip${query}`, { waitUntil: "domcontentloaded" })
      await ready(page)
      if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
      await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
      const dialog = page.getByRole("dialog", { name: "Alfama apartment" })
      await expect(dialog.getByRole("link", { name: /booking\.com/ })).toBeVisible()
      let results = await new AxeBuilder({ page }).include("[data-plan-dialog]").analyze()
      if (results.violations.some((violation) => violation.id === "color-contrast")) {
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        results = await new AxeBuilder({ page }).include("[data-plan-dialog]").analyze()
      }
      expect(results.violations, `${theme || "default"} ${scheme}`).toEqual([])
      await page.keyboard.press("Escape")
    }
  }
})
