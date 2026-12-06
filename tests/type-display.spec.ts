import { expect, test, type Page } from "@playwright/test"

async function displayFace(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      family: style.fontFamily,
      weight: style.fontWeight,
      style: style.fontStyle,
      stretch: style.fontStretch,
    }
  })
}

function expectArchivo(face: { family: string; weight: string; style: string; stretch: string }) {
  expect(face.family.toLowerCase()).toContain("archivo")
  expect(face.family.toLowerCase()).not.toContain("dm sans")
  expect(Number(face.weight)).toBe(800)
  expect(face.style).toBe("italic")
  expect(Number.parseFloat(face.stretch)).toBe(110)
}

test("screen titles use Archivo ExtraBold italic", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "webkit" && testInfo.project.name !== "mobile-webkit", "Display type runs on WebKit")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })

  const screens = [
    { path: "/review?screen=trip", selector: ".trip-cover__title", ready: "Lisbon" },
    { path: "/no-such-page", selector: "h1", ready: "not here" },
    { path: "/privacy", selector: "h1", ready: "Privacy" },
    { path: "/terms", selector: "h1", ready: "Terms" },
  ]
  for (const screen of screens) {
    await page.goto(screen.path, { waitUntil: "domcontentloaded" })
    await expect(page.locator(screen.selector).first()).toContainText(new RegExp(screen.ready, "i"))
    expectArchivo(await displayFace(page, screen.selector))
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }

  await page.setViewportSize({ width: 360, height: 844 })
  await page.goto("/review?screen=trip", { waitUntil: "domcontentloaded" })
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" })
  await expect(page.locator(".trip-cover__title")).toBeVisible()
  const zoomed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(zoomed).toBeLessThanOrEqual(1)
})
