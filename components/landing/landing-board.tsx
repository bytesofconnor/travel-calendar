"use client"

import { useState } from "react"

import { Tile } from "@/components/tile/tile"

import { LandingHills } from "./landing-hills"
import "./landing.css"

const listRows = [
  { day: "Fri 11", name: "Flight SGN → DAD", meta: "10:40", rail: "flight" },
  { day: "Sat 12", name: "Stay Hoi An house", meta: "2:00", rail: "stay" },
  { day: "Sun 13", name: "Street food walk", meta: "Alex", rail: "ink", claim: true },
  { day: "Tue 15", name: "Bike to the beach", meta: "9:00", rail: "ink" },
  { day: "Thu 17", name: "Dinner at the house", meta: "Alex", rail: "ink", claim: true },
  { day: "Fri 18", name: "Stay Hoi An house", meta: "Stay", rail: "stay" },
]

const glanceRows = [
  { day: "Fri 11", name: "Flight SGN → DAD", meta: "10:40", rail: "flight" },
  { day: "Sat 12", name: "Stay Hoi An house", meta: "2:00", rail: "stay" },
  { day: "Sun 13", name: "Street food walk", meta: "Alex", rail: "ink", claim: true },
]

export function LandingBoard({
  onSignIn,
  signingIn,
}: {
  onSignIn: () => void
  signingIn: boolean
}) {
  const [view, setView] = useState<"list" | "month">("list")

  return (
    <div className="landing-board">
      <div className="landing-ground">
        <div className="bento landing-dock">
          <Tile
            size="2x2"
            motion="dither"
            label="Vietnam '27 list"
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
                  <span className="landing-face" aria-hidden="true">A</span>
                  <span className="landing-claim__dot" aria-hidden="true" />
                  Street food walk · Sun 13
                </span>
              }
            />
            <Tile
              size="2x1"
              rail="stay"
              label="Hoi An house"
              kicker="Stay"
              title="Hoi An house"
              media={<span className="landing-photo" aria-hidden="true" />}
              body="airbnb.com"
              footer={<span className="landing-open">Open</span>}
            />
          </div>
        </div>
      </div>

      <div className="bento landing-rest">
        <Tile size="2x2" label="June 2027" kicker="Month" title="June 2027" body={<June />} />
        <Tile
          size="2x2"
          label="Vietnam '27 at a glance"
          kicker="Vietnam '27"
          title="Jun 11–20 · 10 nights · 5 people"
          body={
            <>
              <div className="landing-nights" aria-hidden="true">
                {Array.from({ length: 10 }, (_, index) => (
                  <span key={index} data-gap={index === 4 ? "true" : undefined} />
                ))}
              </div>
              <Rows rows={glanceRows} />
            </>
          }
        />
      </div>

      <div className="landing-night">
        <Tile
          size="4x1"
          variant="hills"
          label="The same hills."
          title="The same hills."
          media={<LandingHills sun className="landing-hills--on-dark" />}
        />
        <section className="landing-close">
          <LandingHills className="landing-hills landing-hills--on-dark landing-close__hills" />
          <h2>Start the trip together.</h2>
          <button type="button" className="landing-primary" onClick={onSignIn} disabled={signingIn}>
            {signingIn ? "Redirecting…" : "Sign in with Google"}
          </button>
        </section>
      </div>
    </div>
  )
}

function Rows({ rows }: { rows: Array<{ day: string; name: string; meta: string; rail: string; claim?: boolean }> }) {
  return (
    <ul className="landing-rows">
      {rows.map((row) => (
        <li key={`${row.day}-${row.name}`} data-rail={row.rail}>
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
          <span key={index} className={day && day >= 11 && day <= 20 ? "is-mark" : undefined}>
            {day ?? ""}
          </span>
        ))}
      </div>
    </div>
  )
}
