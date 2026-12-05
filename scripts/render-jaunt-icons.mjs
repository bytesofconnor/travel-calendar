import { chromium } from "@playwright/test"
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const mark =
  "M124 57h103l-23 98c-11 47-35 72-83 72-31 0-55-14-68-36l34-23c8 15 20 22 35 22 23 0 33-13 39-37l14-55h-75l24-41Z"

function pngIco(images) {
  const count = images.length
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)
  const entries = Buffer.alloc(16 * count)
  let offset = 6 + 16 * count
  for (let index = 0; index < count; index += 1) {
    const image = images[index]
    const at = index * 16
    entries.writeUInt8(image.width >= 256 ? 0 : image.width, at)
    entries.writeUInt8(image.height >= 256 ? 0 : image.height, at + 1)
    entries.writeUInt16LE(1, at + 4)
    entries.writeUInt16LE(32, at + 6)
    entries.writeUInt32LE(image.data.length, at + 8)
    entries.writeUInt32LE(offset, at + 12)
    offset += image.data.length
  }
  return Buffer.concat([header, entries, ...images.map((image) => image.data)])
}

const browser = await chromium.launch()
const page = await browser.newPage()

async function raster(svg, width, height, background) {
  await page.setViewportSize({ width, height })
  const sized = svg.replace("<svg ", `<svg width="${width}" height="${height}" `)
  const ground = background ? `background:${background}` : "background:transparent"
  await page.setContent(
    `<!doctype html><style>html,body{margin:0;width:${width}px;height:${height}px;${ground}}</style>${sized}`,
  )
  return page.screenshot({ omitBackground: !background, type: "png" })
}

function write(path, data) {
  writeFileSync(join(root, path), data)
}

const squircle = readFileSync(join(root, "public/favicon.svg"), "utf8")
const large = readFileSync(join(root, "public/icon-512.svg"), "utf8")
const maskable = readFileSync(join(root, "public/icon-maskable.svg"), "utf8")

const icon16 = await raster(squircle, 16, 16)
const icon32 = await raster(squircle, 32, 32)
const icon48 = await raster(squircle, 48, 48)
const ico = pngIco([
  { width: 16, height: 16, data: icon16 },
  { width: 32, height: 32, data: icon32 },
  { width: 48, height: 48, data: icon48 },
])
write("public/favicon.ico", ico)
write("app/favicon.ico", ico)
write("public/icon-light-32x32.png", icon32)
write("public/icon-dark-32x32.png", icon32)
write("app/icon.png", icon32)

const apple = await raster(squircle, 180, 180, "#0E0F12")
write("public/apple-touch-icon.png", apple)
write("public/apple-icon.png", apple)
write("app/apple-icon.png", apple)
write("public/icon-192.png", await raster(squircle, 192, 192))
write("public/icon-512.png", await raster(large, 512, 512))
write("public/icon-maskable-512.png", await raster(maskable, 512, 512, "#0E0F12"))

await page.setViewportSize({ width: 1200, height: 630 })
await page.setContent(`<!doctype html>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; }
  body {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    padding: 80px 96px;
    background: #F7F5EF;
    color: #0E0F12;
    font-family: system-ui, sans-serif;
  }
  .tile {
    display: flex;
    width: 220px;
    height: 220px;
    flex: none;
    align-items: center;
    justify-content: center;
    margin-right: 56px;
    border-radius: 48px;
    background: #0E0F12;
  }
  h1 { margin: 0; font-size: 84px; font-weight: 800; font-style: italic; line-height: 1; letter-spacing: -0.03em; }
  p { margin: 24px 0 0; font-size: 28px; line-height: 1.4; }
  .host { position: absolute; bottom: 48px; left: 96px; font-size: 20px; letter-spacing: 0.08em; }
</style>
<body>
  <div class="tile"><svg width="150" height="146" viewBox="51 55 178 174"><path fill="#F7F5EF" d="${mark}"/></svg></div>
  <div><h1>Jaunt Calendar</h1><p>One calendar for everyone on the trip.</p></div>
  <div class="host">jauntcal.app</div>
</body>`)
const og = await page.screenshot({ type: "png" })
write("public/og-image.png", og)
write("public/twitter-image.png", og)

await browser.close()
console.log("wrote jaunt icons")
