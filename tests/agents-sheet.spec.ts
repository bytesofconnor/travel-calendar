import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

async function ready(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.uiReady === "true")
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function headerHeight(page: Page) {
  return page.evaluate(() => {
    const cover = document.querySelector(".trip-cover")?.getBoundingClientRect().height ?? 0
    const toolbar = document.querySelector("[data-trip-toolbar]")?.getBoundingClientRect().height ?? 0
    return Math.round(cover + toolbar)
  })
}

async function openAgentsFromMenu(page: Page) {
  await page.getByRole("button", { name: "More actions" }).click()
  await page.getByRole("menuitem", { name: "Agents" }).click()
  const dialog = page.getByRole("dialog", { name: "Agents" })
  await expect(dialog).toBeVisible()
  return dialog
}

async function expectTargets(dialog: ReturnType<Page["getByRole"]>) {
  const close = dialog.getByRole("button", { name: "Close" })
  await close.scrollIntoViewIfNeeded()
  const closeBox = await close.boundingBox()
  expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(44)

  const nameField = dialog.getByLabel("Agent name")
  if ((await nameField.count()) > 0) {
    await nameField.scrollIntoViewIfNeeded()
    const nameBox = await nameField.boundingBox()
    expect(nameBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  }

  for (const name of ["Add agent", "Copy token", "MCP config", "Copy snippet", "Revoke"]) {
    const control = dialog.getByRole("button", { name })
    if ((await control.count()) === 0) continue
    await control.first().scrollIntoViewIfNeeded()
    const box = await control.first().boundingBox()
    expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(44)
    expect(box?.width ?? 0, name).toBeGreaterThanOrEqual(44)
  }

  const switches = dialog.getByRole("switch")
  const switchCount = await switches.count()
  for (let index = 0; index < switchCount; index += 1) {
    const toggle = switches.nth(index)
    await toggle.scrollIntoViewIfNeeded()
    const box = await toggle.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
  }
}

test("agents sheet opens from more actions at 390 and 1280", async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size)
    await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
    await ready(page)
    expect(await headerHeight(page)).toBeLessThan(252)
    const dialog = await openAgentsFromMenu(page)
    await expect(dialog.getByRole("heading", { name: "Agents" })).toBeVisible()
    const titleFace = await dialog.getByRole("heading", { name: "Agents" }).evaluate((node) => {
      const style = getComputedStyle(node)
      return {
        family: style.fontFamily,
        weight: style.fontWeight,
        italic: style.fontStyle,
        stretch: style.fontStretch,
      }
    })
    expect(titleFace.family.toLowerCase()).toContain("archivo")
    expect(Number(titleFace.weight)).toBe(800)
    expect(titleFace.italic).toBe("italic")
    expect(Number.parseFloat(titleFace.stretch)).toBe(110)
    await expect(dialog.getByPlaceholder("Grok Bot or Claude")).toBeVisible()
    await expect(dialog.getByRole("button", { name: "Add agent" })).toBeVisible()
    const sheetOverflow = await dialog.evaluate((node) => node.scrollWidth > node.clientWidth + 1)
    expect(sheetOverflow).toBe(false)
    expect(await overflow(page)).toBeLessThanOrEqual(1)
    await page.keyboard.press("Escape")
  }
})

test("owner can mint, copy, confirm, and revoke an agent", async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size)
    await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
    await ready(page)
    const dialog = await openAgentsFromMenu(page)

    await dialog.getByPlaceholder("Grok Bot or Claude").fill("Grok Bot")
    await dialog.getByRole("button", { name: "Add agent" }).click()
    await expect(dialog.getByText("Copy this token now. It is shown only once.")).toBeVisible()
    const token = (await dialog.getByLabel("Agent token").textContent())?.trim() ?? ""
    expect(token.startsWith("tg_")).toBe(true)
    const tokenBox = await dialog.getByLabel("Agent token").boundingBox()
    const viewport = page.viewportSize()
    expect(tokenBox).not.toBeNull()
    expect((tokenBox?.y ?? 0) + (tokenBox?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 1)

    await dialog.getByRole("button", { name: "Copy token" }).click()
    await expect(page.getByText("Copied", { exact: true }).first()).toBeVisible()

    await dialog.getByRole("button", { name: "MCP config" }).click()
    await expect(dialog.getByText("Trip: Lisbon '26. Trip id: trip_lisbon.")).toBeVisible()
    const snippet = dialog.locator("pre")
    await expect(snippet).toBeVisible()
    await expect(snippet).toContainText(token)
    await expect(snippet).toContainText("TRAVEL_CALENDAR_SITE_URL")
    await dialog.getByRole("button", { name: "Copy snippet" }).click()
    await expect(page.getByText("Copied", { exact: true }).first()).toBeVisible()

    const grok = dialog.locator("[data-grant]").filter({ hasText: "Grok Bot" })
    await expect(grok.getByText("Confirm off", { exact: true })).toBeVisible()
    await grok.getByRole("switch", { name: "Confirm for Grok Bot" }).click()
    await expect(grok.getByRole("switch", { name: "Confirm for Grok Bot" })).toBeChecked()
    await expect(grok.getByText("Confirm on", { exact: true })).toBeVisible()
    await expect(grok.getByText("read · propose · confirm")).toBeVisible()
    await grok.getByRole("button", { name: "Revoke" }).click()
    await expect(grok.getByText("Revoked")).toBeVisible()
    await expect(grok.getByRole("button", { name: "Revoke" })).toHaveCount(0)
    await expect(dialog.getByLabel("Agent token")).toHaveCount(0)

    await expectTargets(dialog)

    await dialog.getByRole("button", { name: "Close" }).click()
    await expect(dialog).toHaveCount(0)
    const reopened = await openAgentsFromMenu(page)
    await expect(reopened.getByLabel("Agent token")).toHaveCount(0)
    await expect(reopened.getByText(token)).toHaveCount(0)
  }
})

