"use client"

import { ChevronLeft, ChevronRight, ExternalLink, LocateFixed, Maximize2 } from "lucide-react"

import {
  appleMapsRouteHref,
  appleMapsStopHref,
  googleMapsRouteHref,
  googleMapsStopHref,
  MAP_ATTRIBUTION,
  type DayLeg,
  type DayStop,
} from "@/lib/trip-location-map"

export function MapAttribution() {
  return <p className="trip-mini-map__attrib">{MAP_ATTRIBUTION}</p>
}

export function MapsActions({
  stop,
  stops,
  route = false,
}: {
  stop: DayStop
  stops?: readonly DayStop[]
  route?: boolean
}) {
  const useRoute = route && stops && stops.length > 1
  const google = useRoute ? googleMapsRouteHref(stops) : googleMapsStopHref(stop)
  const apple = useRoute ? appleMapsRouteHref(stops) : appleMapsStopHref(stop)
  return (
    <div className="trip-mini-map__maps-row">
      {apple ? (
        <a
          className="trip-mini-map__maps"
          href={apple}
          target="_blank"
          rel="noreferrer"
          aria-label={useRoute ? "Open route in Apple Maps" : "Open in Apple Maps"}
        >
          Apple Maps
          <ExternalLink aria-hidden="true" />
        </a>
      ) : null}
      {google ? (
        <a
          className="trip-mini-map__maps"
          href={google}
          target="_blank"
          rel="noreferrer"
          aria-label={useRoute ? "Open route in Google Maps" : "Open in Google Maps"}
        >
          Google Maps
          <ExternalLink aria-hidden="true" />
        </a>
      ) : null}
    </div>
  )
}

export function ExpandMapButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="trip-mini-map__ctrl" onClick={onClick}>
      <Maximize2 aria-hidden="true" />
      Expand map
    </button>
  )
}

export function SheetWalkControls({
  canPrev,
  canNext,
  onPrev,
  onNext,
  onFit,
}: {
  canPrev: boolean
  canNext: boolean
  onPrev: () => void
  onNext: () => void
  onFit: () => void
}) {
  return (
    <div className="trip-day-map-sheet__controls">
      <button type="button" className="trip-mini-map__ctrl" onClick={onPrev} disabled={!canPrev}>
        <ChevronLeft aria-hidden="true" />
        Prev
      </button>
      <button type="button" className="trip-mini-map__ctrl" onClick={onNext} disabled={!canNext}>
        Next
        <ChevronRight aria-hidden="true" />
      </button>
      <button type="button" className="trip-mini-map__ctrl" onClick={onFit}>
        <LocateFixed aria-hidden="true" />
        Fit route
      </button>
    </div>
  )
}

export function StopTimeline({
  stops,
  legs,
  activeId,
  onSelect,
  onHover,
}: {
  stops: readonly DayStop[]
  legs?: readonly DayLeg[]
  activeId: string | null
  onSelect: (id: string) => void
  onHover?: (id: string | null) => void
}) {
  return (
    <ol className="trip-mini-map__timeline">
      {stops.map((stop) => {
        const leg = legs?.find((entry) => entry.toId === stop.id)
        return (
          <li key={stop.id}>
            {leg ? (
              <p className="trip-mini-map__leg">
                <span className="trip-mini-map__leg-pill">{leg.cue}</span>
              </p>
            ) : null}
            <button
              type="button"
              className="trip-mini-map__stop trip-mini-map__stop--row"
              aria-pressed={activeId === stop.id}
              onMouseEnter={() => onHover?.(stop.id)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(stop.id)}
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
          </li>
        )
      })}
    </ol>
  )
}

export function FallbackNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="trip-mini-map__notice">
      <p className="trip-mini-map__notice-copy">Map unavailable. Showing stops.</p>
      <button type="button" className="trip-mini-map__ctrl" onClick={onRetry}>
        Retry
      </button>
    </div>
  )
}
