/**
 * Locked numbers for the bento landing and the Tile component.
 * app/design-tokens.css is generated from this file.
 * Theme-pack colors stay in lib/theme-pack-css.ts.
 */

export const tileRadiusPx = { outer: 20, pad: 12 } as const
export const tileInnerRadiusPx = tileRadiusPx.outer - tileRadiusPx.pad

/** Each unit is 3 columns of the 12-column grid. Landing rows use 2x1, 2x2, and 4x1 only. */
export const tileSpans = {
  "1x1": { columns: 3, rows: 1 },
  "1x2": { columns: 3, rows: 2 },
  "2x1": { columns: 6, rows: 1 },
  "2x2": { columns: 6, rows: 2 },
  "4x1": { columns: 12, rows: 1 },
} as const

export type TileSize = keyof typeof tileSpans
export const landingTileSizes = ["2x1", "2x2", "4x1"] as const satisfies readonly TileSize[]
export const tileVariants = ["light", "dark", "hills"] as const
export const tileStates = ["rest", "hover", "focus", "selected", "empty", "loading"] as const
export const tileSlots = ["kicker", "title", "body", "media", "footer"] as const

export const gridColumns = 12
export const gridGutterPx = 32

/** 4px index. A missing step is not a token yet. */
export const spacePx = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  8: 32,
  10: 40,
} as const

export const colors = {
  togetherSolid: "#DF7752",
  togetherInk: "#180804",
  railFlight: "#005892",
  railStay: "#553494",
  /** Light flight blue. #005892 is 2.47:1 on the default dark card, under 3:1. */
  railFlightDark: "#79C0F1",
  /** Light stay purple. #553494 is 2.03:1 on the default dark card, under 3:1. */
  railStayDark: "#BDA8FC",
  /** Paper swatch printed on the concept board. Not an app theme paper. */
  boardPaper: "#F5F4EF",
} as const

export const motion = {
  ease: "cubic-bezier(0.32, 0.72, 0, 1)",
  staggerMs: 50,
  dockMs: 480,
  ditherMs: 180,
  shiftPx: 8,
} as const

export const controlMinPx = 44
export const primaryButtonPx = 52
export const dockFadePx = 40
export const dockShadow = "0 10px 24px rgb(0 0 0 / 0.16)"
export const focusGapPx = 2
export const focusRingPx = 4
export const railWidthPx = 3
export const markDotPx = 7

export const typeUi = 'var(--font-dm-sans), "DM Sans", "Segoe UI", sans-serif'
export const typeDisplay = 'var(--font-instrument-serif), "Libre Baskerville", Georgia, serif'
