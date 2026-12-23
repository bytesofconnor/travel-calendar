"use client"

import dynamic from "next/dynamic"
import { useEffect, useMemo, useState } from "react"

import { geocodeStopName } from "@/lib/client-geocode"
import { geocodeMissingQueries } from "@/lib/photon-geocode"
import {
  dayRouteFromStops,
  dayStopDrafts,
  locateDrafts,
  normalizePlaceName,
  routeLegs,
  stopsFromItem,
  unresolvedItemQueries,
  unresolvedQueries,
  type DayLeg,
  type DayStop,
  type LatLng,
  type MapItem,
} from "@/lib/trip-location-map"
import { browserIsOffline } from "@/lib/offline-status"
import { cn } from "@/lib/utils"

import {
  ExpandMapButton,
  FallbackNotice,
  MapAttribution,
  MapsActions,
  StopTimeline,
} from "./trip-map-chrome"
import "./trip-mini-map.css"

const TripMapCanvas = dynamic(() => import("./trip-map-canvas").then((mod) => mod.TripMapCanvas), {
  ssr: false,
  loading: () => <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />,
})

const TripDayMapSheet = dynamic(() => import("./trip-day-map-sheet").then((mod) => mod.TripDayMapSheet), {
  ssr: false,
})

const StopPopover = dynamic(() => import("./trip-day-map-sheet").then((mod) => mod.StopPopover), {
  ssr: false,
})

type TripMiniMapProps = {
  className?: string
  item?: MapItem
  items?: readonly MapItem[]
  date?: string
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduced(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])
  return reduced
}

