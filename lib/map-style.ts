import { MAP_ATTRIBUTION } from "./trip-location-map.ts"

type StyleSpecification = {
  version: 8
  name: string
  sources: Record<string, { type: "vector"; url: string; attribution: string }>
  glyphs: string
  layers: Array<Record<string, unknown> & { id: string; type: string; paint?: Record<string, unknown> }>
}

export type MapThemeMode = "light" | "dark"

export type MapThemeColors = {
  paper: string
  ink: string
  muted: string
  water: string
  park: string
  land: string
  building: string
  road: string
  roadCasing: string
  path: string
  label: string
  halo: string
  accent: string
  mode: MapThemeMode
}

export const THEME_PACK_IDS = ["default", "golden-hour", "dusk-rose", "coastal-infra", "sage-coast"] as const
export type MapThemePackId = (typeof THEME_PACK_IDS)[number]

const OPENFREEMAP_PLANET = "https://tiles.openfreemap.org/planet"
const OPENFREEMAP_GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf"

export function jauntMapStyle(colors: MapThemeColors): StyleSpecification {
  return {
    version: 8,
    name: `Jaunt ${colors.mode}`,
    sources: {
      openmaptiles: {
        type: "vector",
        url: OPENFREEMAP_PLANET,
        attribution: MAP_ATTRIBUTION,
      },
    },
    glyphs: OPENFREEMAP_GLYPHS,
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": colors.paper },
      },
      {
        id: "landcover",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        paint: { "fill-color": colors.land, "fill-opacity": 0.55 },
      },
      {
        id: "landuse",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landuse",
        filter: ["match", ["get", "class"], ["residential", "commercial", "industrial", "retail"], false, true],
        paint: { "fill-color": colors.muted, "fill-opacity": 0.28 },
      },
      {
        id: "park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "park",
        paint: { "fill-color": colors.park, "fill-opacity": 0.9 },
      },
      {
        id: "building",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 14,
        paint: { "fill-color": colors.building, "fill-opacity": 0.55 },
      },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "fill-color": colors.water },
      },
      {
        id: "waterway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        paint: { "line-color": colors.water, "line-width": 1.1 },
      },
      {
        id: "road-casing",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary"], true, false],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": colors.roadCasing,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.4, 16, 6.5],
        },
      },
      {
        id: "road",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"], true, false],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": colors.road,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.55, 16, 3.2],
        },
      },
      {
        id: "path",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 14,
        filter: ["match", ["get", "class"], ["path", "pedestrian", "track"], true, false],
        paint: {
          "line-color": colors.path,
          "line-width": 0.8,
          "line-dasharray": [1.2, 1.4],
        },
      },
      {
        id: "place-city",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        filter: ["match", ["get", "class"], ["city", "town"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 8, 12, 14, 16],
          "text-max-width": 8,
          "text-letter-spacing": 0.04,
        },
        paint: {
          "text-color": colors.label,
          "text-halo-color": colors.halo,
          "text-halo-width": 1.4,
        },
      },
      {
        id: "place-label",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        minzoom: 11,
        filter: ["match", ["get", "class"], ["village", "suburb", "neighbourhood", "quarter"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 16, 13],
          "text-max-width": 7,
        },
        paint: {
          "text-color": colors.label,
          "text-halo-color": colors.halo,
          "text-halo-width": 1.3,
        },
      },
      {
        id: "road-label",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 14,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10,
        },
        paint: {
          "text-color": colors.label,
          "text-halo-color": colors.halo,
          "text-halo-width": 1.1,
        },
      },
    ],
  }
}

export function mixChannel(from: number, to: number, amount: number): number {
  return Math.round(from + (to - from) * amount)
}

export function parseRgb(color: string): { r: number; g: number; b: number } | null {
  const hex = color.trim()
  const short = /^#([0-9a-f]{3})$/i.exec(hex)
  if (short) {
    const [r, g, b] = short[1]!.split("").map((part) => Number.parseInt(part + part, 16))
    return { r: r!, g: g!, b: b! }
  }
  const full = /^#([0-9a-f]{6})$/i.exec(hex)
  if (full) {
    return {
      r: Number.parseInt(full[1]!.slice(0, 2), 16),
      g: Number.parseInt(full[1]!.slice(2, 4), 16),
      b: Number.parseInt(full[1]!.slice(4, 6), 16),
    }
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(hex)
  if (!rgb) return null
  return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) }
}

export function rgbString(color: { r: number; g: number; b: number }): string {
  return `rgb(${color.r}, ${color.g}, ${color.b})`
}

export function mixColors(from: string, to: string, amount: number): string {
  const left = parseRgb(from)
  const right = parseRgb(to)
  if (!left || !right) return from
  return rgbString({
    r: mixChannel(left.r, right.r, amount),
    g: mixChannel(left.g, right.g, amount),
    b: mixChannel(left.b, right.b, amount),
  })
}

