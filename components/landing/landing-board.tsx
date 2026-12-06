"use client"

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"

import { AttendeeStack, type AttendeeMember } from "@/components/attendee-faces"
import { PlanCard } from "@/components/trip-story-view"
import { brand } from "@/lib/brand"
import type { TripItem } from "@/lib/kanban-store"
import { stayBarsForWeek, tripEdges, type MonthDayCell } from "@/lib/month-layout"
import { inferPlanKind, shownMode } from "@/lib/trip-kind"
import { BedDouble, MapPin, Plane, TrainFront } from "lucide-react"

import { LandingGoogleButton } from "./landing-chrome"
import { LandingHills } from "./landing-hills"
import "./landing.css"

const tripId = "nyc"
const everyone = ["blake", "marcus", "gus", "tilly"]

const members: AttendeeMember[] = [
  { userId: "blake", displayName: "Blake Noodleman", joinedAt: 1 },
  { userId: "marcus", displayName: "Marcus Pringle", joinedAt: 2 },
  { userId: "gus", displayName: "Gus Butterfield", joinedAt: 3 },
  { userId: "tilly", displayName: "Tilly Fizz", joinedAt: 4 },
]

function item(partial: Partial<TripItem> & Pick<TripItem, "id" | "title" | "startDate" | "planType">): TripItem {
  return {
    tripId,
    endDate: partial.startDate,
    location: "",
    createdBy: "blake",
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
    authorName: "Blake Noodleman",
    attendeeIds: everyone,
  }),
  item({
    id: "stay",
    title: "The Ludlow",
    startDate: "2027-06-11",
    endDate: "2027-06-16",
    location: "Lower East Side",
    planType: "stay",
    authorName: "Marcus Pringle",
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
    authorName: "Gus Butterfield",
    attendeeIds: everyone,
  }),
  item({
    id: "dinner",
    title: "Dinner on Grove",
    startDate: "2027-06-15",
    location: "Grove Street",
    startTime: "19:30",
    planType: "place",
    authorName: "Tilly Fizz",
    confirmLine: "I'm on it",
    attendeeIds: ["tilly", "marcus"],
  }),
]

const tripStart = "2027-06-11"
const tripEnd = "2027-06-16"
const weekStart = "2027-06-11"
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const

