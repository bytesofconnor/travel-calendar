"use client"

import { useEffect, useId, useRef, useState } from "react"

import { mapPoolCap, sharedMapPool } from "@/lib/map-pool"
import { jauntMapStyle, mapThemeColorsFromPalette, type MapThemeColors } from "@/lib/map-style"
import { curvedLegPath, pinPixelOffsets, routeLegs, type DayStop } from "@/lib/trip-location-map"

const ROUTE_SOURCE = "jaunt-route"
const WALK_CASING = "jaunt-route-walk-casing"
const WALK_LINE = "jaunt-route-walk"
const HOP_CASING = "jaunt-route-hop-casing"
const HOP_LINE = "jaunt-route-hop"
const CHEVRON_LAYER = "jaunt-route-chevron"
const LOAD_TIMEOUT_MS = 5500

type MapLibreModule = typeof import("maplibre-gl")
type MapLibreMap = import("maplibre-gl").Map
type Marker = import("maplibre-gl").Marker
type GeoJSONSource = import("maplibre-gl").GeoJSONSource
type StyleSpecification = import("maplibre-gl").StyleSpecification

export type TripMapCanvasProps = {
  stops: readonly DayStop[]
  activeId: string | null
  interactive: "preview" | "full"
  reducedMotion: boolean
  fitNonce?: number
  onFail: () => void
  onReady?: () => void
  onSelect?: (id: string) => void
  onHover?: (id: string | null) => void
}

