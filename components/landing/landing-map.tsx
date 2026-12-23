"use client"

import { LANDING_MAP_STOPS } from "@/lib/landing-demo"
import {
  MANHATTAN_VIEW,
  batteryLabel,
  batteryPark,
  broadwayPath,
  brooklynLandPath,
  canalPath,
  eastRiverLabel,
  governorsLandPath,
  hobokenLandPath,
  houstonPath,
  hudsonLabel,
  jerseyLandPath,
  manhattanAvenues,
  manhattanLandPath,
  manhattanMajorStreets,
  manhattanRoute,
  manhattanStreets,
  projectManhattan,
  streetLabels,
  unionSquare,
  washingtonSquare,
} from "@/lib/landing-manhattan"

export function LandingMap({
  activeId,
  onSelect,
}: {
  activeId: string | null
  onSelect: (id: string) => void
}) {
  const active = LANDING_MAP_STOPS.find((stop) => stop.id === activeId) ?? LANDING_MAP_STOPS[0]
  const pins = LANDING_MAP_STOPS.map((stop) => ({
    ...stop,
    ...projectManhattan(stop.lat, stop.lng),
  }))

  return (
    <div className="landing-map">
      <div className="landing-map__head">
        <p className="landing-map__kicker">Stay and neighborhood</p>
        <p className="landing-map__meta">Lower Manhattan</p>
      </div>
      <svg
        className="landing-map__svg"
        viewBox={`0 0 ${MANHATTAN_VIEW.width} ${MANHATTAN_VIEW.height}`}
        style={{ aspectRatio: `${MANHATTAN_VIEW.width} / ${MANHATTAN_VIEW.height}` }}
        role="img"
        aria-label="Lower Manhattan with The Ludlow, Dinner on Grove, and Penn Station"
      >
        <rect className="landing-map__water" width={MANHATTAN_VIEW.width} height={MANHATTAN_VIEW.height} />
        <path className="landing-map__land landing-map__land--outer" d={jerseyLandPath} />
        <path className="landing-map__land landing-map__land--outer" d={hobokenLandPath} />
        <path className="landing-map__land landing-map__land--outer" d={brooklynLandPath} />
        {governorsLandPath ? <path className="landing-map__land" d={governorsLandPath} /> : null}
        <path className="landing-map__land" d={manhattanLandPath} />
        <clipPath id="landing-manhattan-clip">
          <path d={manhattanLandPath} />
        </clipPath>
        <g clipPath="url(#landing-manhattan-clip)">
          {manhattanStreets.map((d) => (
            <path key={d} className="landing-map__street" d={d} />
          ))}
          {manhattanAvenues.map((d) => (
            <path key={d} className="landing-map__avenue" d={d} />
          ))}
          {manhattanMajorStreets.map((street) => (
            <path key={street.number} className="landing-map__major" d={street.d} />
          ))}
          <path className="landing-map__street" d={canalPath} />
          <path className="landing-map__major" d={houstonPath} />
          <path className="landing-map__broadway" d={broadwayPath} />
          <rect
            className="landing-map__park"
            x={washingtonSquare.x}
            y={washingtonSquare.y}
            width={washingtonSquare.width}
            height={washingtonSquare.height}
          />
          <rect
            className="landing-map__park"
            x={unionSquare.x}
            y={unionSquare.y}
            width={unionSquare.width}
            height={unionSquare.height}
          />
          <rect
            className="landing-map__park"
            x={batteryPark.x}
            y={batteryPark.y}
            width={batteryPark.width}
            height={batteryPark.height}
          />
        </g>
        <path className="landing-map__shore landing-map__shore--outer" d={jerseyLandPath} />
        <path className="landing-map__shore landing-map__shore--outer" d={hobokenLandPath} />
        <path className="landing-map__shore landing-map__shore--outer" d={brooklynLandPath} />
        {governorsLandPath ? <path className="landing-map__shore" d={governorsLandPath} /> : null}
        <path className="landing-map__shore" d={manhattanLandPath} />
        <text className="landing-map__water-label" x={hudsonLabel.x} y={hudsonLabel.y} textAnchor="middle">
          Hudson
        </text>
        <text className="landing-map__water-label" x={eastRiverLabel.x} y={eastRiverLabel.y} textAnchor="middle">
          East River
        </text>
        <text className="landing-map__place-label" x={batteryLabel.x} y={batteryLabel.y} textAnchor="middle">
          Battery
        </text>
        {streetLabels.map((label) => (
          <text key={label.text} className="landing-map__street-label" x={label.x} y={label.y}>
            {label.text}
          </text>
        ))}
        <path className="landing-map__route" d={manhattanRoute(LANDING_MAP_STOPS)} />
        {pins.map((pin) => (
          <g
            key={pin.id}
            className="landing-map__pin"
            data-active={activeId === pin.id ? "true" : undefined}
            transform={`translate(${pin.x} ${pin.y})`}
          >
            <circle r="8.5" />
            <text textAnchor="middle" dominantBaseline="central">
              {pin.n}
            </text>
          </g>
        ))}
      </svg>
      <div className="landing-map__stops">
        {LANDING_MAP_STOPS.map((stop) => (
          <button
            key={stop.id}
            type="button"
            className="landing-map__stop"
            aria-pressed={active?.id === stop.id}
            onClick={() => onSelect(stop.id)}
          >
            <span className="landing-map__num">{stop.n}</span>
            <span>{stop.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
