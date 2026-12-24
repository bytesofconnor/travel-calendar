"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { dayMapSubtitle, type DayLeg, type DayStop } from "@/lib/trip-location-map"

import {
  FallbackNotice,
  MapAttribution,
  MapsActions,
  SheetWalkControls,
  StopTimeline,
} from "./trip-map-chrome"

const TripMapCanvas = dynamic(() => import("./trip-map-canvas").then((mod) => mod.TripMapCanvas), {
  ssr: false,
  loading: () => <div className="trip-mini-map__canvas trip-mini-map__canvas--pending" aria-hidden="true" />,
})

type TripDayMapSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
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
      <p className="trip-mini-map__popover-kicker">Directions to stop</p>
      <MapsActions stop={stop} />
    </div>
  )
}

export function TripDayMapSheet({
  open,
  onOpenChange,
  title = "Day map",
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

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" && activeIndex < stops.length - 1) {
        const next = stops[activeIndex + 1]
        if (next) onSelect(next.id)
      }
      if (event.key === "ArrowLeft" && activeIndex > 0) {
        const prev = stops[activeIndex - 1]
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
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{dayMapSubtitle(stops, legs)}</SheetDescription>
        </SheetHeader>
        <div className="trip-day-map-sheet__body">
          <div className="trip-day-map-sheet__map">
            {failed ? (
              <div className="trip-mini-map__fallback-wrap" data-map-fallback="stops">
                <FallbackNotice onRetry={onRetry} />
                <StopTimeline
                  stops={stops}
                  legs={legs}
                  activeId={active?.id ?? null}
                  onSelect={onSelect}
                />
              </div>
            ) : (
              <>
                <TripMapCanvas
                  stops={stops}
                  activeId={active?.id ?? null}
                  interactive="full"
                  reducedMotion={reducedMotion}
                  fitNonce={fitNonce}
                  onFail={onFail}
                  onSelect={onSelect}
                />
                <MapAttribution />
              </>
            )}
          </div>
          <div className="trip-day-map-sheet__rail">
            {active ? <StopPopover stop={active} leg={incoming} /> : null}
            <SheetWalkControls
              canPrev={activeIndex > 0}
              canNext={activeIndex < stops.length - 1}
              onPrev={() => {
                const prev = stops[activeIndex - 1]
                if (prev) onSelect(prev.id)
              }}
              onNext={() => {
                const next = stops[activeIndex + 1]
                if (next) onSelect(next.id)
              }}
              onFit={() => setFitNonce((value) => value + 1)}
            />
            <StopTimeline
              stops={stops}
              legs={legs}
              activeId={active?.id ?? null}
              onSelect={onSelect}
            />
            {active ? (
              <div className="trip-day-map-sheet__links">
                <p className="trip-mini-map__popover-kicker">Full route</p>
                <MapsActions stop={active} stops={stops} route />
              </div>
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export { StopPopover }
