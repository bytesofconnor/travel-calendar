"use client"

import { useState } from "react"

import type { GapAction, TripGap, TripHomeModel, UpcomingItem } from "@/lib/trip-home/detect"
import { resolveAttendance } from "@/lib/attendees"
import { includesViewer } from "@/lib/audience"
import { Avatar } from "@/components/avatar"
import { hueFor } from "@/lib/person-hue"
import { OtherFaces, type FaceMark } from "@/components/audience-toggle"
import { TravelMark } from "@/components/travel-mark"
import { readTravelMode } from "@/lib/travel-mode"
import { firstName } from "@/lib/travelers"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"
import { Tile, type TileRail } from "@/components/tile/tile"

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

function railFor(kind: string): TileRail {
  if (kind === "flight" || kind === "transport") return "flight"
  if (kind === "stay" || kind === "uncovered-night" || kind === "stay-flight-mismatch") return "stay"
  return "ink"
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
          <div className="bento">
            {[next, ...rest].map((item, index) => (
              <Tile
                key={item.id}
                size={index === 0 ? "2x2" : "2x1"}
                className={index === 0 ? "trip-home__hero" : "trip-home__row"}
                kind={item.kind}
                forOthers={Boolean(item.faces?.length)}
                rail={railFor(item.kind)}
                label={item.title}
                kicker={<UpcomingMark item={item} />}
                title={item.title}
                body={
                  <>
                    {index === 0 ? <span className="trip-home__when">{item.whenLabel}</span> : null}
                    <span className="trip-home__meta">
                      <OthersNote people={item.faces} />
                      <span className="trip-home__countdown">{item.countdown}</span>
                    </span>
                  </>
                }
                onClick={() => onOpenItem(item.id)}
              />
            ))}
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
    </section>
  )
}
