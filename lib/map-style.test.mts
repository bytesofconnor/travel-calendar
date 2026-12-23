import assert from "node:assert/strict"
import test from "node:test"

import { MAP_ATTRIBUTION } from "./trip-location-map.ts"
import {
  THEME_PACK_IDS,
  THEME_STYLE_FIXTURES,
  jauntMapStyle,
  type MapThemeMode,
} from "./map-style.ts"

const MODES: MapThemeMode[] = ["light", "dark"]

test("every Jaunt theme maps paper, water, parks, roads, and labels", () => {
  for (const pack of THEME_PACK_IDS) {
    for (const mode of MODES) {
      const colors = THEME_STYLE_FIXTURES[`${pack}-${mode}`]
      const style = jauntMapStyle(colors)
      const background = style.layers.find((layer) => layer.id === "background")
      const water = style.layers.find((layer) => layer.id === "water")
      const park = style.layers.find((layer) => layer.id === "park")
      const road = style.layers.find((layer) => layer.id === "road")
      const label = style.layers.find((layer) => layer.id === "place-label")
      assert.equal(background && "paint" in background ? background.paint?.["background-color"] : null, colors.paper)
      assert.equal(water && "paint" in water ? water.paint?.["fill-color"] : null, colors.water)
      assert.equal(park && "paint" in park ? park.paint?.["fill-color"] : null, colors.park)
      assert.equal(road && "paint" in road ? road.paint?.["line-color"] : null, colors.road)
      assert.equal(label && "paint" in label ? label.paint?.["text-color"] : null, colors.label)
      assert.equal(label && "paint" in label ? label.paint?.["text-halo-color"] : null, colors.halo)
      const city = style.layers.find((layer) => layer.id === "place-city")
      const building = style.layers.find((layer) => layer.id === "building")
      assert.equal(city && "paint" in city ? city.paint?.["text-color"] : null, colors.label)
      assert.equal(building && "paint" in building ? building.paint?.["fill-color"] : null, colors.building)
      assert.equal(style.layers.some((layer) => layer.id.includes("poi")), false)
      assert.equal(style.layers.some((layer) => layer.id === "road-casing"), true)
    }
  }
})

test("all five Jaunt themes resolve in light and dark", () => {
  assert.equal(THEME_PACK_IDS.length, 5)
  assert.equal(Object.keys(THEME_STYLE_FIXTURES).length, 10)
})

test("the vector source keeps OpenFreeMap attribution", () => {
  const style = jauntMapStyle(THEME_STYLE_FIXTURES["default-light"])
  const source = style.sources.openmaptiles
  assert.equal(source && "attribution" in source ? source.attribution : null, MAP_ATTRIBUTION)
  assert.match(MAP_ATTRIBUTION, /OpenFreeMap/)
  assert.match(MAP_ATTRIBUTION, /OpenMapTiles/)
  assert.match(MAP_ATTRIBUTION, /OpenStreetMap/)
  assert.equal(source && "url" in source ? source.url : null, "https://tiles.openfreemap.org/planet")
})