function readCssColor(name: string, fallback: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
  const probe = document.createElement("canvas")
  probe.width = 1
  probe.height = 1
  const ctx = probe.getContext("2d")
  if (!ctx) return fallback
  ctx.fillStyle = fallback
  ctx.fillStyle = raw
  ctx.fillRect(0, 0, 1, 1)
  const pixel = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`
}

export function readMapThemeColors(): MapThemeColors {
  const dark = document.documentElement.classList.contains("dark")
  return mapThemeColorsFromPalette({
    paper: readCssColor("--background", dark ? "rgb(24, 26, 32)" : "rgb(252, 252, 251)"),
    ink: readCssColor("--foreground", dark ? "rgb(244, 244, 242)" : "rgb(28, 30, 36)"),
    muted: readCssColor("--muted", dark ? "rgb(38, 40, 48)" : "rgb(244, 244, 242)"),
    card: readCssColor("--card", dark ? "rgb(32, 34, 42)" : "rgb(255, 255, 255)"),
    accent: readCssColor("--together", dark ? "rgb(214, 148, 96)" : "rgb(196, 112, 64)"),
    mode: dark ? "dark" : "light",
  })
}

function captureScroll(node: HTMLElement | null) {
  const saved: Array<{ node: HTMLElement; top: number; left: number }> = []
  let current: HTMLElement | null = node
  while (current) {
    saved.push({ node: current, top: current.scrollTop, left: current.scrollLeft })
    current = current.parentElement
  }
  const x = window.scrollX
  const y = window.scrollY
  return () => {
    for (const entry of saved) {
      entry.node.scrollTop = entry.top
      entry.node.scrollLeft = entry.left
    }
    window.scrollTo(x, y)
  }
}

function withPreservedScroll(node: HTMLElement | null, run: () => void) {
  const restore = captureScroll(node)
  run()
  restore()
}

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas")
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"))
  } catch {
    return false
  }
}

function pinElement(
  stop: DayStop,
  active: boolean,
  total: number,
  preview: boolean,
  onSelect?: (id: string) => void,
  onHover?: (id: string | null) => void,
): HTMLButtonElement {
  const pin = document.createElement("button")
  pin.type = "button"
  pin.className = "trip-mini-map__pin"
  pin.dataset.active = active ? "true" : "false"
  pin.dataset.stopId = stop.id
  pin.dataset.role = stop.n === 1 ? "start" : stop.n === total ? "end" : "mid"
  pin.setAttribute("aria-label", `${stop.n} ${stop.label}`)
  pin.setAttribute("aria-pressed", active ? "true" : "false")
  if (preview) {
    pin.tabIndex = -1
    pin.setAttribute("aria-hidden", "true")
  }
  const badge = document.createElement("span")
  badge.className = "trip-mini-map__pin-badge"
  badge.textContent = String(stop.n)
  pin.append(badge)
  pin.addEventListener("click", (event) => {
    event.preventDefault()
    event.stopPropagation()
    onSelect?.(stop.id)
  })
  pin.addEventListener("mouseenter", () => onHover?.(stop.id))
  pin.addEventListener("mouseleave", () => onHover?.(null))
  pin.addEventListener("focus", () => onHover?.(stop.id))
  pin.addEventListener("blur", () => onHover?.(null))
  return pin
}

function routeCollection(stops: readonly DayStop[]) {
  const legs = routeLegs(stops)
  return {
    type: "FeatureCollection" as const,
    features: legs.map((leg) => {
      const from = stops.find((stop) => stop.id === leg.fromId)!
      const to = stops.find((stop) => stop.id === leg.toId)!
      return {
        type: "Feature" as const,
        properties: { mode: leg.mode },
        geometry: {
          type: "LineString" as const,
          coordinates: curvedLegPath(from, to),
        },
      }
    }),
  }
}

async function loadMapLibre(): Promise<MapLibreModule> {
  const maplibre = await import("maplibre-gl")
  await import("maplibre-gl/dist/maplibre-gl.css")
  maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString())
  return maplibre
}

function ensureRouteLayers(map: MapLibreMap, colors: MapThemeColors, reducedMotion: boolean) {
  if (!map.getSource(ROUTE_SOURCE)) {
    map.addSource(ROUTE_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } })
  }
  const casing = {
    "line-color": colors.paper,
    "line-width": 6,
    "line-opacity": 0.95,
  }
  if (!map.getLayer(WALK_CASING)) {
    map.addLayer({
      id: WALK_CASING,
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["==", ["get", "mode"], "walk"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: casing,
    })
  }
  if (!map.getLayer(WALK_LINE)) {
    map.addLayer({
      id: WALK_LINE,
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["==", ["get", "mode"], "walk"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": colors.accent, "line-width": 2.6, "line-opacity": 0.95 },
    })
  }
  if (!map.getLayer(HOP_CASING)) {
    map.addLayer({
      id: HOP_CASING,
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["in", ["get", "mode"], ["literal", ["hop", "far"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: casing,
    })
  }
  if (!map.getLayer(HOP_LINE)) {
    map.addLayer({
      id: HOP_LINE,
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["in", ["get", "mode"], ["literal", ["hop", "far"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": colors.accent,
        "line-width": 2.6,
        "line-opacity": 0.95,
        "line-dasharray": [1.6, 1.3],
      },
    })
  }
  if (!map.getLayer(CHEVRON_LAYER)) {
    map.addLayer({
      id: CHEVRON_LAYER,
      type: "symbol",
      source: ROUTE_SOURCE,
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 72,
        "text-field": "›",
        "text-font": ["Noto Sans Regular"],
        "text-size": 12,
        "text-keep-upright": false,
        "text-rotation-alignment": "map",
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": colors.accent,
        "text-halo-color": colors.paper,
        "text-halo-width": 1.2,
        "text-opacity": reducedMotion ? 0.55 : 0.8,
      },
    })
  }
  map.setPaintProperty(WALK_CASING, "line-color", colors.paper)
  map.setPaintProperty(HOP_CASING, "line-color", colors.paper)
  map.setPaintProperty(WALK_LINE, "line-color", colors.accent)
  map.setPaintProperty(HOP_LINE, "line-color", colors.accent)
  map.setPaintProperty(CHEVRON_LAYER, "text-color", colors.accent)
  map.setPaintProperty(CHEVRON_LAYER, "text-halo-color", colors.paper)
  map.setLayoutProperty(CHEVRON_LAYER, "visibility", reducedMotion ? "none" : "visible")
}

function paintRoute(map: MapLibreMap, stops: readonly DayStop[], colors: MapThemeColors, reducedMotion: boolean) {
  ensureRouteLayers(map, colors, reducedMotion)
  const source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined
  source?.setData(routeCollection(stops))
}

export function TripMapCanvas({
  stops,
  activeId,
  interactive,
  reducedMotion,
  fitNonce = 0,
  onFail,
  onReady,
  onSelect,
  onHover,
}: TripMapCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapNodeRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const maplibreRef = useRef<MapLibreModule | null>(null)
  const markersRef = useRef<Marker[]>([])
  const stopsRef = useRef(stops)
  const activeRef = useRef(activeId)
  const onFailRef = useRef(onFail)
  const onReadyRef = useRef(onReady)
  const onSelectRef = useRef(onSelect)
  const onHoverRef = useRef(onHover)
  const reducedRef = useRef(reducedMotion)
  const snapshotRef = useRef<string | null>(null)
  const dashFrame = useRef<number | null>(null)
  const mapId = useId()
  const [live, setLive] = useState(false)
  const [snapshot, setSnapshot] = useState<string | null>(null)

  useEffect(() => {
    stopsRef.current = stops
    activeRef.current = activeId
    onFailRef.current = onFail
    onReadyRef.current = onReady
    onSelectRef.current = onSelect
    onHoverRef.current = onHover
    reducedRef.current = reducedMotion
  }, [stops, activeId, onFail, onReady, onSelect, onHover, reducedMotion])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    sharedMapPool.setCap(mapPoolCap(window.innerWidth))
    const evict = () => {
      const map = mapRef.current
      if (map) {
        try {
          snapshotRef.current = map.getCanvas().toDataURL("image/jpeg", 0.72)
        } catch {
          snapshotRef.current = snapshotRef.current
        }
      }
      setSnapshot(snapshotRef.current)
      setLive(false)
      return snapshotRef.current
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting)
        if (visible) {
          const acquired = sharedMapPool.acquire(mapId, evict, true)
          if (acquired) setLive(true)
          return
        }
        sharedMapPool.mark(mapId, false)
      },
      { rootMargin: "240px 0px" },
    )
    observer.observe(host)
    const rect = host.getBoundingClientRect()
    const near = rect.bottom >= -240 && rect.top <= window.innerHeight + 240
    if (near && sharedMapPool.acquire(mapId, evict, true)) setLive(true)
    const onResize = () => sharedMapPool.setCap(mapPoolCap(window.innerWidth))
    window.addEventListener("resize", onResize)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", onResize)
      sharedMapPool.release(mapId)
    }
  }, [mapId])

  useEffect(() => {
    if (!live) return
    const root = mapNodeRef.current
    if (!root) return
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      onFailRef.current()
      return
    }
    if (!canUseWebGL()) {
      onFailRef.current()
      return
    }

    let cancelled = false
    let settled = false
    let map: MapLibreMap | null = null
    let timeout = 0
    let observer: MutationObserver | null = null
    let resize: ResizeObserver | null = null
    let tileErrors = 0
    let gotTile = false
    let lastWidth = 0
    let lastHeight = 0
    let framedAt = 0

    const fail = () => {
      if (settled || cancelled) return
      settled = true
      onFailRef.current()
    }

    const markReady = () => {
      if (settled || cancelled || !map) return
      if (!gotTile || !map.areTilesLoaded()) return
      window.clearTimeout(timeout)
      settled = true
      onReadyRef.current?.()
    }

    const preview = interactive === "preview"

    const syncMarkers = (maplibre: MapLibreModule, liveMap: MapLibreMap) => {
      for (const marker of markersRef.current) marker.remove()
      const offsets = pinPixelOffsets(stopsRef.current)
      markersRef.current = stopsRef.current.map((stop) => {
        const marker = new maplibre.Marker({
          element: pinElement(
            stop,
            activeRef.current === stop.id,
            stopsRef.current.length,
            preview,
            preview ? undefined : (id) => onSelectRef.current?.(id),
            preview ? undefined : (id) => onHoverRef.current?.(id),
          ),
          anchor: "center",
          offset: offsets.get(stop.id) ?? [0, 0],
        })
          .setLngLat([stop.lng, stop.lat])
          .addTo(liveMap)
        return marker
      })
    }

    const fitPadding = (liveMap: MapLibreMap) => {
      const box = liveMap.getContainer()
      const side = Math.min(box.clientWidth || 0, box.clientHeight || 0)
      return Math.max(52, Math.min(76, Math.round(side * 0.2)))
    }

    const fitLive = (liveMap: MapLibreMap, maplibre: MapLibreModule) => {
      const current = stopsRef.current
      if (current.length === 0) return
      if (!liveMap.getContainer().clientWidth || !liveMap.getContainer().clientHeight) return
      withPreservedScroll(root, () => {
        liveMap.resize()
        const padding = fitPadding(liveMap)
        if (current.length === 1) {
          liveMap.jumpTo({
            center: [current[0]!.lng, current[0]!.lat],
            zoom: 13.6,
            padding: { top: padding, bottom: padding, left: padding, right: padding },
          })
          return
        }
        const bounds = new maplibre.LngLatBounds()
        for (const stop of current) bounds.extend([stop.lng, stop.lat])
        liveMap.fitBounds(bounds, { padding, maxZoom: 14, duration: 0 })
      })
    }

    void (async () => {
      try {
        const maplibre = await loadMapLibre()
        if (cancelled) return
        maplibreRef.current = maplibre
        const colors = readMapThemeColors()
        const restoreScroll = captureScroll(root)
        map = new maplibre.Map({
          container: root,
          style: jauntMapStyle(colors) as StyleSpecification,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          interactive: interactive === "full",
          cooperativeGestures: false,
          canvasContextAttributes: { preserveDrawingBuffer: true },
        })
        restoreScroll()
      } catch {
        fail()
        return
      }
      if (cancelled || !map) {
        map?.remove()
        return
      }
      mapRef.current = map
      timeout = window.setTimeout(fail, LOAD_TIMEOUT_MS)

      const canvas = map.getCanvas()
      const onLost = (event: Event) => {
        event.preventDefault()
        fail()
      }
      canvas.addEventListener("webglcontextlost", onLost)

      map.on("error", () => {
        tileErrors += 1
        if (!gotTile && tileErrors >= 3) fail()
      })

      map.on("sourcedata", (event) => {
        if (event.sourceId !== "openmaptiles") return
        if (event.tile) gotTile = true
        markReady()
      })

      const settleFit = () => {
        if (cancelled || !map || !maplibreRef.current) return
        paintRoute(map, stopsRef.current, readMapThemeColors(), reducedRef.current)
        syncMarkers(maplibreRef.current, map)
        fitLive(map, maplibreRef.current)
        framedAt = Date.now()
      }

      map.on("load", () => {
        if (!map || !maplibreRef.current) return
        settleFit()
        markReady()
        window.requestAnimationFrame(() => {
          settleFit()
          window.requestAnimationFrame(() => settleFit())
        })
        window.setTimeout(() => settleFit(), 240)
        void document.fonts?.ready.then(() => settleFit())
      })

      map.on("idle", () => {
        if (!map?.loaded()) return
        markReady()
      })

      observer = new MutationObserver(() => {
        if (!mapRef.current || !maplibreRef.current) return
        const nextColors = readMapThemeColors()
        mapRef.current.setStyle(jauntMapStyle(nextColors) as StyleSpecification)
        mapRef.current.once("styledata", () => {
          if (!mapRef.current || !maplibreRef.current) return
          paintRoute(mapRef.current, stopsRef.current, nextColors, reducedRef.current)
          syncMarkers(maplibreRef.current, mapRef.current)
          fitLive(mapRef.current, maplibreRef.current)
        })
      })
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })

      resize = new ResizeObserver(() => {
        const liveMap = mapRef.current
        const maplibre = maplibreRef.current
        if (!liveMap || !maplibre) return
        const box = liveMap.getContainer()
        const width = box.clientWidth
        const height = box.clientHeight
        if (!width || !height) return
        if (width === lastWidth && height === lastHeight) return
        lastWidth = width
        lastHeight = height
        if (!liveMap.loaded()) return
        if (!preview && framedAt && Date.now() - framedAt > 500) {
          liveMap.resize()
          return
        }
        fitLive(liveMap, maplibre)
        framedAt = Date.now()
      })
      resize.observe(root)
      if (hostRef.current) resize.observe(hostRef.current)

      if (!reducedRef.current) {
        let step = 0
        const tick = () => {
          const liveMap = mapRef.current
          if (!liveMap || !liveMap.getLayer(HOP_LINE)) {
            dashFrame.current = window.requestAnimationFrame(tick)
            return
          }
          if (reducedRef.current) {
            liveMap.setPaintProperty(HOP_LINE, "line-dasharray", [1.6, 1.3])
            dashFrame.current = window.requestAnimationFrame(tick)
            return
          }
          step = (step + 1) % 24
          const dash = 1.4 + (step / 24) * 0.4
          liveMap.setPaintProperty(HOP_LINE, "line-dasharray", [dash, 1.3])
          dashFrame.current = window.requestAnimationFrame(tick)
        }
        dashFrame.current = window.requestAnimationFrame(tick)
      }

      return () => {
        canvas.removeEventListener("webglcontextlost", onLost)
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
      observer?.disconnect()
      resize?.disconnect()
      if (dashFrame.current != null) window.cancelAnimationFrame(dashFrame.current)
      dashFrame.current = null
      for (const marker of markersRef.current) marker.remove()
      markersRef.current = []
      if (map) {
        try {
          snapshotRef.current = map.getCanvas().toDataURL("image/jpeg", 0.72)
          setSnapshot(snapshotRef.current)
        } catch {
          snapshotRef.current = snapshotRef.current
        }
        map.remove()
      }
      mapRef.current = null
    }
  }, [live, interactive])

  useEffect(() => {
    const map = mapRef.current
    const maplibre = maplibreRef.current
    if (!map || !maplibre || !map.isStyleLoaded()) return
    const colors = readMapThemeColors()
    paintRoute(map, stops, colors, reducedMotion)
    for (const marker of markersRef.current) marker.remove()
    const offsets = pinPixelOffsets(stops)
    markersRef.current = stops.map((stop) => {
      const marker = new maplibre.Marker({
        element: pinElement(
          stop,
          activeId === stop.id,
          stops.length,
          interactive === "preview",
          interactive === "preview" ? undefined : (id) => onSelectRef.current?.(id),
          interactive === "preview" ? undefined : (id) => onHoverRef.current?.(id),
        ),
        anchor: "center",
        offset: offsets.get(stop.id) ?? [0, 0],
      })
        .setLngLat([stop.lng, stop.lat])
        .addTo(map)
      return marker
    })
    const active = stops.find((stop) => stop.id === activeId)
    if (active && interactive === "full") {
      withPreservedScroll(map.getContainer(), () => {
        if (reducedMotion) map.jumpTo({ center: [active.lng, active.lat] })
        else map.easeTo({ center: [active.lng, active.lat], duration: 420 })
      })
      const pin = markersRef.current.find((marker) => marker.getElement().dataset.stopId === active.id)
      pin?.getElement().setAttribute("data-active", "true")
    }
  }, [stops, activeId, reducedMotion, interactive])


  useEffect(() => {
    const map = mapRef.current
    const maplibre = maplibreRef.current
    if (!map || !maplibre || fitNonce === 0) return
    withPreservedScroll(map.getContainer(), () => {
      map.resize()
      const box = map.getContainer()
      const padding = Math.max(52, Math.min(76, Math.round(Math.min(box.clientWidth, box.clientHeight) * 0.2)))
      if (stops.length === 1) {
        map.jumpTo({
          center: [stops[0]!.lng, stops[0]!.lat],
          zoom: 13.6,
          padding: { top: padding, bottom: padding, left: padding, right: padding },
        })
        return
      }
      const bounds = new maplibre.LngLatBounds()
      for (const stop of stops) bounds.extend([stop.lng, stop.lat])
      map.fitBounds(bounds, { padding, maxZoom: 14, duration: reducedMotion ? 0 : 380 })
    })
  }, [fitNonce, stops, reducedMotion])

  return (
    <div ref={hostRef} className="trip-mini-map__canvas" data-map-canvas="maplibre">
      {live ? <div ref={mapNodeRef} className="trip-mini-map__gl" /> : null}
      {!live && snapshot ? (
        <div
          className="trip-mini-map__snapshot"
          style={{ backgroundImage: `url(${snapshot})` }}
          aria-hidden="true"
        />
      ) : null}
      {!live && !snapshot ? <div className="trip-mini-map__pending" aria-hidden="true" /> : null}
    </div>
  )
}
