"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

import { PlanCard } from "@/components/trip-story-view"
import type { AttendeeMember } from "@/components/attendee-faces"
import { brand } from "@/lib/brand"
import type { TripItem } from "@/lib/kanban-store"
import { inferPlanKind } from "@/lib/trip-kind"

import { LandingHills } from "./landing-hills"
import "./landing.css"

const tripId = "nyc"
const everyone = ["maya", "luis", "priya", "jonah"]

const members: AttendeeMember[] = [
  { userId: "maya", displayName: "Maya Chen", joinedAt: 1 },
  { userId: "luis", displayName: "Luis Ortega", joinedAt: 2 },
  { userId: "priya", displayName: "Priya Shah", joinedAt: 3 },
  { userId: "jonah", displayName: "Jonah Blake", joinedAt: 4 },
]

function item(partial: Partial<TripItem> & Pick<TripItem, "id" | "title" | "startDate" | "planType">): TripItem {
  return {
    tripId,
    endDate: partial.startDate,
    location: "",
    createdBy: "maya",
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    ...partial,
  }
}

const plans: TripItem[] = [
  item({
    id: "flight-in",
    title: "SFO to JFK",
    startDate: "2027-06-11",
    location: "SFO",
    locationTo: "JFK",
    startTime: "08:15",
    endTime: "16:40",
    planType: "flight",
    travelMode: "flight",
    authorName: "Maya Chen",
    attendeeIds: everyone,
  }),
  item({
    id: "stay",
    title: "Jane Street",
    startDate: "2027-06-11",
    endDate: "2027-06-16",
    location: "Greenwich Village",
    planType: "stay",
    authorName: "Luis Ortega",
    attendeeIds: everyone,
  }),
  item({
    id: "train-out",
    title: "New York to Philadelphia",
    notes: "Amtrak",
    startDate: "2027-06-15",
    location: "New York",
    locationTo: "Philadelphia",
    startTime: "11:05",
    endTime: "12:28",
    planType: "flight",
    travelMode: "train",
    authorName: "Jonah Blake",
    attendeeIds: everyone,
  }),
  item({
    id: "dinner",
    title: "Dinner on Grove",
    startDate: "2027-06-15",
    location: "Grove Street",
    startTime: "19:30",
    planType: "place",
    authorName: "Priya Shah",
    confirmLine: "I'm on it",
    attendeeIds: ["priya", "luis"],
  }),
]

function useReducedMotion() {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduce(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])
  return reduce
}

function Scene({
  className,
  scene,
  reduce,
  children,
}: {
  className: string
  scene?: string
  reduce: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.2 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className={className}
      data-scene={scene}
      data-playing={!reduce && onScreen ? "true" : "false"}
    >
      {children}
    </div>
  )
}

function Face({ initials, hue }: { initials: string; hue: string }) {
  return <span className="avatar" data-hue={hue} data-initials={initials} data-size="card" aria-hidden="true" />
}

function WindowCard({ plan, dinner }: { plan: TripItem; dinner?: "mia" | "alex" }) {
  const card = (
    <PlanCard
      item={plan}
      day={plan.startDate}
      dayItems={plans}
      kind={inferPlanKind(plan)}
      members={members}
      onClick={() => {}}
    />
  )
  if (!dinner) return card
  return <div className={`shot-dinner shot-dinner--${dinner}`}>{card}</div>
}

function TripWindow({
  name,
  initials,
  hue,
  side,
}: {
  name: string
  initials: string
  hue: string
  side: "mia" | "alex"
}) {
  return (
    <div
      className={`landing-window landing-window--${side}`}
      aria-hidden={side === "mia" ? true : undefined}
      inert={side === "mia" ? true : undefined}
    >
      <div className="landing-window__chrome">
        <span className="landing-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <Face initials={initials} hue={hue} />
        <span className="landing-window__name">{name}</span>
      </div>
      <div className="landing-window__body">
        {plans.map((plan) => (
          <WindowCard key={plan.id} plan={plan} dinner={plan.id === "dinner" ? side : undefined} />
        ))}
      </div>
    </div>
  )
}

function MonthCrop() {
  return (
    <div className="shot-month">
      <p className="shot-month__title">June</p>
      <div className="shot-month__days">
        <span>Fri 11</span>
        <span>Sat 12</span>
        <span>Sun 13</span>
        <span>Mon 14</span>
        <span>Tue 15</span>
        <span>Wed 16</span>
      </div>
      <div className="shot-month__track">
        <span className="shot-month__flight">JFK</span>
        <span className="shot-month__stay">Jane Street</span>
        <span className="shot-month__flight">LGA</span>
      </div>
    </div>
  )
}

export function LandingBoard({
  onSignIn,
  signingIn,
}: {
  onSignIn: () => void
  signingIn: boolean
}) {
  const reduce = useReducedMotion()
  const [paused, setPaused] = useState(false)

  return (
    <div className="landing-board" data-motion={paused ? "paused" : "play"}>
      <section className="landing-stage" aria-label="New York ’27">
        <Scene className="landing-card landing-desk" reduce={reduce}>
          <div className="landing-desk__bar">
            <span className="landing-tag">Trip</span>
            <span className="landing-kicker">New York ’27</span>
            <span className="landing-live">
              <i className="landing-live__dot" aria-hidden="true" />
              Live
            </span>
            <button
              type="button"
              className="landing-pause"
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? "Play" : "Pause"}
            </button>
          </div>
          <div className="landing-pair">
            <TripWindow name="Mia" initials="M" hue="2" side="mia" />
            <TripWindow name="Alex" initials="A" hue="0" side="alex" />
          </div>
          <p className="landing-crew">Alex, Mia, Sam, and Jordan</p>
        </Scene>
        <div className="landing-caption">
          <h2 className="landing-caption__lead">Everyone sees the same trip.</h2>
          <p>Add a plan on one phone and it shows up on everyone&apos;s, instantly.</p>
        </div>
        <Scene className="landing-card landing-month" scene="month" reduce={reduce}>
          <MonthCrop />
        </Scene>
        <div className="landing-caption">
          <h2 className="landing-caption__lead">Every night, sorted.</h2>
          <p>Jane Street covers Friday through Tuesday.</p>
        </div>
      </section>

      <section className="landing-close">
        <h2>Start the trip together.</h2>
        <button type="button" className="landing-primary" onClick={onSignIn} disabled={signingIn}>
          {signingIn ? "Redirecting…" : "Sign in with Google"}
        </button>
        <LandingHills className="landing-close__hills" />
      </section>
      <footer className="landing-footer">
        <span>{brand.name}</span>
        <span>© 2026–2027</span>
        <a href="https://github.com/bytesofconnor">Made by bytesofconnor</a>
      </footer>
    </div>
  )
}
