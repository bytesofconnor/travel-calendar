import { mkdirSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

mkdirSync("/opt/cursor/artifacts", { recursive: true })

const shots = "/opt/cursor/artifacts"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function scheme(page: Page, value: "light" | "dark") {
  await page.emulateMedia({ colorScheme: value, reducedMotion: "reduce" })
  if (value === "dark") await expect(page.locator("html")).toHaveClass(/dark/)
}

test("the phone header keeps a gap under the cover stripe", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip&party=5", { waitUntil: "domcontentloaded" })
  await ready(page)
  await scheme(page, "light")
  const gap = await page.evaluate(() => {
    const stripe = document.querySelector(".spectrum-hairline")?.getBoundingClientRect()
    const list = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "List")
    if (!stripe || !list) return -1
    return Math.round(list.getBoundingClientRect().top - stripe.bottom)
  })
  expect(gap).toBeGreaterThanOrEqual(12)
  expect(gap).toBeLessThanOrEqual(16)
  const header = await page.evaluate(() => {
    const cover = document.querySelector(".trip-cover")?.getBoundingClientRect().height ?? 0
    const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect().height ?? 0
    return Math.round(cover + toolbar)
  })
  expect(header).toBeLessThan(252)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-header-390-light.png`, clip: { x: 0, y: 0, width: 390, height: 280 } })
  }

  await scheme(page, "dark")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-header-390-dark.png`, clip: { x: 0, y: 0, width: 390, height: 280 } })
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await scheme(page, "light")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-header-desktop-light.png`, clip: { x: 0, y: 0, width: 1280, height: 220 } })
  }
  await scheme(page, "dark")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-header-desktop-dark.png`, clip: { x: 0, y: 0, width: 1280, height: 220 } })
  }
})

test("a plan detail links the booking url and the focus ring stays in the header", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await scheme(page, "light")
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const dialog = page.getByRole("dialog", { name: "Alfama apartment" })
  await expect(dialog.getByText("Stay", { exact: true })).toBeVisible()
  await expect(dialog.getByText(/Nov 18/)).toBeVisible()
  await expect(dialog.locator(".plan-detail__place")).toHaveText("Alfama, Lisbon")
  await expect(dialog.getByText("Everyone")).toBeVisible()
  await expect(dialog.getByText("Blake Noodleman")).toBeVisible()
  const booking = dialog.getByRole("link", { name: /booking\.com/ })
  await expect(booking).toBeVisible()
  await expect(booking).toHaveAttribute("target", "_blank")
  await expect(booking).toHaveAttribute("rel", /noopener/)
  await expect(dialog.getByRole("link", { name: /^Booking\b/ })).toHaveCount(0)
  await expect(dialog.getByText(/hotel\/pt\/alfama/)).toHaveCount(0)
  await expect(dialog.getByRole("link", { name: /airbnb\.com/ })).toHaveCount(1)
  if (testInfo.project.name === "chromium") {
    await dialog.screenshot({ path: `${shots}/after-detail-390-light.png` })
  }

  const close = dialog.getByRole("button", { name: "Close" })
  const clicked = await close.evaluate((element) => {
    ;(element as HTMLElement).focus({ focusVisible: false })
    const style = getComputedStyle(element)
    return { style: style.outlineStyle, width: style.outlineWidth }
  })
  expect(clicked.style === "none" || clicked.width === "0px").toBe(true)

  await close.evaluate((element) => {
    const el = element as HTMLElement
    el.blur()
    el.focus({ focusVisible: true })
  })
  const gap = await close.evaluate((element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    const header = element.closest("[data-slot=dialog-content]")?.querySelector("[data-slot=dialog-header]")
    if (!(header instanceof HTMLElement)) throw new Error("missing header")
    const head = header.getBoundingClientRect()
    const offset = Number.parseFloat(style.outlineOffset) || 0
    const width = Number.parseFloat(style.outlineWidth) || 0
    const ringBottom = rect.bottom + (offset > 0 ? offset + width : 0)
    return { gap: Math.round(head.bottom - ringBottom), outline: style.outlineStyle, width: rect.width, height: rect.height }
  })
  expect(gap.outline).not.toBe("none")
  expect(gap.gap).toBeGreaterThanOrEqual(6)
  expect(gap.width).toBeGreaterThanOrEqual(44)
  expect(gap.height).toBeGreaterThanOrEqual(44)
  if (testInfo.project.name === "chromium") {
    await dialog.screenshot({ path: `${shots}/after-close-focus-390-light.png` })
  }

  await page.getByRole("button", { name: "Edit", exact: true }).click()
  await expect(page.getByRole("dialog").getByText("Shows as booking.com")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  await scheme(page, "dark")
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const dark = page.getByRole("dialog", { name: "Alfama apartment" })
  await expect(dark.getByRole("link", { name: /booking\.com/ })).toBeVisible()
  await expect(dark.getByRole("link", { name: /airbnb\.com/ })).toBeVisible()
  if (testInfo.project.name === "chromium") {
    await dark.screenshot({ path: `${shots}/after-detail-390-dark.png` })
  }
  await dark.getByRole("button", { name: "Close" }).evaluate((element) => {
    const el = element as HTMLElement
    el.blur()
    el.focus({ focusVisible: true })
  })
  if (testInfo.project.name === "chromium") {
    await dark.screenshot({ path: `${shots}/after-close-focus-390-dark.png` })
  }
  await page.keyboard.press("Escape")

  await page.setViewportSize({ width: 1280, height: 800 })
  await scheme(page, "light")
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  const wide = page.getByRole("dialog", { name: "Alfama apartment" })
  if (testInfo.project.name === "chromium") {
    await wide.screenshot({ path: `${shots}/after-detail-desktop-light.png` })
  }
  await page.keyboard.press("Escape")
  await scheme(page, "dark")
  await page.getByRole("button", { name: /Stay: Alfama apartment/ }).first().click()
  if (testInfo.project.name === "chromium") {
    await page.getByRole("dialog", { name: "Alfama apartment" }).screenshot({ path: `${shots}/after-detail-desktop-dark.png` })
  }
})

