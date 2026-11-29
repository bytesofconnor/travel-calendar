"use client"

import { useEffect, useState } from "react"

import { PageShell } from "./page-shell"

const REVEAL_MS = 300
const CX = 32
const CY = 32

type Point = [number, number]

function polar(deg: number, radius: number): Point {
  const rad = ((deg - 90) * Math.PI) / 180
  return [
    Number((CX + Math.cos(rad) * radius).toFixed(2)),
    Number((CY + Math.sin(rad) * radius).toFixed(2)),
  ]
}

function pair(point: Point) {
  return `${point[0].toFixed(2)} ${point[1].toFixed(2)}`
}

const TICKS = Array.from({ length: 72 }, (_, index) => {
  const deg = index * 5
  const cardinal = deg % 90 === 0
  const major = deg % 30 === 0
  const [x1, y1] = polar(deg, cardinal ? 24.15 : major ? 26.15 : 27.55)
  const [x2, y2] = polar(deg, 29.2)
  return {
    deg,
    x1,
    y1,
    x2,
    y2,
    width: cardinal ? 0.9 : major ? 0.62 : 0.4,
  }
})

function starPath(tipRadius: number, phase: number) {
  let path = ""
  for (let index = 0; index < 4; index += 1) {
    const tip = polar(phase + index * 90, tipRadius)
    const waist = polar(phase + index * 90 + 45, 2.15)
    path += `${index === 0 ? "M" : "L"} ${pair(tip)} L ${pair(waist)} `
  }
  return `${path}Z`
}

const CARDINAL_STAR = starPath(12.4, 0)
const ORDINAL_STAR = starPath(7.1, 45)

const LETTERS = [
  { label: "N", deg: 0 },
  { label: "E", deg: 90 },
  { label: "S", deg: 180 },
  { label: "W", deg: 270 },
] as const

function CompassRose() {
  return (
    <svg viewBox="0 0 64 64" className="compass-loader" aria-hidden="true" fill="none">
      <g className="compass-loader__rose">
        <circle className="compass-loader__ring" cx={CX} cy={CY} r="30" pathLength="100" stroke="currentColor" strokeWidth="0.75" />
        {TICKS.map((tick) => (
          <line
            key={tick.deg}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke="currentColor"
            strokeWidth={tick.width}
          />
        ))}
        <path d={CARDINAL_STAR} stroke="currentColor" strokeWidth="0.7" strokeLinejoin="miter" strokeMiterlimit={2} />
        <path d={ORDINAL_STAR} stroke="currentColor" strokeWidth="0.55" strokeLinejoin="miter" strokeMiterlimit={2} />
        {LETTERS.map((letter) => {
          const [x, y] = polar(letter.deg, 20.15)
          return (
            <text
              key={letter.label}
              x={x}
              y={y}
              fill="currentColor"
              fontSize="5.1"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {letter.label}
            </text>
          )
        })}
      </g>
      <g className="compass-loader__needle">
        <rect width="64" height="64" fill="transparent" />
        <line x1={CX} y1={CY} x2={CX} y2={43.6} stroke="currentColor" strokeWidth="0.7" strokeLinecap="round" />
        <line x1={CX} y1={CY} x2={CX} y2={19.5} stroke="currentColor" strokeWidth="0.85" strokeLinecap="round" />
        <polygon className="compass-loader__tip" points="32,15.15 33.15,19.7 32,18.55 30.85,19.7" fill="var(--compass-accent)" />
      </g>
      <circle cx={CX} cy={CY} r="1.3" fill="currentColor" />
    </svg>
  )
}

export function TripLoader({
  label = "Loading your trip",
  detail,
  revealAfterMs = REVEAL_MS,
}: {
  label?: string
  detail?: string
  revealAfterMs?: number
}) {
  const [shown, setShown] = useState(revealAfterMs <= 0)
  useEffect(() => {
    if (revealAfterMs <= 0) return
    const id = window.setTimeout(() => setShown(true), revealAfterMs)
    return () => window.clearTimeout(id)
  }, [revealAfterMs])

  const spoken = detail ? `${label}. ${detail}` : label

  return (
    <PageShell className="flex h-dvh items-center justify-center overflow-hidden bg-background">
      {shown ? (
        <div role="status" aria-live="polite" aria-label={spoken} className="page-inset page-inset--read flex flex-col items-center text-center">
          <CompassRose />
          <p aria-hidden="true" className="mt-6 text-base font-medium tracking-tight text-foreground">
            {label}
          </p>
          {detail ? <p aria-hidden="true" className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p> : null}
        </div>
      ) : null}
    </PageShell>
  )
}
