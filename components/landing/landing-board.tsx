"use client"

import { useState } from "react"

import { Tile } from "@/components/tile/tile"

import "./landing.css"

const listRows = [
  { day: "Fri 11", name: "Flight SGN to DAD", meta: "10:40", rail: "flight" },
  { day: "Sat 12", name: "Stay Hoi An house", meta: "Stay", rail: "stay" },
  { day: "Sun 13", name: "Street food walk", meta: "Alex", rail: "ink", claim: true },
  { day: "Tue 15", name: "Bike to the beach", meta: "Day", rail: "ink" },
]

const glanceRows = [
  { day: "Fri 11", name: "Flight SGN to DAD", meta: "10:40", rail: "flight" },
  { day: "Sat 12", name: "Stay Hoi An house", meta: "Stay", rail: "stay" },
  { day: "Sun 13", name: "Street food walk", meta: "Alex", rail: "ink", claim: true },
]

export function LandingBoard() {
  const [view, setView] = useState<"list" | "month">("list")

  return (
    <div className="landing-board">
      <div className="bento landing-dock">
        <Tile
          size="2x2"
          motion="dither"
          label="Vietnam 27 list"
          kicker="Vietnam '27"
          title="Jun 11–20"
          body={
            <>
              <div className="landing-switch" role="group" aria-label="List or month">
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
                  List
                </button>
                <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>
                  Month
                </button>
              </div>
              {view === "list" ? <Rows rows={listRows} /> : <June />}
            </>
          }
        />
        <div className="landing-stack">
          <Tile
            size="2x1"
            label="Alex is handling this"
            kicker="Who's handling it"
            title="Alex is handling this"
            body={
              <span className="landing-claim">
                <span className="landing-claim__dot" aria-hidden="true" />
                Street food walk
              </span>
            }
          />
          <Tile
            size="2x1"
            rail="stay"
            label="Hoi An house"
            kicker="Stay"
            title="Hoi An house"
            body="The night in one tile."
          />
        </div>
      </div>

      <div className="bento landing-rest">
        <Tile size="2x2" label="June 2027" kicker="Month" title="June 2027" body={<June />} />
        <Tile size="2x2" label="Vietnam 27 glance" kicker="Vietnam '27" title="5 people" body={<Rows rows={glanceRows} />} />
        <Tile
          size="4x1"
          variant="hills"
          label="The same hills"
          kicker="Hills"
          title="The same hills."
          media={<span className="landing-still" aria-hidden="true" />}
        />
      </div>
    </div>
  )
}

function Rows({ rows }: { rows: Array<{ day: string; name: string; meta: string; rail: string; claim?: boolean }> }) {
  return (
    <ul className="landing-rows">
      {rows.map((row) => (
        <li key={row.name} data-rail={row.rail}>
          <span>{row.day}</span>
          <span>{row.name}</span>
          <span>
            {row.claim ? (
              <span className="landing-claim">
                <span className="landing-claim__dot" aria-hidden="true" />
                {row.meta}
              </span>
            ) : (
              row.meta
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

function June() {
  const marks = new Set([11, 12, 13, 18, 20])
  const cells = [...Array<number | null>(2).fill(null), ...Array.from({ length: 30 }, (_, index) => index + 1)]
  return (
    <div className="landing-month">
      <div className="landing-month__week" aria-hidden="true">
        {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
          <span key={index}>{day}</span>
        ))}
      </div>
      <div className="landing-month__grid">
        {cells.map((day, index) => (
          <span key={index} className={day && marks.has(day) ? "is-mark" : undefined}>
            {day ?? ""}
          </span>
        ))}
      </div>
    </div>
  )
}