export function mapThemeColorsFromPalette(input: {
  paper: string
  ink: string
  muted: string
  card: string
  accent?: string
  mode: MapThemeMode
}): MapThemeColors {
  const waterTarget = input.mode === "dark" ? "rgb(62, 108, 128)" : "rgb(126, 168, 184)"
  const parkTarget = input.mode === "dark" ? "rgb(42, 72, 56)" : "rgb(184, 204, 174)"
  const landTarget = input.mode === "dark" ? "rgb(36, 42, 40)" : "rgb(236, 236, 228)"
  const water = mixColors(
    mixColors(input.paper, waterTarget, input.mode === "dark" ? 0.46 : 0.4),
    input.accent ?? input.ink,
    0.08,
  )
  return {
    paper: input.paper,
    ink: input.ink,
    muted: input.muted,
    water,
    park: mixColors(input.paper, parkTarget, input.mode === "dark" ? 0.4 : 0.34),
    land: mixColors(input.paper, landTarget, input.mode === "dark" ? 0.28 : 0.24),
    building: mixColors(input.muted, input.ink, input.mode === "dark" ? 0.16 : 0.08),
    road: mixColors(input.card, input.ink, input.mode === "dark" ? 0.32 : 0.2),
    roadCasing: mixColors(input.paper, input.ink, input.mode === "dark" ? 0.2 : 0.12),
    path: mixColors(input.paper, input.ink, input.mode === "dark" ? 0.28 : 0.22),
    label: input.ink,
    halo: input.paper,
    accent: input.accent ?? input.ink,
    mode: input.mode,
  }
}

export const THEME_STYLE_FIXTURES: Record<`${MapThemePackId}-${MapThemeMode}`, MapThemeColors> = {
  "default-light": mapThemeColorsFromPalette({
    paper: "rgb(252, 252, 251)",
    ink: "rgb(28, 30, 36)",
    muted: "rgb(244, 244, 242)",
    card: "rgb(255, 255, 255)",
    accent: "rgb(196, 112, 64)",
    mode: "light",
  }),
  "default-dark": mapThemeColorsFromPalette({
    paper: "rgb(24, 26, 32)",
    ink: "rgb(244, 244, 242)",
    muted: "rgb(38, 40, 48)",
    card: "rgb(32, 34, 42)",
    accent: "rgb(214, 148, 96)",
    mode: "dark",
  }),
  "golden-hour-light": mapThemeColorsFromPalette({
    paper: "rgb(252, 247, 238)",
    ink: "rgb(42, 32, 24)",
    muted: "rgb(245, 236, 222)",
    card: "rgb(255, 252, 246)",
    accent: "rgb(184, 104, 48)",
    mode: "light",
  }),
  "golden-hour-dark": mapThemeColorsFromPalette({
    paper: "rgb(32, 24, 18)",
    ink: "rgb(246, 238, 226)",
    muted: "rgb(48, 36, 26)",
    card: "rgb(40, 30, 22)",
    accent: "rgb(214, 148, 88)",
    mode: "dark",
  }),
  "dusk-rose-light": mapThemeColorsFromPalette({
    paper: "rgb(252, 246, 247)",
    ink: "rgb(40, 28, 34)",
    muted: "rgb(245, 234, 236)",
    card: "rgb(255, 250, 251)",
    accent: "rgb(176, 88, 104)",
    mode: "light",
  }),
  "dusk-rose-dark": mapThemeColorsFromPalette({
    paper: "rgb(32, 22, 28)",
    ink: "rgb(246, 236, 240)",
    muted: "rgb(48, 32, 40)",
    card: "rgb(40, 28, 34)",
    accent: "rgb(214, 132, 148)",
    mode: "dark",
  }),
  "coastal-infra-light": mapThemeColorsFromPalette({
    paper: "rgb(246, 249, 250)",
    ink: "rgb(24, 34, 40)",
    muted: "rgb(232, 240, 242)",
    card: "rgb(252, 254, 255)",
    accent: "rgb(48, 112, 132)",
    mode: "light",
  }),
  "coastal-infra-dark": mapThemeColorsFromPalette({
    paper: "rgb(18, 26, 32)",
    ink: "rgb(232, 240, 244)",
    muted: "rgb(28, 40, 48)",
    card: "rgb(24, 34, 42)",
    accent: "rgb(112, 168, 184)",
    mode: "dark",
  }),
  "sage-coast-light": mapThemeColorsFromPalette({
    paper: "rgb(246, 249, 245)",
    ink: "rgb(26, 36, 30)",
    muted: "rgb(232, 240, 232)",
    card: "rgb(252, 254, 251)",
    accent: "rgb(72, 120, 88)",
    mode: "light",
  }),
  "sage-coast-dark": mapThemeColorsFromPalette({
    paper: "rgb(20, 28, 24)",
    ink: "rgb(234, 242, 236)",
    muted: "rgb(30, 42, 34)",
    card: "rgb(26, 36, 30)",
    accent: "rgb(132, 176, 144)",
    mode: "dark",
  }),
}
