"use client"

import { useState, type CSSProperties, type ReactNode, useEffect, useRef } from "react"

import { brand } from "@/lib/brand"
import {
  LANDING_TRIP,
  dayLabel,
  formatClock,
  kindLabel,
  landingDays,
  landingNights,
  memberById,
  nightCoverage,
  plansOnDay,
} from "@/lib/landing-demo"

import { LandingGoogleButton } from "./landing-chrome"
import { LandingFaces } from "./landing-faces"
import "./landing.css"

function riseStyle(index: number): CSSProperties {
  return { "--i": index } as CSSProperties
}

export function LandingReveal({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const nodes = [...root.querySelectorAll<HTMLElement>(".landing-rise")]
    if (nodes.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!(entry.target instanceof HTMLElement)) continue
          if (!entry.isIntersecting) continue
          entry.target.dataset.shown = "true"
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.28 },
    )
    for (const node of nodes) observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}

function WeekShowcase() {
  const days = landingDays()
  const nights = landingNights()
  const coverage = nightCoverage()
  const [hover, setHover] = useState<string | null>(null)
  const active = hover ?? "2027-06-15"
  const activePlans = plansOnDay(active)

  return (
    <section className="landing-week" aria-labelledby="landing-week-title">
      <div className="landing-week__copy landing-rise" style={riseStyle(0)}>
        <h2 id="landing-week-title">Every night, accounted for.</h2>
        <p>The New York week shows who flies, where the group sleeps, and the night that still has no stay.</p>
        <p className="landing-week__cover">{coverage.label}</p>
        <ol className="landing-nights">
          {nights.map((night) => {
            const label = dayLabel(night.iso)
            return (
              <li key={night.iso} data-open={night.covered ? undefined : "true"}>
                <span>{label.weekday}</span>
                <span>{night.covered ? "Stay" : "Open"}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <div
        className="landing-week__grid landing-rise"
        style={riseStyle(1)}
        onMouseLeave={() => setHover(null)}
      >
        <div className="landing-week__head">
          <p className="landing-kicker">{LANDING_TRIP.name}</p>
          <p>{LANDING_TRIP.rangeLabel}</p>
        </div>
        <div className="landing-week__days">
          {days.map((iso) => {
            const label = dayLabel(iso)
            const plans = plansOnDay(iso)
            return (
              <button
                key={iso}
                type="button"
                className="landing-week__day"
                data-active={active === iso ? "true" : undefined}
                onMouseEnter={() => setHover(iso)}
                onFocus={() => setHover(iso)}
                onClick={() => setHover(iso)}
              >
                <span className="landing-week__dow">{label.weekday}</span>
                <span className="landing-week__date">{label.day}</span>
                <span className="landing-week__events">
                  {plans.map((plan) => (
                    <span key={plan.id} className="landing-week__event" data-kind={plan.kind}>
                      {plan.kind === "stay"
                        ? "Ludlow"
                        : plan.kind === "flight"
                          ? "SFO→JFK"
                          : plan.kind === "train"
                            ? "Penn"
                            : "Dinner"}
                    </span>
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        <div className="landing-week__focus" aria-live="polite">
          <p className="landing-week__focus-day">{dayLabel(active).long}</p>
          <ul>
            {activePlans.map((plan) => {
              const owner = memberById(plan.ownerId)
              return (
                <li key={plan.id}>
                  <span className="landing-week__focus-kind">{kindLabel(plan.kind)}</span>
                  <strong>{plan.title}</strong>
                  <span className="landing-week__focus-meta">
                    {plan.startTime ? formatClock(plan.startTime) : plan.location}
                    {owner ? ` · ${owner.given}` : ""}
                  </span>
                  <LandingFaces ids={plan.attendeeIds} size="sm" />
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

function CapabilityBento() {
  return (
    <section className="landing-bento" aria-label="What Jaunt holds">
      <article className="landing-tile landing-rise" style={riseStyle(0)}>
        <h2>Paste any confirmation.</h2>
        <p>A confirmation email becomes a structured stay, flight, or train on the trip.</p>
        <div className="landing-paste" aria-hidden="true">
          <pre>{`United 1842
SFO 8:15 AM → JFK 4:40 PM
Blake Noodleman`}</pre>
          <div className="landing-paste__plan">
            <span>Flight</span>
            <strong>SFO to JFK</strong>
            <span>8:15 AM · Blake</span>
          </div>
        </div>
      </article>
      <article className="landing-tile landing-rise" style={riseStyle(1)}>
        <h2>Works offline on travel day.</h2>
        <p>The day strip stays readable when the airport wifi drops.</p>
        <div className="landing-offline" aria-hidden="true">
          <p>Friday · Jun 11</p>
          <p>SFO to JFK · 8:15 AM</p>
          <p>The Ludlow · Lower East Side</p>
        </div>
      </article>
      <article className="landing-tile landing-rise" style={riseStyle(2)}>
        <h2>Share a link or connect an agent.</h2>
        <p>
          A read-only <code>/s/</code> link, or a <code>tg_</code> grant that can read the trip.
        </p>
        <div className="landing-share" aria-hidden="true">
          <p>
            <code>/s/nyc27read</code>
          </p>
          <p>
            <code>tg_ · read</code>
          </p>
        </div>
      </article>
    </section>
  )
}

export function LandingBoard({
  onSignIn,
  signingIn,
}: {
  onSignIn: () => void
  signingIn: boolean
}) {
  return (
    <div className="landing-board">
      <LandingReveal>
        <WeekShowcase />
        <CapabilityBento />
      </LandingReveal>

      <section className="landing-close">
        <h2>Start the trip together.</h2>
        <LandingGoogleButton onClick={onSignIn} busy={signingIn} />
      </section>
      <footer className="landing-footer">
        <span>{brand.name}</span>
        <span>© 2026–2027</span>
        <a href="https://github.com/bytesofconnor">Made by bytesofconnor</a>
      </footer>
    </div>
  )
}
