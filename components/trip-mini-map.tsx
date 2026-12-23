"use client"

import dynamic from "next/dynamic"
import { useEffect, useMemo, useState } from "react"

import { geocodeStopName } from "@/lib/client-geocode"
import { geocodeMissingQueries } from "@/lib/photon-geocode"
import {
  appleMapsRouteHref,
  appleMapsStopHref,
  dayRouteFromStops,
  dayStopDrafts,
  googleMapsRouteHref,
  googleMapsStopHref,
  locateDrafts,
  stopFromItem,
  unresolvedQueries,
  type DayStop,
  type MapItem,
} from "@/lib/trip-location-map"
import { browserIsOffline } from "@/lib/offline-status"
import { cn } from "@/lib/utils"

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

function MapsLinks({ stop, stops }: { stop: DayStop; stops?: readonly DayStop[] }) {
  const google = stops && stops.length > 1 ? googleMapsRouteHref(stops) : googleMapsStopHref(stop)
  const apple = stops && stops.length > 1 ? appleMapsRouteHref(stops) : appleMapsStopHref(stop)
  return (
    <div className="trip-mini-map__maps-row">
      {apple ? (
        <a className="trip-mini-map__maps" href={apple} target="_blank" rel="noreferrer">
          Open in Apple Maps
        </a>
      ) : null}
      {google ? (
        <a className="trip-mini-map__maps" href={google} target="_blank" rel="noreferrer">
          {stops && stops.length > 1 ? "Open route in Google Maps" : "Open in Google Maps"}
        </a>
      ) : null}
    </div>
  )
}

function FallbackStops({
  stops,
  legs,
  activeId,
  onSelect,
  onRetry,
}: {
  stops: readonly DayStop[]
  legs?: ReadonlyArray<{ toId: string; cue: string }>
  activeId: string | null
  onSelect: (id: string) => void
  onRetry: () => void
}) {
  return (
    <div className="trip-mini-map__fallback-wrap" data-map-fallback="stops">
      <ol className="trip-mini-map__fallback">
        {stops.map((stop) => {
          const leg = legs?.find((entry) => entry.toId === stop.id)
          return (
            <li key={stop.id}>
              {leg ? <p className="trip-mini-map__leg">{leg.cue}</p> : null}
              <button
                type="button"
                className="trip-mini-map__stop trip-mini-map__fallback-row"
                aria-pressed={activeId === stop.id}
                onClick={() => onSelect(stop.id)}
              >
                <span className="trip-mini-map__num trip-mini-map__pin">{stop.n}</span>
                <span className="trip-mini-map__stop-copy">
                  <span className="trip-mini-map__stop-name">{stop.label}</span>
                  <span className="trip-mini-map__stop-meta">
                    {[stop.startTime, stop.neighborhood, stop.category].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <button type="button" className="trip-mini-map__ctrl" onClick={onRetry}>
        Retry
      </button>
    </div>
  )
}

export function TripMiniMap({ className, item, items, date }: TripMiniMapProps) {
  const drafts = useMemo(() => (items && date ? dayStopDrafts(items, date) : []), [items, date])
  const [stops, setStops] = useState<DayStop[]>(() => locateDrafts(drafts))
  const [stop, setStop] = useState<DayStop | null>(() => (item ? stopFromItem(item) : null))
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
      const local = stopFromItem(item)
      setStop(local)
      if (local) return () => controller.abort()
      const query = item.location.trim() || item.place?.name?.trim() || ""
      if (!query) return () => controller.abort()
      void geocodeStopName(query, controller.signal).then((point) => {
        if (controller.signal.aborted || !point) return
        setStop({
          id: item.id,
          itemId: item.id,
          n: 1,
          label: query,
          title: item.title,
          lat: point.lat,
          lng: point.lng,
          source: "geocode",
          startTime: item.startTime,
        })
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

  const retry = () => {
    setMapFailed(false)
    setRetryNonce((value) => value + 1)
  }

  if (item) {
    if (!stop) return null
    return (
      <figure
        className={cn("trip-mini-map", className)}
        data-trip-mini-map="stop"
        data-map-engine={showFallback ? "fallback" : "maplibre"}
        aria-label={`Stop map for ${stop.label}`}
      >
        <figcaption className="trip-mini-map__head">
          <p className="trip-mini-map__kicker">Stop map</p>
        </figcaption>
        {showFallback ? (
          <FallbackStops stops={[stop]} activeId={stop.id} onSelect={() => undefined} onRetry={retry} />
        ) : (
          <TripMapCanvas
            key={retryNonce}
            stops={[stop]}
            activeId={stop.id}
            interactive="cooperative"
            reducedMotion={reducedMotion}
            onFail={() => setMapFailed(true)}
          />
        )}
        <div className="trip-mini-map__foot">
          <span className="trip-mini-map__label">{stop.label}</span>
          <MapsLinks stop={stop} />
        </div>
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
            <div className="trip-mini-map__stage">
              {!sheetOpen ? (
                <TripMapCanvas
                  key={retryNonce}
                  stops={route.stops}
                  activeId={selectedId}
                  interactive="cooperative"
                  reducedMotion={reducedMotion}
                  onFail={() => setMapFailed(true)}
                  onSelect={(id) => setActiveId(id)}
                  onHover={setHoverId}
                />
              ) : (
                <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />
              )}
            </div>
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
          <button type="button" className="trip-mini-map__ctrl" onClick={() => setSheetOpen(true)}>
            Expand map
          </button>
          <MapsLinks stop={active} stops={route.stops} />
        </div>
        <TripDayMapSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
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