test("a viewer can open agents and cannot add, toggle, or revoke", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/review?screen=agents&role=viewer", { waitUntil: "domcontentloaded" })
  await ready(page)
  const dialog = page.getByRole("dialog", { name: "Agents" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText("You can see the agents on this trip. You cannot add, change, or revoke them.")).toBeVisible()
  await expect(dialog.getByText("Lisbon helper")).toBeVisible()
  await expect(dialog.getByPlaceholder("Grok Bot or Claude")).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: "Add agent" })).toHaveCount(0)
  await expect(dialog.getByRole("switch")).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: "Revoke" })).toHaveCount(0)
  const close = dialog.getByRole("button", { name: "Close" })
  const closeBox = await close.boundingBox()
  expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(44)
})

test("agents sheet stays on screen at 360 and 390, including 200% text", async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/review?screen=agents", { waitUntil: "domcontentloaded" })
    await ready(page)
    const dialog = page.getByRole("dialog", { name: "Agents" })
    await expect(dialog).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(1)
    const sheetOverflow = await dialog.evaluate((node) => node.scrollWidth > node.clientWidth + 1)
    expect(sheetOverflow).toBe(false)

    await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
    await expect(dialog.getByRole("heading", { name: "Agents" })).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(1)
    const scaledOverflow = await dialog.evaluate((node) => node.scrollWidth > node.clientWidth + 1)
    expect(scaledOverflow).toBe(false)

    await page.addStyleTag({ content: ":root { --safe-bottom: 34px !important; }" })
    expect(await overflow(page)).toBeLessThanOrEqual(1)
    const insetOverflow = await dialog.evaluate((node) => node.scrollWidth > node.clientWidth + 1)
    expect(insetOverflow).toBe(false)
  }
})

test("agents sheet keeps contrast in light, dark, and each theme pack", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "firefox", "axe-core crashes Firefox 159")
  const themes = [
    { path: "/review?screen=agents", scheme: "light" as const },
    { path: "/review?screen=agents", scheme: "dark" as const },
    { path: "/review?screen=agents&theme=golden-hour", scheme: "light" as const },
    { path: "/review?screen=agents&theme=golden-hour", scheme: "dark" as const },
    { path: "/review?screen=agents&theme=dusk-rose", scheme: "light" as const },
    { path: "/review?screen=agents&theme=dusk-rose", scheme: "dark" as const },
    { path: "/review?screen=agents&theme=coastal-infra", scheme: "light" as const },
    { path: "/review?screen=agents&theme=coastal-infra", scheme: "dark" as const },
    { path: "/review?screen=agents&theme=sage-coast", scheme: "light" as const },
    { path: "/review?screen=agents&theme=sage-coast", scheme: "dark" as const },
  ]
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: "reduce" })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(theme.path, { waitUntil: "domcontentloaded" })
    await ready(page)
    const dialog = page.getByRole("dialog", { name: "Agents" })
    await expect(dialog).toBeVisible()
    if (theme.scheme === "dark") {
      const revoke = dialog.getByRole("button", { name: "Revoke" }).first()
      await revoke.scrollIntoViewIfNeeded()
      const contrast = await revoke.evaluate((node) => {
        const style = getComputedStyle(node)
        const sheet = node.closest('[role="dialog"]')
        const sheetBg = sheet ? getComputedStyle(sheet).backgroundColor : style.backgroundColor
        return { border: style.borderTopColor, sheetBg, color: style.color }
      })
      expect(contrast.border, `${theme.path} dark revoke border`).not.toBe(contrast.sheetBg)
      expect(contrast.border).not.toMatch(/0\.22/)
    }
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
    expect(results.violations, `${theme.path} ${theme.scheme}`).toEqual([])
  }
})
