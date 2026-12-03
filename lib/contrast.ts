/** WCAG 2 relative luminance. Hex goes through sRGB. Oklch goes through linear sRGB. */

function srgbChannel(channel: number): number {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export function hexLuminance(hex: string): number {
  const match = hex.trim().match(/^#([0-9a-fA-F]{6})$/)
  if (!match) throw new Error(`Expected #RRGGBB, got ${hex}`)
  const raw = match[1]
  const red = srgbChannel(Number.parseInt(raw.slice(0, 2), 16))
  const green = srgbChannel(Number.parseInt(raw.slice(2, 4), 16))
  const blue = srgbChannel(Number.parseInt(raw.slice(4, 6), 16))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Linear sRGB from OKLab, then the WCAG dot product. Matches lib/person-hue.test.mts. */
export function oklchLuminance(l: number, c: number, hDegrees: number): number {
  const hue = (hDegrees * Math.PI) / 180
  const a = c * Math.cos(hue)
  const b = c * Math.sin(hue)
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = l - 0.0894841775 * a - 1.291485548 * b
  const linL = l_ ** 3
  const linM = m_ ** 3
  const linS = s_ ** 3
  const red = clamp01(4.0767416621 * linL - 3.3077115913 * linM + 0.2309699292 * linS)
  const green = clamp01(-1.2684380046 * linL + 2.6097574011 * linM - 0.3413193965 * linS)
  const blue = clamp01(-0.0041960863 * linL - 0.7034186147 * linM + 1.707614701 * linS)
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

export function contrastRatio(lighterOrDarker: number, other: number): number {
  const lighter = Math.max(lighterOrDarker, other)
  const darker = Math.min(lighterOrDarker, other)
  return (lighter + 0.05) / (darker + 0.05)
}

export function contrastHex(left: string, right: string): number {
  return contrastRatio(hexLuminance(left), hexLuminance(right))
}

export function contrastOklchOnHex(
  color: { l: number; c: number; h: number },
  hex: string,
): number {
  return contrastRatio(oklchLuminance(color.l, color.c, color.h), hexLuminance(hex))
}
