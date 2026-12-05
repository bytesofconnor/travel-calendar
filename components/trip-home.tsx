"use client"

import { useState } from "react"
import { BedDouble, ChevronDown, MapPin, Moon, Sunrise } from "lucide-react"

import { pulseLine, type GapAction, type TripGap, type TripHomeModel, type UpcomingItem } from "@/lib/trip-home/detect"
import { goingLine, resolveAttendance } from "@/lib/attendees"
import { includesViewer } from "@/lib/audience"
import { Avatar } from "@/components/avatar"
import { AttendeeStack, type AttendeeMember } from "@/components/attendee-faces"
import { hueFor } from "@/lib/person-hue"
import { type FaceMark } from "@/components/audience-toggle"
import { TravelMark } from "@/components/travel-mark"
import { readTravelMode } from "@/lib/travel-mode"
import { firstName } from "@/lib/travelers"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"
import { Tile, type TileRail } from "@/components/tile/tile"
import { describePlanWhen, formatClock, type WhenPart, type WhenPlan } from "@/lib/plan-when"
import { stayNights } from "@/lib/trip-kind"

import "./trip-home.css"

export type TripHomeMember = {
  userId: string
  displayName: string
  image?: string | null
  joinedAt?: number
}

export type TripHomeClaim = {
  gapId: string
  userId: string
  displayName: string
}

export type TripHomePlan = WhenPlan & {
  authorName?: string
  confirmLine?: string
  attendeeIds?: readonly string[]
  travelMode?: string
}

type TripHomeProps = {
  model: TripHomeModel
  plans?: readonly TripHomePlan[]
  members: TripHomeMember[]
  claims: TripHomeClaim[]
  currentUserId?: string
  onClaim: (gapId: string, claimed: boolean) => void
  onAction: (action: GapAction) => void
  onOpenItem: (id: string) => void
  weather?: DayWeatherState
  className?: string
}

function railFor(kind: string): TileRail {
  if (kind === "flight" || kind === "transport") return "flight"
  if (kind === "stay" || kind === "uncovered-night" || kind === "stay-flight-mismatch") return "stay"
  return "ink"
}

function UpcomingMark({ item }: { item: UpcomingItem }) {
  const mode = readTravelMode(item.mark.toLowerCase()) ?? (item.mark === "Ride" ? "ride" : undefined)
  if (mode) return <TravelMark mode={mode} label={item.mark} />
  const Icon = item.kind === "stay" || item.mark === "Stay" ? BedDouble : MapPin
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{item.mark}</span>
    </span>
  )
}

function ownerStatus(author: string, confirm: string): string {
  const name = firstName(author)
  let rest = confirm.trim()
  if (name && rest.toLowerCase().startsWith(name.toLowerCase())) {
    rest = rest.slice(name.length).replace(/^[\s,·]+/, "").trim()
  }
  rest = rest.replace(/^proposed\b[\s·]*/i, "").trim()
  if (!name) return rest
  if (!rest) return name
  return `${name} · ${rest}`
}

function emphasisPart(parts: readonly WhenPart[]): WhenPart | null {
  return parts.find((part) => part.text === "Sleep here tonight") ?? parts.find((part) => part.text === "Wake up here") ?? null
}

function cardLine(item: UpcomingItem, plan: TripHomePlan | undefined): string {
  const origin = (plan?.location ?? item.location).trim()
  const destination = (plan?.locationTo ?? item.locationTo ?? "").trim()
  const route = origin && destination ? `${origin} → ${destination}` : ""
  const end = plan ? formatClock(plan.endTime) : null
  const start = plan ? formatClock(plan.startTime) : null
  if (route) {
    const when = end ? `arrive ${end}` : start
    return when ? `${route} · ${when}` : route
  }
  if (plan && item.kind === "stay") {
    const nights = stayNights(plan.startDate, plan.endDate)
    const nightsLabel = `${nights} night${nights === 1 ? "" : "s"}`
    return origin ? `${origin} · ${nightsLabel}` : nightsLabel
  }
  const when = end ? `arrive ${end}` : start
  if (origin && when) return `${origin} · ${when}`
  return origin || when || ""
}

export function noteOthers<T extends { id: string }>(
  upcoming: readonly T[],
  plans: readonly { id: string; attendeeIds?: readonly string[] | undefined }[],
  members: readonly TripHomeMember[],
  viewerId: string | null | undefined,
  mark: boolean,
): (T & { faces?: readonly FaceMark[] })[] {
  if (!mark) return upcoming.map((item) => item)
  const memberIds = members.map((member) => member.userId)
  return upcoming.map((item) => {
    const plan = plans.find((entry) => entry.id === item.id)
    if (!plan || includesViewer(plan.attendeeIds, viewerId, memberIds)) return item
    const attendance = resolveAttendance(plan.attendeeIds, memberIds)
    const faces = attendance.includedIds.flatMap((id) => {
      const member = members.find((entry) => entry.userId === id)
      return member ? [{ name: member.displayName, hue: hueFor(member.userId, members) }] : []
    })
    return faces.length > 0 ? { ...item, faces } : item
  })
}

function FactTag({ part }: { part: WhenPart }) {
  return (
    <span className="plan-when__tag">
      {part.icon === "sunrise" ? <Sunrise className="plan-when__icon" aria-hidden="true" /> : null}
      {part.icon === "moon" ? <Moon className="plan-when__icon" aria-hidden="true" /> : null}
      <span>{part.text}</span>
    </span>
  )
}

