"use client"

import { useState } from "react"

import type { GapAction, TripGap, TripHomeModel, UpcomingItem } from "@/lib/trip-home/detect"
import { resolveAttendance } from "@/lib/attendees"
import { includesViewer } from "@/lib/audience"
import { hueFor } from "@/lib/person-hue"
import { initial } from "@/lib/trip-kind"
import { OtherFaces, type FaceMark } from "@/components/audience-toggle"
import { TravelMark } from "@/components/travel-mark"
import { readTravelMode } from "@/lib/travel-mode"
import { firstName } from "@/lib/travelers"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"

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

type TripHomeProps = {
  model: TripHomeModel
  members: TripHomeMember[]
  claims: TripHomeClaim[]
  currentUserId?: string
  onClaim: (gapId: string, claimed: boolean) => void
  onAction: (action: GapAction) => void
  onOpenItem: (id: string) => void
  weather?: DayWeatherState
  className?: string
}

function UpcomingMark({ item }: { item: UpcomingItem }) {
  const mode = readTravelMode(item.mark.toLowerCase()) ?? (item.mark === "Ride" ? "ride" : undefined)
  if (!mode) return <>{item.mark}</>
  return <TravelMark mode={mode} label={item.mark} />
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

function OthersNote({ people }: { people: readonly FaceMark[] | undefined }) {
  if (!people || people.length === 0) return null
  return (
    <>
      <OtherFaces people={people} />
      <span className="sr-only">{`${people.map((person) => person.name).join(", ")}. Not you`}</span>
    </>
  )
}

export function TripHome({
  model,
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
  const [next, ...rest] = model.upcoming
  if (!next && model.gaps.length === 0) return null

  function claim(gap: TripGap, claimed: boolean) {
    onClaim(gap.id, claimed)
    setLive(claimed ? `You're on it: ${gap.title}` : `Undid ${gap.title}`)
  }

  return (
    <section className={className ? `trip-home ${className}` : "trip-home"} data-trip-home="" aria-label="Trip home">
      <p className="trip-home__live" aria-live="polite">
        {live}
      </p>
      <div className="trip-home__section">
        <h2 className="trip-home__kicker">What&apos;s next</h2>
        {next ? (
          <>
            <button
              type="button"
              className="trip-home__hero"
              data-kind={next.kind}
              data-for={next.faces?.length ? "others" : undefined}
              onClick={() => onOpenItem(next.id)}
            >
              <span className="trip-home__copy">
                <span className="trip-home__kind"><UpcomingMark item={next} /></span>
                <span className="trip-home__name">{next.title}</span>
                <span className="trip-home__when">{next.whenLabel}</span>
              </span>
              <OthersNote people={next.faces} />
              <span className="trip-home__countdown">{next.countdown}</span>
            </button>
            {weather ? (
              <DayWeather date={next.startDate} readings={weather.readings} units={weather.units} />
            ) : null}
            {rest.length > 0 ? (
              <ol className="trip-home__list">
                {rest.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="trip-home__row"
                      data-for={item.faces?.length ? "others" : undefined}
                      onClick={() => onOpenItem(item.id)}
                    >
                      <span className="trip-home__copy">
                        <span className="trip-home__kind"><UpcomingMark item={item} /></span>
                        <span className="trip-home__name">{item.title}</span>
                      </span>
                      <span className="trip-home__meta">
                        <OthersNote people={item.faces} />
                        <span className="trip-home__countdown">{item.countdown}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
          </>
        ) : (
          <p className="trip-home__quiet">Nothing else is coming up.</p>
        )}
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
          <ul className="trip-home__gaps">
            {model.gaps.map((gap) => {
              const claimRow = claims.find((entry) => entry.gapId === gap.id)
              const holder = claimRow ? members.find((member) => member.userId === claimRow.userId) : undefined
              const mine = Boolean(claimRow && currentUserId && claimRow.userId === currentUserId)
              const holderName = firstName(holder?.displayName ?? claimRow?.displayName ?? "Someone")
              return (
                <li key={gap.id} className="trip-home__gap" data-kind={gap.kind} data-claimed={claimRow ? "true" : "false"}>
                  <p className="trip-home__name">{gap.title}</p>
                  <p className="trip-home__detail">{gap.detail}</p>
                  {claimRow ? (
                    <p className="trip-home__who">
                      <span
                        className="trip-home__avatar"
                        aria-hidden="true"
                        data-hue={claimRow ? hueFor(claimRow.userId, members) : undefined}
                      >
                        {holder?.image ? (
                          <span
                            className="trip-home__avatar-photo"
                            style={{ backgroundImage: `url("${holder.image.replace(/["\\)]/g, "")}")` }}
                          />
                        ) : (
                          initial(holder?.displayName ?? holderName)
                        )}
                      </span>
                      <span>{mine ? "You're on it" : `${holderName}'s on it`}</span>
                    </p>
                  ) : null}
                  <div className="trip-home__actions">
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
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
