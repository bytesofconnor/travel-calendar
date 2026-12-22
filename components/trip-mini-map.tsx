"use client"

import { useMemo, useState } from "react"

import {
  dayRouteScene,
  dayStops,
  mapsHref,
  stopScene,
  type MapItem,
} from "@/lib/trip-location-map"
import { cn } from "@/lib/utils"

import "./trip-mini-map.css"

type TripMiniMapProps = {
  className?: string
  item?: MapItem
  items?: readonly MapItem[]
  date?: string
}

function MapCanvas({
  scene,
  activeId,
}: {
  scene: NonNullable<ReturnType<typeof stopScene>>["scene"]
  activeId?: string | null
}) {
  return (
    <svg
      className="trip-mini-map__svg"
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      aria-hidden="true"
    >
      {scene.grid.map((d) => (
        <path key={d} className="trip-mini-map__grid" d={d} />
      ))}
      {scene.contours.map((d) => (
        <path key={d} className="trip-mini-map__contour" d={d} />
      ))}
      {scene.route ? <path className="trip-mini-map__route" d={scene.route} /> : null}
      {scene.pins.map((pin) => (
        <g
          key={pin.id}
          className="trip-mini-map__pin"
          data-active={activeId === pin.id ? "true" : undefined}
          transform={`translate(${pin.x} ${pin.y})`}
        >
          <circle r="8" />
          <text textAnchor="middle" dominantBaseline="central">
            {pin.n}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function TripMiniMap({ className, item, items, date }: TripMiniMapProps) {
  const stop = useMemo(() => (item ? stopScene(item) : null), [item])
  const route = useMemo(() => (items && date ? dayRouteScene(items, date) : null), [items, date])
  const stops = useMemo(() => (items && date ? dayStops(items, date) : []), [items, date])
  const [activeId, setActiveId] = useState<string | null>(null)

  if (item && stop) {
    const href = mapsHref(stop.stop)
    return (
      <figure
        className={cn("trip-mini-map", className)}
        data-trip-mini-map="stop"
        aria-label={`Stop map for ${stop.stop.label}`}
      >
        <figcaption className="trip-mini-map__head">
          <p className="trip-mini-map__kicker">Stop map</p>
        </figcaption>
        <MapCanvas scene={stop.scene} />
        <div className="trip-mini-map__foot">
          <span className="trip-mini-map__label">{stop.stop.label}</span>
          <a
            className="trip-mini-map__maps"
            href={href}
            target="_blank"
            rel="noreferrer"
          >
            Open in Maps
          </a>
        </div>
      </figure>
    )
  }

  if (items && date && route && stops.length >= 2) {
    const active = stops.find((entry) => entry.id === activeId) ?? null
    return (
      <figure
        className={cn("trip-mini-map", className)}
        data-trip-mini-map="day"
        aria-label={`Day route with ${stops.length} stops${route.distanceLabel ? `, ${route.distanceLabel}` : ""}`}
      >
        <figcaption className="trip-mini-map__head">
          <p className="trip-mini-map__kicker">Day route</p>
          {route.distanceLabel ? <p className="trip-mini-map__meta">{route.distanceLabel}</p> : null}
        </figcaption>
        <MapCanvas scene={route} activeId={activeId} />
        <div className="trip-mini-map__legend">
          {stops.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="trip-mini-map__stop"
              aria-pressed={activeId === entry.id}
              onClick={() => setActiveId((current) => (current === entry.id ? null : entry.id))}
            >
              <span className="trip-mini-map__num">{entry.n}</span>
              <span className="trip-mini-map__stop-name">{entry.label}</span>
            </button>
          ))}
        </div>
        {active ? (
          <p className="trip-mini-map__foot">
            <span className="trip-mini-map__label">
              {active.n}. {active.label}
            </span>
            <a className="trip-mini-map__maps" href={mapsHref(active)} target="_blank" rel="noreferrer">
              Open in Maps
            </a>
          </p>
        ) : null}
      </figure>
    )
  }

  return null
}
