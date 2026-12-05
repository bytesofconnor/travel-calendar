import { chromium, firefox, webkit } from "@playwright/test"
import { mkdir } from "node:fs/promises"

const baseURL = process.env.LANDING_URL ?? "http://localhost:59316"
const out = "/opt/cursor/artifacts/landing"
await mkdir(out, { recursive: true })

const engines = [
  ["chromium", chromium],
  ["firefox", firefox],
  ["webkit", webkit],
]

async function paint(page, name) {
  const file = `${out}/${name}.png`
  await page.screenshot({ path: file })
  console.log(file)
}

for (const [name, engine] of engines) {
  const browser = await engine.launch()
  const page = await browser.newPage()
  await page.addInitScript(() => {
    window.addEventListener(
      "click",
      (event) => {
        const target = event.target
        if (!(target instanceof Element)) return
        if (target.closest(".landing-bar__sign, .landing-primary")) {
          event.preventDefault()
          event.stopPropagation()
        }
      },
      true,
    )
  })

  for (const width of [390, 1280]) {
    const height = width === 390 ? 844 : 900
    await page.setViewportSize({ width, height })
    await page.goto(baseURL, { waitUntil: "networkidle" })
    await page.getByRole("heading", { name: "Make the most of your next jaunt." }).waitFor()
    await paint(page, `${name}-${width}-rest`)

    const sign = page.getByRole("button", { name: "Sign in", exact: true })
    await sign.evaluate((element) => element.setAttribute("data-shot", "sign"))
    await sign.hover()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-hover-sign-in`)
    await page.mouse.down()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-pressed-sign-in`)
    await page.mouse.up()

    const hero = page.getByRole("button", { name: "Sign in with Google" }).first()
    await hero.evaluate((element) => element.setAttribute("data-shot", "hero"))
    await hero.hover()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-hover-google`)
    await page.mouse.down()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-pressed-google`)
    await page.mouse.up()

    const bottom = page.getByRole("button", { name: "Sign in with Google" }).nth(1)
    await bottom.scrollIntoViewIfNeeded()
    await bottom.evaluate((element) => element.setAttribute("data-shot", "bottom"))
    await bottom.hover()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-hover-google-bottom`)
    await page.mouse.down()
    await page.waitForTimeout(220)
    await paint(page, `${name}-${width}-pressed-google-bottom`)
    await page.mouse.up()
  }

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(baseURL, { waitUntil: "domcontentloaded" })
  const hero = page.getByRole("button", { name: "Sign in with Google" }).first()
  await hero.focus()
  await paint(page, `${name}-1280-focus-google`)
  await browser.close()
}

const sheet = await chromium.launch()
const page = await sheet.newPage({ viewport: { width: 1100, height: 1400 } })
await page.setContent(`<!doctype html>
<meta charset="utf-8">
<title>Jaunt icon sizes</title>
<style>
  body { margin: 0; padding: 32px; background: #d9d4c8; color: #0e0f12; font: 16px/1.4 "Segoe UI", sans-serif; }
  h1 { margin: 0 0 8px; font-size: 28px; }
  p { margin: 0 0 24px; }
  .row { display: flex; align-items: end; gap: 28px; margin-bottom: 28px; }
  figure { margin: 0; }
  img, svg { display: block; background: repeating-conic-gradient(#eee 0 25%, #ccc 0 50%) 0 0 / 16px 16px; }
  figcaption { margin-top: 8px; font-size: 13px; }
  .og { width: 600px; height: auto; }
</style>
<body>
  <h1>Jaunt mark</h1>
  <p>Warm white #F7F5EF J on ink #0E0F12.</p>
  <div class="row">
    <figure><img src="${baseURL}/favicon.svg" width="16" height="16" alt=""><figcaption>16 favicon</figcaption></figure>
    <figure><img src="${baseURL}/favicon.svg" width="32" height="32" alt=""><figcaption>32</figcaption></figure>
    <figure><img src="${baseURL}/icon-192.png" width="48" height="48" alt=""><figcaption>48</figcaption></figure>
    <figure><img src="${baseURL}/apple-touch-icon.png" width="180" height="180" alt=""><figcaption>180 apple</figcaption></figure>
    <figure><img src="${baseURL}/icon-192.png" width="192" height="192" alt=""><figcaption>192</figcaption></figure>
  </div>
  <div class="row">
    <figure><img src="${baseURL}/icon-512.png" width="256" height="256" alt=""><figcaption>512 squircle</figcaption></figure>
    <figure><img src="${baseURL}/icon-maskable-512.png" width="256" height="256" alt=""><figcaption>512 maskable</figcaption></figure>
  </div>
  <figure><img class="og" src="${baseURL}/og-image.png" alt=""><figcaption>1200×630 OG</figcaption></figure>
</body>`)
await page.waitForLoadState("networkidle")
await page.screenshot({ path: `${out}/icon-sizes.png`, fullPage: true })
console.log(`${out}/icon-sizes.png`)
await sheet.close()
