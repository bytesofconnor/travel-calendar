import { expect, test, type Page } from "@playwright/test"

async function sheetMetrics(page: Page) {
  return page.evaluate(() => {
    const pageEl = document.documentElement
    const dialog = document.querySelector<HTMLElement>("[data-slot=dialog-content]")
    const body = dialog?.querySelector<HTMLElement>(".overflow-y-auto") ?? null
    const submit = dialog?.querySelector<HTMLElement>("button[type=submit]") ?? null
    const faces = [...(dialog?.querySelectorAll<HTMLElement>(".who-face") ?? [])]
    const tops = faces.map((face) => Math.round(face.getBoundingClientRect().top))
    const submitBox = submit?.getBoundingClientRect()
    const time = dialog?.querySelector<HTMLElement>("#plan-time, #plan-depart")
    const timeBox = time?.getBoundingClientRect()
    const dialogBox = dialog?.getBoundingClientRect()
    const date = dialog?.querySelector<HTMLInputElement>("input[type=date]")
    return {
      pageScroll: pageEl.scrollWidth,
      pageClient: pageEl.clientWidth,
      dialogScroll: dialog?.scrollWidth ?? 0,
      dialogClient: dialog?.clientWidth ?? 0,
      bodyScrollW: body?.scrollWidth ?? 0,
      bodyClientW: body?.clientWidth ?? 0,
      bodyScrollH: body?.scrollHeight ?? 0,
      bodyClientH: body?.clientHeight ?? 0,
      faceSpread: tops.length ? Math.max(...tops) - Math.min(...tops) : 99,
      faceCount: faces.length,
      submitTop: submitBox?.top ?? -1,
      submitBottom: submitBox?.bottom ?? 9999,
      submitHeight: submitBox?.height ?? 0,
      viewportHeight: window.innerHeight,
      timeRight: timeBox?.right ?? 0,
      dialogRight: dialogBox?.right ?? 0,
      dateFont: date ? Number.parseFloat(getComputedStyle(date).fontSize) : 0,
      credit: [...(dialog?.querySelectorAll("p") ?? [])].some((node) =>
        (node.textContent ?? "").includes("Cities by Open-Meteo"),
      ),
    }
  })
}

test("the add activity sheet fits a phone", async ({ page }) => {
  const sizes = [
    { width: 320, height: 568, fit: false },
    { width: 375, height: 667, fit: true },
    { width: 390, height: 664, fit: true },
  ]

  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto("/review?screen=add&party=5", { waitUntil: "domcontentloaded" })
    const dialog = page.getByRole("dialog", { name: "Add an activity" })
    await expect(dialog).toBeVisible()
    const fit = await sheetMetrics(page)
    expect(fit.pageScroll, `${size.width} page`).toBeLessThanOrEqual(fit.pageClient)
    expect(fit.dialogScroll, `${size.width} dialog`).toBeLessThanOrEqual(fit.dialogClient)
    expect(fit.bodyScrollW, `${size.width} body`).toBeLessThanOrEqual(fit.bodyClientW)
    expect(fit.timeRight, `${size.width} time`).toBeLessThanOrEqual(fit.dialogRight + 1)
    expect(fit.faceCount, `${size.width} faces`).toBe(4)
    expect(fit.faceSpread, `${size.width} face row`).toBeLessThan(2)
    expect(fit.credit, `${size.width} credit`).toBe(false)
    expect(fit.dateFont, `${size.width} date font`).toBeGreaterThanOrEqual(16)
    if (size.fit) {
      expect(fit.bodyScrollH, `${size.width} body height`).toBeLessThanOrEqual(fit.bodyClientH + 1)
    }
    expect(fit.submitHeight, `${size.width} submit`).toBeGreaterThanOrEqual(44)
    expect(fit.submitTop, `${size.width} submit top`).toBeGreaterThanOrEqual(0)
    expect(fit.submitBottom, `${size.width} submit bottom`).toBeLessThanOrEqual(fit.viewportHeight + 1)
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport()
    await expect(dialog.getByRole("button", { name: "Add activity" })).toBeInViewport()
  }

  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto("/review?screen=edit&party=5", { waitUntil: "domcontentloaded" })
  const edit = page.getByRole("dialog", { name: "Edit activity" })
  await expect(edit).toBeVisible()
  const edited = await sheetMetrics(page)
  expect(edited.pageScroll).toBeLessThanOrEqual(edited.pageClient)
  expect(edited.dialogScroll).toBeLessThanOrEqual(edited.dialogClient)
  expect(edited.bodyScrollW).toBeLessThanOrEqual(edited.bodyClientW)
  expect(edited.submitBottom).toBeLessThanOrEqual(edited.viewportHeight + 1)
  await expect(edit.getByRole("button", { name: "Save", exact: true })).toBeInViewport()

  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto("/review?screen=add&party=5", { waitUntil: "domcontentloaded" })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px"
  })
  const large = await sheetMetrics(page)
  expect(large.pageScroll).toBeLessThanOrEqual(large.pageClient)
  expect(large.dialogScroll).toBeLessThanOrEqual(large.dialogClient)
  expect(large.bodyScrollW).toBeLessThanOrEqual(large.bodyClientW)

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.zoom = "4"
  })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))),
  )
  const zoomed = await sheetMetrics(page)
  expect(zoomed.pageScroll).toBeLessThanOrEqual(zoomed.pageClient + 1)
  expect(zoomed.dialogScroll).toBeLessThanOrEqual(zoomed.dialogClient + 1)
  expect(zoomed.bodyScrollW).toBeLessThanOrEqual(zoomed.bodyClientW + 1)
})
