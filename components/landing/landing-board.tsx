"use client"

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"

import { type AttendeeMember } from "@/components/attendee-faces"
import { OtherFaces, type FaceMark } from "@/components/audience-toggle"
import { PlanCard } from "@/components/trip-story-view"
import { Avatar } from "@/components/avatar"
import { TravelMark } from "@/components/travel-mark"
import { brand } from "@/lib/brand"
import type { TripItem } from "@/lib/kanban-store"
import { itemsOnDay, phonePlanLabel, stayBarsForWeek, tripEdges, type MonthDayCell } from "@/lib/month-layout"
import { hueFor } from "@/lib/person-hue"
import { inferPlanKind, shownLabel, shownMode } from "@/lib/trip-kind"

import { LandingGoogleButton } from "./landing-chrome"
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
    title: "The Ludlow",
    startDate: "2027-06-11",
    endDate: "2027-06-16",
    location: "Lower East Side",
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

const tripStart = "2027-06-11"
const tripEnd = "2027-06-16"
const weekOne = "2027-06-06"
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const

function isoAdd(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day + days)
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  const nextDay = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`
}

const monthDays: MonthDayCell[] = Array.from({ length: 14 }, (_, index) => ({
  iso: isoAdd(weekOne, index),
  inMonth: true,
}))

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
          if (!entry.isIntersecting) {
            entry.target.inert = true
            continue
          }
          entry.target.inert = false
          entry.target.dataset.shown = "true"
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.4 },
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

function facesFor(item: TripItem): FaceMark[] {
  return (item.attendeeIds ?? []).flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member ? [{ name: member.displayName, hue: hueFor(member.userId, members) }] : []
  })
}

function KindMark({ item }: { item: TripItem }) {
  const label = shownLabel(item)
  const mode = shownMode(item)
  if (!mode) return <>{label}</>
  return <TravelMark mode={mode} label={label} />
}

function WindowCard({ plan, index }: { plan: TripItem; index: number }) {
  return (
    <div className="landing-rise" style={riseStyle(index)}>
      <PlanCard
        item={plan}
        day={plan.startDate}
        dayItems={plans}
        kind={inferPlanKind(plan)}
        members={members}
        onClick={() => {}}
      />
    </div>
  )
}

function TripWindow({
  person,
  side,
  step,
}: {
  person: AttendeeMember
  side: "mia" | "alex"
  step: number
}) {
  const given = person.displayName.split(" ")[0]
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
        <Avatar person={person} roster={members} size="header" />
        <span className="landing-window__name">{given}</span>
      </div>
      <div className="landing-window__body">
        {plans.map((plan, index) => (
          <WindowCard key={plan.id} plan={plan} index={index + step} />
        ))}
      </div>
    </div>
  )
}

function indexedGroups<T>(groups: T[][], start: number) {
  const counts = groups.map((group) => group.length)
  return groups.map((group, groupIndex) => {
    const before = counts.slice(0, groupIndex).reduce((sum, count) => sum + count, 0)
    return group.map((item, offset) => ({ item, index: start + before + offset }))
  })
}

function TripWeek({ days, indexBase, indexStart }: { days: MonthDayCell[]; indexBase: number; indexStart: number }) {
  const bars = stayBarsForWeek(days, plans).map((bar, index) => ({ bar, index: indexStart + index }))
  const chips = indexedGroups(
    days.map((day) => itemsOnDay(plans, day.iso).filter((item) => inferPlanKind(item) !== "stay")),
    indexStart + bars.length,
  )
  return (
    <div className="month-week">
      {days.map((day, column) => {
        const edges = tripEdges(monthDays, indexBase + column, tripStart, tripEnd)
        return (
          <span
            key={day.iso}
            className="month-day"
            data-trip={edges.inTrip ? "true" : "false"}
            style={{ gridColumn: column + 1 }}
          />
        )
      })}
      <div className="month-face" aria-hidden="true">
        {days.map((day, column) => {
          const edges = tripEdges(monthDays, indexBase + column, tripStart, tripEnd)
          return (
            <span
              key={`bg-${day.iso}`}
              className="month-bg"
              data-trip={edges.inTrip ? "true" : "false"}
              data-outside="false"
              data-edge={edges.edges || undefined}
              data-join-left={edges.joinLeft ? "true" : "false"}
              data-join-top={edges.joinTop ? "true" : "false"}
              data-column={column}
              style={{ gridColumn: column + 1 }}
            />
          )
        })}
        {days.map((day, column) => (
          <span key={`num-${day.iso}`} className="month-day__num" style={{ gridColumn: column + 1 }}>
            <span className="month-day__date">{Number(day.iso.slice(8))}</span>
          </span>
        ))}
        <div className="month-bars">
          {bars.map(({ bar, index }) => {
            const item = plans.find((plan) => plan.id === bar.id)
            return (
              <span
                key={`${bar.id}-${bar.start}`}
                className="month-bar landing-rise"
                data-kind={bar.kind}
                data-continues-before={bar.continuesBefore ? "true" : "false"}
                data-continues-after={bar.continuesAfter ? "true" : "false"}
                style={{ ...riseStyle(index), gridColumn: `${bar.start + 1} / ${bar.end + 2}`, gridRow: bar.lane + 1 }}
              >
                {bar.continuesBefore ? null : <span className="month-bar__kind">Stay</span>}
                <OtherFaces people={item ? facesFor(item) : []} />
                <span className="month-bar__title">{bar.title}</span>
              </span>
            )
          })}
        </div>
        {days.map((day, column) => (
          <span key={`chips-${day.iso}`} className="month-day__chips" style={{ gridColumn: column + 1 }}>
            {chips[column]?.map(({ item, index }) => {
              const label = phonePlanLabel(item)
              const route = label.includes("→") ? `${label.split("→")[0]}→` : ""
              return (
                <span
                  key={item.id}
                  className="month-chip landing-rise"
                  data-kind={inferPlanKind(item)}
                  style={riseStyle(index)}
                >
                  <OtherFaces people={facesFor(item)} />
                  <span className="month-chip__kind">
                    <KindMark item={item} />
                  </span>
                  <span className="month-chip__title">{item.title}</span>
                  <span className="month-chip__short">{label}</span>
                  {route ? <span className="month-chip__route">{route}</span> : null}
                </span>
              )
            })}
          </span>
        ))}
      </div>
    </div>
  )
}

function riseCount(days: MonthDayCell[]) {
  const bars = stayBarsForWeek(days, plans).length
  const chips = days.reduce((sum, day) => {
    return sum + itemsOnDay(plans, day.iso).filter((item) => inferPlanKind(item) !== "stay").length
  }, 0)
  return bars + chips
}

function MonthDemo() {
  const firstWeek = monthDays.slice(0, 7)
  const secondWeek = monthDays.slice(7)
  return (
    <div className="month-view landing-month">
      <div className="month-scale">
        <div className="month-body">
          <div className="month-grid" role="img" aria-label="June 2027. The Ludlow across the nights, with the flight, the train, and dinner.">
            <div className="month-dow-row">
              {WEEKDAYS.map((weekday) => (
                <div key={weekday} className="month-dow">
                  <span className="month-dow__long">{weekday.slice(0, 3)}</span>
                  <span className="month-dow__short">{weekday.slice(0, 1)}</span>
                </div>
              ))}
            </div>
            <TripWeek days={firstWeek} indexBase={0} indexStart={0} />
            <TripWeek days={secondWeek} indexBase={7} indexStart={riseCount(firstWeek)} />
          </div>
        </div>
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
  const maya = members[0]
  const luis = members[1]
  if (!maya || !luis) return null
  return (
    <div className="landing-board">
      <LandingReveal>
        <section className="landing-stage" aria-label="New York ’27">
          <div className="landing-card landing-desk">
            <div className="landing-desk__bar landing-rise" style={riseStyle(0)}>
              <span className="landing-tag">Trip</span>
              <span className="landing-kicker">New York ’27</span>
              <span className="landing-live">Live</span>
            </div>
            <div className="landing-pair">
              <TripWindow person={maya} side="mia" step={0} />
              <TripWindow person={luis} side="alex" step={0} />
            </div>
            <p className="landing-crew landing-rise" style={riseStyle(5)}>Maya, Luis, Priya, and Jonah</p>
          </div>
          <div className="landing-caption landing-rise" style={riseStyle(0)}>
            <h2 className="landing-caption__lead">Maya adds it. Luis already sees it.</h2>
            <p>
              Dinner on Grove shows on both phones, with the person handling it. A shared Apple or Google calendar does not say who is on it.
            </p>
          </div>
          <div className="landing-card landing-month">
            <MonthDemo />
          </div>
          <div className="landing-caption landing-rise" style={riseStyle(0)}>
            <h2 className="landing-caption__lead">You can see the night you sleep there.</h2>
            <p>The Ludlow runs across the nights. Friday&apos;s flight, Tuesday&apos;s train, and dinner sit on their days with the people on each.</p>
          </div>
        </section>
      </LandingReveal>

      <LandingReveal>
        <section className="landing-close">
          <h2 className="landing-rise" style={riseStyle(0)}>Start the trip together.</h2>
          <div className="landing-rise" style={riseStyle(1)}>
            <LandingGoogleButton onClick={onSignIn} busy={signingIn} />
          </div>
          <LandingHills className="landing-close__hills" />
        </section>
      </LandingReveal>
      <footer className="landing-footer">
        <span>{brand.name}</span>
        <span>© 2026–2027</span>
        <a href="https://github.com/bytesofconnor">Made by bytesofconnor</a>
      </footer>
    </div>
  )
}
