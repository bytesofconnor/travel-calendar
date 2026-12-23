"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  appleMapsRouteHref,
  appleMapsStopHref,
  googleMapsRouteHref,
  googleMapsStopHref,
  type DayLeg,
  type DayStop,
} from "@/lib/trip-location-map"

const TripMapCanvas = dynamic(() => import("./trip-map-canvas").then((mod) => mod.TripMapCanvas), {
  ssr: false,
  loading: () => <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />,
})

type TripDayMapSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  stops: readonly DayStop[]
  legs: readonly DayLeg[]
  activeId: string | null
  reducedMotion: boolean
  failed: boolean
  onFail: () => void
  onRetry: () => void
  onSelect: (id: string) => void
}

function StopPopover({
  stop,
  leg,
}: {
  stop: DayStop
  leg: DayLeg | null
}) {
  return (
    <div className="trip-mini-map__popover" data-stop-popover={stop.id}>
      <p className="trip-mini-map__popover-title">
        {stop.n} {stop.title || stop.label}
      </p>
      <p className="trip-mini-map__popover-meta">
        {[stop.startTime, stop.neighborhood, stop.category, leg?.cue].filter(Boolean).join(" · ")}
      </p>
      <div className="trip-mini-map__popover-links">
        <a className="trip-mini-map__maps" href={appleMapsStopHref(stop)} target="_blank" rel="noreferrer">
          Open in Apple Maps
        </a>
        <a className="trip-mini-map__maps" href={googleMapsStopHref(stop)} target="_blank" rel="noreferrer">
          Open in Google Maps
        </a>
      </div>
    </div>
  )
}

export function TripDayMapSheet({
  open,
  onOpenChange,
  stops,
  legs,
  activeId,
  reducedMotion,
  failed,
  onFail,
  onRetry,
  onSelect,
}: TripDayMapSheetProps) {
  const [fitNonce, setFitNonce] = useState(0)
  const activeIndex = Math.max(
    0,
    stops.findIndex((stop) => stop.id === activeId),
  )
  const active = stops[activeIndex] ?? stops[0] ?? null
  const incoming = active ? (legs.find((leg) => leg.toId === active.id) ?? null) : null
  const googleRoute = googleMapsRouteHref(stops)
  const appleRoute = appleMapsRouteHref(stops)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        const next = stops[Math.min(stops.length - 1, activeIndex + 1)]
        if (next) onSelect(next.id)
      }
      if (event.key === "ArrowLeft") {
        const prev = stops[Math.max(0, activeIndex - 1)]
        if (prev) onSelect(prev.id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, stops, activeIndex, onSelect])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="trip-day-map-sheet" data-day-map-sheet="open">
        <SheetHeader className="trip-day-map-sheet__head">
          <SheetTitle>Day map</SheetTitle>
          <SheetDescription>
            {stops.length} stops. Walk the route, then open it in Maps.
          </SheetDescription>
        </SheetHeader>
        <div className="trip-day-map-sheet__body">
          <div className="trip-day-map-sheet__map">
            {failed ? (
              <div className="trip-mini-map__fallback-wrap" data-map-fallback="stops">
                <ol className="trip-mini-map__fallback">
                  {stops.map((stop) => {
                    const leg = legs.find((entry) => entry.toId === stop.id)
                    return (
                      <li key={stop.id}>
                        {leg ? <p className="trip-mini-map__leg">{leg.cue}</p> : null}
                        <button
                          type="button"
                          className="trip-mini-map__stop trip-mini-map__fallback-row"
                          aria-pressed={active?.id === stop.id}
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
            ) : (
              <TripMapCanvas
                stops={stops}
                activeId={active?.id ?? null}
                interactive="full"
                reducedMotion={reducedMotion}
                fitNonce={fitNonce}
                onFail={onFail}
                onSelect={onSelect}
              />
            )}
          </div>
          <div className="trip-day-map-sheet__rail">
            {active ? <StopPopover stop={active} leg={incoming} /> : null}
            <div className="trip-day-map-sheet__controls">
              <button
                type="button"
                className="trip-mini-map__ctrl"
                onClick={() => {
                  const prev = stops[Math.max(0, activeIndex - 1)]
                  if (prev) onSelect(prev.id)
                }}
              >
                Prev
              </button>
              <button
                type="button"
                className="trip-mini-map__ctrl"
                onClick={() => {
                  const next = stops[Math.min(stops.length - 1, activeIndex + 1)]
                  if (next) onSelect(next.id)
                }}
              >
                Next
              </button>
              <button type="button" className="trip-mini-map__ctrl" onClick={() => setFitNonce((value) => value + 1)}>
                Fit route
              </button>
            </div>
            <ol className="trip-day-map-sheet__timeline">
              {stops.map((stop, index) => {
                const leg = legs.find((entry) => entry.toId === stop.id)
                return (
                  <li key={stop.id}>
                    {leg ? <p className="trip-mini-map__leg">{leg.cue}</p> : null}
                    <button
                      type="button"
                      className="trip-mini-map__stop"
                      aria-pressed={active?.id === stop.id}
                      onMouseEnter={() => onSelect(stop.id)}
                      onClick={() => onSelect(stop.id)}
                    >
                      <span className="trip-mini-map__num">{stop.n}</span>
                      <span className="trip-mini-map__stop-copy">
                        <span className="trip-mini-map__stop-name">{stop.label}</span>
                        <span className="trip-mini-map__stop-meta">
                          {[stop.startTime, stop.neighborhood, stop.category].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                    {index === stops.length - 1 ? null : <span className="trip-mini-map__connector" aria-hidden="true" />}
                  </li>
                )
              })}
            </ol>
            <div className="trip-day-map-sheet__links">
              {appleRoute ? (
                <a className="trip-mini-map__maps" href={appleRoute} target="_blank" rel="noreferrer">
                  Open in Apple Maps
                </a>
              ) : null}
              {googleRoute ? (
                <a className="trip-mini-map__maps" href={googleRoute} target="_blank" rel="noreferrer">
                  Open route in Google Maps
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export { StopPopover }