test("the feed scope is mine, everyone, or one person", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await ready(page)
  await scheme(page, "light")

  const mine = page.getByRole("button", { name: "Mine", exact: true })
  const everyone = page.getByRole("button", { name: "Everyone", exact: true })
  const me = page.getByRole("button", { name: "Blake, you, showing their plans" })
  const mom = page.getByRole("button", { name: "Gus, show their plans" })
  await expect(mine).toHaveAttribute("aria-pressed", "true")
  await expect(everyone).toHaveAttribute("aria-pressed", "false")
  await expect(me).toHaveAttribute("aria-pressed", "true")
  await expect(me).toHaveAttribute("aria-current", "true")
  await expect(mom).toHaveAttribute("aria-pressed", "false")
  const minePaint = await page.evaluate(() => {
    const paint = (name: string) => {
      const node = [...document.querySelectorAll("button")].find((button) => button.getAttribute("aria-label") === name)
      return node ? getComputedStyle(node).backgroundColor : ""
    }
    return { you: paint("Blake, you, showing their plans"), mom: paint("Gus, show their plans") }
  })
  expect(minePaint.you).not.toBe(minePaint.mom)
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-mine-390-light.png`, clip: { x: 0, y: 0, width: 390, height: 360 } })
  }

  await everyone.click()
  await expect(everyone).toHaveAttribute("aria-pressed", "true")
  await expect(mine).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByRole("button", { name: "Blake, you, show their plans" })).toHaveAttribute("aria-pressed", "false")
  await expect(page.locator(".traveler-face--selected")).toHaveCount(0)
  const youCue = await page.locator(".traveler-face--you").first().evaluate((element) => getComputedStyle(element, "::after").content)
  expect(youCue).toContain("you")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-everyone-390-light.png`, clip: { x: 0, y: 0, width: 390, height: 360 } })
  }

  await page.getByRole("button", { name: "Gus, show their plans" }).click()
  await expect(page.getByText("Gus's plans · 3 of 6")).toBeVisible()
  await expect(page.getByRole("button", { name: "Show everyone" })).toBeVisible()
  await expect(mine).toHaveAttribute("aria-pressed", "false")
  await expect(everyone).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByRole("button", { name: "Gus, showing their plans" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: "Gus, showing their plans" })).toHaveAttribute("aria-current", "true")
  await expect(page.getByRole("button", { name: "Blake, you, show their plans" })).toHaveAttribute("aria-pressed", "false")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-person-390-light.png`, clip: { x: 0, y: 0, width: 390, height: 420 } })
  }

  await scheme(page, "dark")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-person-390-dark.png`, clip: { x: 0, y: 0, width: 390, height: 420 } })
  }

  await page.getByRole("button", { name: "Show everyone" }).click()
  await expect(everyone).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByText("Gus's plans")).toHaveCount(0)

  await page.getByRole("button", { name: "Blake, you, show their plans" }).click()
  await expect(mine).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: "Blake, you, showing their plans" })).toHaveAttribute("aria-pressed", "true")

  await page.setViewportSize({ width: 1280, height: 800 })
  await scheme(page, "light")
  await page.getByRole("button", { name: "Gus, show their plans" }).click()
  await expect(page.getByText("Gus's plans · 3 of 6")).toBeVisible()
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-person-desktop-light.png`, clip: { x: 0, y: 0, width: 1280, height: 280 } })
  }
  await mine.click()
  await scheme(page, "dark")
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-mine-desktop-dark.png`, clip: { x: 0, y: 0, width: 1280, height: 240 } })
  }
  await everyone.click()
  if (testInfo.project.name === "chromium") {
    await page.screenshot({ path: `${shots}/after-filter-everyone-desktop-dark.png`, clip: { x: 0, y: 0, width: 1280, height: 240 } })
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})