export function TripHome({
  model,
  plans = [],
  members,
  claims,
  currentUserId,
  onClaim,
  onAction,
  onOpenItem,
  weather,
  className,
}: TripHomeProps) {
  const [live, setLive] = useState("")
  const [open, setOpen] = useState(false)
  const [next, ...rest] = model.upcoming
  const line = pulseLine(next?.title, model.gaps.length)
  if (!line) return null

  function claim(gap: TripGap, claimed: boolean) {
    onClaim(gap.id, claimed)
    setLive(claimed ? `You're on it: ${gap.title}` : `Undid ${gap.title}`)
  }

  return (
    <section
      className={className ? `trip-home ${className}` : "trip-home"}
      data-trip-home=""
      data-open={open ? "true" : "false"}
      aria-label="Trip home"
    >
      <p className="trip-home__live" aria-live="polite">
        {live}
      </p>
      <button
        type="button"
        className="trip-pulse"
        aria-expanded={open}
        aria-controls="trip-home-detail"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="trip-pulse__line">{line}</span>
        <ChevronDown className="trip-pulse__chevron" aria-hidden="true" />
      </button>
      <div id="trip-home-detail" className="trip-home__panel">
      <div className="trip-home__section">
        <h2 className="trip-home__kicker">What&apos;s next</h2>
        {next ? (
          <div className="bento">
            {[next, ...rest].map((item) => {
              const plan = plans.find((entry) => entry.id === item.id)
              const described = plan ? describePlanWhen(plan, plan.startDate, plans).parts : []
              const emphasis = emphasisPart(described)
              const line = cardLine(item, plan)
              const author = plan?.authorName?.trim() ?? ""
              const status = ownerStatus(author, plan?.confirmLine?.trim() ?? "")
              const going = goingLine(plan?.attendeeIds, members)
              const roster: AttendeeMember[] = members
              return (
                <Tile
                  key={item.id}
                  size="2x1"
                  className="trip-home__row"
                  kind={item.kind}
                  forOthers={Boolean(item.faces?.length)}
                  rail={railFor(item.kind)}
                  label={item.title}
                  kicker={
                    <span className="trip-home__head">
                      <UpcomingMark item={item} />
                      <span className="trip-home__chip">{item.countdown}</span>
                    </span>
                  }
                  title={item.title}
                  body={
                    <>
                      {emphasis ? <FactTag part={emphasis} /> : null}
                      {line ? <span className="trip-home__line">{line}</span> : null}
                      {status || roster.length > 0 || item.faces?.length ? (
                        <span className="trip-home__people">
                          {status ? <span className="trip-home__owner">{status}</span> : <span />}
                          {roster.length > 0 ? (
                            <AttendeeStack attendeeIds={plan?.attendeeIds} members={roster} />
                          ) : null}
                          {item.faces?.length ? (
                            <span className="sr-only">{`${item.faces.map((person) => person.name).join(", ")}. Not you`}</span>
                          ) : null}
                        </span>
                      ) : null}
                      {going ? <span className="sr-only">{going}</span> : null}
                    </>
                  }
                  onClick={() => onOpenItem(item.id)}
                />
              )
            })}
          </div>
        ) : (
          <p className="trip-home__quiet">Nothing else is coming up.</p>
        )}
        {weather && next ? (
          <DayWeather date={next.startDate} readings={weather.readings} units={weather.units} />
        ) : null}
      </div>
      <div className="trip-home__section">
        <h2 className="trip-home__kicker">What&apos;s missing</h2>
        {model.gaps.length > 0 ? (
          <p className="trip-home__hint">
            I&apos;m on it puts your face on this. It doesn&apos;t add the plan.
          </p>
        ) : null}
        {model.covered ? (
          <p className="trip-home__covered" role="status">
            Everything&apos;s covered
          </p>
        ) : (
          <div className="bento">
            {model.gaps.map((gap) => {
              const claimRow = claims.find((entry) => entry.gapId === gap.id)
              const holder = claimRow ? members.find((member) => member.userId === claimRow.userId) : undefined
              const mine = Boolean(claimRow && currentUserId && claimRow.userId === currentUserId)
              const holderName = firstName(holder?.displayName ?? claimRow?.displayName ?? "Someone")
              return (
                <Tile
                  key={gap.id}
                  size="2x1"
                  kind={gap.kind}
                  rail={railFor(gap.kind)}
                  state={claimRow ? "selected" : "rest"}
                  label={gap.title}
                  title={gap.title}
                  body={
                    <>
                      <p className="trip-home__detail">{gap.detail}</p>
                      {claimRow ? (
                        <p className="trip-home__who">
                          <span className="trip-home__claim-dot" aria-hidden="true" />
                          <Avatar
                            person={{
                              userId: claimRow.userId,
                              displayName: holder?.displayName ?? claimRow.displayName ?? holderName,
                              image: holder?.image,
                            }}
                            roster={members}
                            size="claim"
                          />
                          <span>{mine ? "You're on it" : `${holderName}'s on it`}</span>
                        </p>
                      ) : null}
                    </>
                  }
                  footer={
                    <>
                      <button
                        type="button"
                        className="trip-home__btn"
                        onClick={() => onAction(gap.action)}
                        aria-label={`${gap.action.label}: ${gap.title}`}
                      >
                        {gap.action.label}
                      </button>
                      {mine ? (
                        <button
                          type="button"
                          className="trip-home__btn trip-home__btn--ghost"
                          onClick={() => claim(gap, false)}
                          aria-label={`Undo: ${gap.title}`}
                        >
                          Undo
                        </button>
                      ) : claimRow ? null : (
                        <button
                          type="button"
                          className="trip-home__btn trip-home__btn--ghost"
                          onClick={() => claim(gap, true)}
                          aria-label={`I'm on it: ${gap.title}`}
                        >
                          I&apos;m on it
                        </button>
                      )}
                    </>
                  }
                />
              )
            })}
          </div>
        )}
      </div>
      </div>
    </section>
  )
}