function isoAdd(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day + days)
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  const nextDay = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`
}

const monthDays: MonthDayCell[] = Array.from({ length: 7 }, (_, index) => ({
  iso: isoAdd(weekStart, index),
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

function PlanGlyph({ item }: { item: TripItem }) {
  const mode = shownMode(item)
  const kind = inferPlanKind(item)
  const className = "landing-span__icon"
  if (mode === "train") return <TrainFront className={className} aria-hidden="true" />
  if (mode === "flight" || kind === "flight") return <Plane className={className} aria-hidden="true" />
  if (kind === "stay") return <BedDouble className={className} aria-hidden="true" />
  return <MapPin className={className} aria-hidden="true" />
}

function eventSpans(days: MonthDayCell[]) {
  const singles = plans
    .filter((item) => inferPlanKind(item) !== "stay")
    .sort((left, right) => left.startDate.localeCompare(right.startDate) || left.title.localeCompare(right.title))
  const laneEnds: number[] = []
  return singles.flatMap((item) => {
    const start = days.findIndex((day) => day.iso === item.startDate)
    if (start < 0) return []
    const width = item.title.length > 14 ? 3 : 2
    const end = Math.min(days.length - 1, start + width - 1)
    const open = laneEnds.findIndex((taken) => taken < start)
    const lane = open < 0 ? laneEnds.length : open
    laneEnds[lane] = end
    return [{ item, start, end, lane }]
  })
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

const blakePlans = plans.filter((plan) => plan.id === "flight-in" || plan.id === "dinner")
const marcusPlans = plans.filter((plan) => plan.id === "stay" || plan.id === "dinner")

function TripWindow({
  person,
  side,
  line,
  windowPlans,
}: {
  person: AttendeeMember
  side: "blake" | "marcus"
  line: string
  windowPlans: TripItem[]
}) {
  const given = person.displayName.split(" ")[0]
  return (
    <section className={`landing-window landing-window--${side}`} aria-label={`${given}. ${line}`}>
      <div className="landing-window__chrome">
        <p className="landing-window__who">
          <span className="landing-window__name">{given}</span>
          <span className="landing-window__line">{line}</span>
        </p>
      </div>
      <div className="landing-window__body">
        {windowPlans.map((plan, index) => (
          <WindowCard key={plan.id} plan={plan} index={index} />
        ))}
      </div>
    </section>
  )
}

function TripWeek({ days }: { days: MonthDayCell[] }) {
  const stays = stayBarsForWeek(days, plans)
  const events = eventSpans(days)
  return (
    <div className="month-week">
      {days.map((day, column) => {
        const edges = tripEdges(days, column, tripStart, tripEnd)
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
          const edges = tripEdges(days, column, tripStart, tripEnd)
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
          {stays.map((bar, index) => {
            const item = plans.find((plan) => plan.id === bar.id)
            return (
              <span
                key={`${bar.id}-${bar.start}`}
                className="month-bar landing-rise"
                data-kind={bar.kind}
                style={{ ...riseStyle(index), gridColumn: `${bar.start + 1} / ${bar.end + 2}`, gridRow: 1 }}
              >
                {item ? <PlanGlyph item={item} /> : null}
                {item ? <AttendeeStack attendeeIds={item.attendeeIds} members={members} /> : null}
                <span className="month-bar__title">{bar.title}</span>
              </span>
            )
          })}
          <NightMoons days={days} />
          {events.map(({ item, start, end, lane }, index) => (
            <span
              key={item.id}
              className="month-bar landing-rise"
              data-kind={inferPlanKind(item)}
              style={{ ...riseStyle(stays.length + index), gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 3 }}
            >
              <PlanGlyph item={item} />
              <span className="month-bar__title">{item.title}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function NightMoons({ days }: { days: MonthDayCell[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.dataset.shown = "true"
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        node.dataset.shown = "true"
        observer.disconnect()
      },
      { threshold: 0.35 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const nights = days.filter((day) => day.iso >= tripStart && day.iso < tripEnd)
  return (
    <div ref={ref} className="landing-moons" aria-hidden="true">
      {days.map((day) => {
        const index = nights.findIndex((night) => night.iso === day.iso)
        if (index < 0) return <span key={day.iso} className="landing-moons__cell" />
        const covered = plans.some(
          (plan) => inferPlanKind(plan) === "stay" && plan.startDate <= day.iso && day.iso < plan.endDate,
        )
        return (
          <span key={day.iso} className="landing-moons__cell" style={riseStyle(index)}>
            <svg className="landing-moons__glyph" data-open={covered ? undefined : "true"} viewBox="0 0 24 24">
              <path d="M15.2 3.4a8.4 8.4 0 1 0 5.4 13.1A6.7 6.7 0 0 1 15.2 3.4Z" />
            </svg>
            {covered ? null : <span className="landing-moons__miss">No stay</span>}
          </span>
        )
      })}
    </div>
  )
}

function MonthDemo() {
  return (
    <div className="month-view landing-month">
      <div className="month-scale">
        <div className="month-body">
          <div className="month-grid" role="img" aria-label="June 11 to June 17, 2027. The Ludlow runs Friday through Wednesday, with the flight, the train, and dinner.">
            <div className="month-dow-row">
              {monthDays.map((day) => {
                const [year, month, date] = day.iso.split("-").map(Number)
                const name = WEEKDAYS[new Date(year, month - 1, date).getDay()] ?? ""
                return (
                  <div key={day.iso} className="month-dow">
                    <span className="month-dow__long">{name.slice(0, 3)}</span>
                    <span className="month-dow__short">{name.slice(0, 1)}</span>
                  </div>
                )
              })}
            </div>
            <TripWeek days={monthDays} />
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
  const blake = members[0]
  const marcus = members[1]
  if (!blake || !marcus) return null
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
              <TripWindow person={blake} side="blake" line="Has the flight in" windowPlans={blakePlans} />
              <TripWindow person={marcus} side="marcus" line="Has the stay" windowPlans={marcusPlans} />
            </div>
            <p className="landing-crew landing-rise" style={riseStyle(5)}>Blake, Marcus, Gus, and Tilly</p>
          </div>
          <div className="landing-caption landing-rise" style={riseStyle(0)}>
            <h2 className="landing-caption__lead">Blake has the flight. Marcus has the stay.</h2>
            <p>Dinner on Grove is on both phones, and Tilly is on it.</p>
          </div>
          <div className="landing-card landing-month">
            <MonthDemo />
          </div>
          <div className="landing-caption landing-rise" style={riseStyle(0)}>
            <h2 className="landing-caption__lead">Every night, accounted for.</h2>
            <p>See where everyone sleeps, and catch the nights nobody&apos;s booked.</p>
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
