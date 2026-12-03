import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { renderDesignTokensCss } from "../lib/design-tokens-css.ts"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const cssPath = join(root, "app", "design-tokens.css")
const expected = renderDesignTokensCss()

if (process.argv.includes("--write")) {
  writeFileSync(cssPath, expected)
}

let actual: string
try {
  actual = readFileSync(cssPath, "utf8")
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? error.code : ""
  if (code === "ENOENT") {
    console.error("app/design-tokens.css is missing. Run pnpm design-tokens:write.")
    process.exit(1)
  }
  throw error
}

if (actual !== expected) {
  console.error("app/design-tokens.css does not match lib/design-tokens.ts. Run pnpm design-tokens:write.")
  process.exit(1)
}