function StopLegend({
  stops,
  activeId,
  onSelect,
  onHover,
}: {
  stops: readonly DayStop[]
  activeId: string | null
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
}) {
  return (
    <div className="trip-mini-map__legend">
      {stops.map((entry) => (
        <button
          key={entry.id}
          type="button"
          className="trip-mini-map__stop"
          aria-pressed={activeId === entry.id}
          onMouseEnter={() => onHover(entry.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(entry.id)}
          onClick={() => onSelect(entry.id)}
        >
          <span className="trip-mini-map__num">{entry.n}</span>
          <span className="trip-mini-map__stop-name">{entry.label}</span>
        </button>
      ))}
    </div>
  )
}

function locateItemStops(item: MapItem, found: ReadonlyMap<string, LatLng>): DayStop[] {
  const local = stopsFromItem(item)
  const originQuery = item.location.trim() || item.place?.name?.trim() || ""
  const destQuery = item.locationTo?.trim() || item.placeTo?.name?.trim() || ""
  const built: DayStop[] = [...local]
  if (built.length === 0 && originQuery) {
    const point = found.get(normalizePlaceName(originQuery))
    if (point) {
      built.push({
        id: destQuery ? `${item.id}-from` : item.id,
        itemId: item.id,
        n: 1,
        label: originQuery,
        title: item.title,
        lat: point.lat,
        lng: point.lng,
        source: "geocode",
        startTime: item.startTime,
      })
    }
  }
  if (destQuery && !built.some((stop) => stop.id.endsWith("-to"))) {
    const point = found.get(normalizePlaceName(destQuery))
    if (point) {
      built.push({
        id: `${item.id}-to`,
        itemId: item.id,
        n: built.length + 1,
        label: destQuery,
        title: item.title,
        lat: point.lat,
        lng: point.lng,
        source: "geocode",
      })
    }
  }
  return built.map((stop, index) => ({ ...stop, n: index + 1 }))
}

function FallbackStops({
  stops,
  legs,
  activeId,
  onSelect,
  onRetry,
}: {
  stops: readonly DayStop[]
  legs?: readonly DayLeg[]
  activeId: string | null
  onSelect: (id: string) => void
  onRetry: () => void
}) {
  return (
    <div className="trip-mini-map__fallback-wrap" data-map-fallback="stops">
      <FallbackNotice onRetry={onRetry} />
      <StopTimeline stops={stops} legs={legs} activeId={activeId} onSelect={onSelect} />
    </div>
  )
}

export function TripMiniMap({ className, item, items, date }: TripMiniMapProps) {
  const drafts = useMemo(() => (items && date ? dayStopDrafts(items, date) : []), [items, date])
  const [stops, setStops] = useState<DayStop[]>(() => locateDrafts(drafts))
  const [itemStops, setItemStops] = useState<DayStop[]>(() => (item ? stopsFromItem(item) : []))
  const [activeId, setActiveId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const goOnline = () => {
      setOffline(false)
      setMapFailed(false)
      setRetryNonce((value) => value + 1)
    }
    const goOffline = () => setOffline(true)
    setOffline(browserIsOffline())
    window.addEventListener("online", goOnline)
    window.addEventListener("offline", goOffline)
    return () => {
      window.removeEventListener("online", goOnline)
      window.removeEventListener("offline", goOffline)
    }
  }, [])

  useEffect(() => {
    setMapFailed(false)
    setActiveId(null)
    const controller = new AbortController()
    if (item) {
      const local = stopsFromItem(item)
      setItemStops(local)
      const missing = unresolvedItemQueries(item)
      if (missing.length === 0) return () => controller.abort()
      void geocodeMissingQueries(missing, (query) => geocodeStopName(query, controller.signal)).then((found) => {
        if (controller.signal.aborted) return
        setItemStops(locateItemStops(item, found))
      })
      return () => controller.abort()
    }
    const local = locateDrafts(drafts)
    setStops(local)
    const missing = unresolvedQueries(drafts)
    if (missing.length === 0) return () => controller.abort()
    void geocodeMissingQueries(missing, (query) => geocodeStopName(query, controller.signal)).then((found) => {
      if (controller.signal.aborted) return
      setStops(locateDrafts(drafts, found))
    })
    return () => controller.abort()
  }, [item, drafts])

  const route = dayRouteFromStops(stops)
  const showFallback = offline || mapFailed
  const dayStops = route.kind === "route" ? route.stops : []
  const selectedId = hoverId ?? activeId
  const active = dayStops.find((entry) => entry.id === selectedId) ?? dayStops[0] ?? null
  const incoming = active && route.kind === "route" ? (route.legs.find((leg) => leg.toId === active.id) ?? null) : null
  const itemActiveId =
    itemStops.find((entry) => entry.id === activeId)?.id ?? itemStops[0]?.id ?? null

  const retry = () => {
    setMapFailed(false)
    setRetryNonce((value) => value + 1)
  }

  if (item) {
    if (itemStops.length === 0) return null
    const stop = itemStops[0]!
    const itemLegs = routeLegs(itemStops)
    const routeMap = itemStops.length > 1
    const label = routeMap ? itemStops.map((entry) => entry.label).join(" → ") : stop.label
    return (
      <figure
        className={cn("trip-mini-map", className)}
        data-trip-mini-map="stop"
        data-map-engine={showFallback ? "fallback" : "maplibre"}
        aria-label={routeMap ? `Route map for ${label}` : `Stop map for ${stop.label}`}
      >
        <figcaption className="trip-mini-map__head">
          <p className="trip-mini-map__kicker">{routeMap ? "Route map" : "Stop map"}</p>
        </figcaption>
        {showFallback ? (
          <FallbackStops
            stops={itemStops}
            legs={itemLegs}
            activeId={itemActiveId}
            onSelect={(id) => setActiveId(id)}
            onRetry={retry}
          />
        ) : (
          <>
            <div className="trip-mini-map__stage" onClick={() => setSheetOpen(true)}>
              {!sheetOpen ? (
                <TripMapCanvas
                  key={retryNonce}
                  stops={itemStops}
                  activeId={null}
                  interactive="preview"
                  reducedMotion={reducedMotion}
                  onFail={() => setMapFailed(true)}
                />
              ) : (
                <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />
              )}
            </div>
            <MapAttribution />
          </>
        )}
        <div className="trip-mini-map__foot">
          <span className="trip-mini-map__label">{label}</span>
          <ExpandMapButton onClick={() => setSheetOpen(true)} />
          <MapsActions stop={stop} stops={itemStops} route={routeMap} />
        </div>
        <TripDayMapSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title={routeMap ? "Route map" : "Stop map"}
          stops={itemStops}
          legs={itemLegs}
          activeId={itemActiveId}
          reducedMotion={reducedMotion}
          failed={showFallback}
          onFail={() => setMapFailed(true)}
          onRetry={retry}
          onSelect={(id) => setActiveId(id)}
        />
      </figure>
    )
  }

  if (items && date && route.kind === "route" && active) {
    return (
      <figure
        className={cn("trip-mini-map", className)}
        data-trip-mini-map="day"
        data-map-engine={showFallback ? "fallback" : "maplibre"}
        aria-label={`Day route with ${route.stops.length} stops, ${route.distanceLabel}`}
      >
        <figcaption className="trip-mini-map__head">
          <p className="trip-mini-map__kicker">Day route</p>
          <p className="trip-mini-map__meta">{route.routeCue}</p>
        </figcaption>
        {showFallback ? (
          <FallbackStops
            stops={route.stops}
            legs={route.legs}
            activeId={selectedId}
            onSelect={(id) => setActiveId((current) => (current === id ? null : id))}
            onRetry={retry}
          />
        ) : (
          <>
            <div className="trip-mini-map__stage" onClick={() => setSheetOpen(true)}>
              {!sheetOpen ? (
                <TripMapCanvas
                  key={retryNonce}
                  stops={route.stops}
                  activeId={selectedId}
                  interactive="preview"
                  reducedMotion={reducedMotion}
                  onFail={() => setMapFailed(true)}
                  onSelect={(id) => setActiveId(id)}
                  onHover={setHoverId}
                />
              ) : (
                <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />
              )}
            </div>
            <MapAttribution />
            {selectedId ? <StopPopover stop={active} leg={incoming} /> : null}
            <StopLegend
              stops={route.stops}
              activeId={selectedId}
              onSelect={(id) => setActiveId(id)}
              onHover={setHoverId}
            />
          </>
        )}
        <div className="trip-mini-map__foot">
          <ExpandMapButton onClick={() => setSheetOpen(true)} />
          <MapsActions stop={active} stops={route.stops} route />
        </div>
        <TripDayMapSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title="Day map"
          stops={route.stops}
          legs={route.legs}
          activeId={selectedId}
          reducedMotion={reducedMotion}
          failed={showFallback}
          onFail={() => setMapFailed(true)}
          onRetry={retry}
          onSelect={(id) => setActiveId(id)}
        />
      </figure>
    )
  }

  return null
}
