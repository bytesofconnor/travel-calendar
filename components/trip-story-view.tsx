"use client"

import { Moon } from "lucide-react"

import { AttendeeStack, type AttendeeMember } from "@/components/attendee-faces"
import { LinkedNote } from "@/components/linked-note"
import { goingLine } from "@/lib/attendees"
import { includesViewer } from "@/lib/audience"
import { PlanWhen } from "@/components/plan-when"
import { cn } from "@/lib/utils"
import type { TripItem } from "@/lib/kanban-store"
import { describePlanWhen, groupItemsByDay } from "@/lib/plan-when"
import { todayBrief, type NextLeg } from "@/lib/trip-glance"
import {
  dayIndexInTrip,
  formatChapterDate,
  inferPlanKind,
  itemMetaLine,
  shownLabel,
  shownMode,
  type PlanKind,
} from "@/lib/trip-kind"
import { TravelMark } from "@/components/travel-mark"
import { TravelRouteArc } from "@/components/travel-route-arc"
import { travelRouteArc } from "@/lib/travel-route-arc"
import { LiveWhisper } from "@/components/live-whisper"
import { bringLineForPlan, mustHaveCount, type PackRecord } from "@/lib/packing"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"
import { ProposalCard, proposalAnchorId, type ProposalCardModel } from "@/components/proposal-card"
import { TripMiniMap } from "@/components/trip-mini-map"

export interface TripStoryViewProps {
  mode: "trip" | "today"
  items: TripItem[]
  today: string
  tripStart: string
  tripEnd: string
  dayNumber?: number
  currentUserId?: string
  members?: readonly AttendeeMember[]
  emphasizeItemId?: string | null
  mustHaves?: readonly PackRecord[]
  onEditItem: (item: TripItem) => void
  onStartFlight?: () => void
  onStartStay?: () => void
  onStartPlace?: () => void
  onInvite?: () => void
  readOnly?: boolean
  weather?: DayWeatherState
  filterName?: string
  markOthers?: boolean
  className?: string
  onShowTrip?: () => void
  onShowToday?: () => void
  pinnedDate?: string | null
  landDate?: string | null
  landItemId?: string | null
  proposals?: readonly ProposalCardModel[]
  highlightedProposalId?: string | null
  onConfirmProposal?: (proposalId: string) => void
  onDismissProposal?: (proposalId: string) => void
}

function nextCopy(leg: NextLeg, today: string): string {
  const route = [leg.from, leg.to].filter(Boolean).join(" → ")
  const date = leg.date !== today ? ` · ${formatChapterDate(leg.date)}` : ""
  return [`Next`, leg.title, leg.timeLabel, route].filter(Boolean).join(" · ") + date
}

function TodaySwitch({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="today-switch" onClick={onClick}>
      {label}
    </button>
  )
}

export function PlanCard({
  item,
  day,
  dayItems,
  kind,
  members,
  emphasize,
  land,
  compact = false,
  mustHaves = [],
  viewerId,
  markOthers = false,
  onClick,
}: {
  item: TripItem
  day: string
  dayItems: readonly TripItem[]
  kind: PlanKind
  members: readonly AttendeeMember[]
  emphasize?: boolean
  land?: boolean
  compact?: boolean
  mustHaves?: readonly PackRecord[]
  viewerId?: string
  markOthers?: boolean
  onClick: () => void
}) {
  const route = compact ? null : travelRouteArc(item)
  const rawMeta = compact ? "" : itemMetaLine(item, kind)
  const hop = route ? `${item.location.trim()} → ${item.locationTo?.trim() ?? ""}` : ""
  const meta = route && hop !== " → " ? rawMeta.replace(hop, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim() : rawMeta
  const label = shownLabel(item)
  const mode = shownMode(item)
  const described = describePlanWhen(item, day, dayItems)
  const who = goingLine(item.attendeeIds, members)
  const others =
    Boolean(markOthers) &&
    !includesViewer(
      item.attendeeIds,
      viewerId,
      members.map((member) => member.userId),
    )
  const bring = compact ? null : bringLineForPlan(mustHaves, item.id)
  const count = compact ? mustHaveCount(mustHaves, item.id) : 0
  const mustLine = count > 0 ? `Must-haves · ${count}` : null
  const word = "\u200B"
  const routeMeta = route ? [route.duration, route.timezoneShift].filter(Boolean).join("  ·  ") : ""
  const routeBits = route ? [route.origin, route.destination, routeMeta].filter(Boolean) : []
  const raw = [
    `${label}${word}`,
    compact || !item.authorName ? "" : `${item.authorName}${word}`,
    `${item.title}${word}`,
    routeBits.map((part) => `${part}${word}`).join(""),
    compact || !item.confirmLine ? "" : `${item.confirmLine}${word}`,
    described.parts.map((part) => `${part.text}${word}`).join(""),
    meta ? `${meta}${word}` : "",
    mustLine ? `${mustLine}${word}` : "",
  ].join("")
  const routeDetail = routeBits.length > 0 ? `. ${routeBits.join(" ")}` : ""
  const detail = `${label}: ${item.title}${routeDetail}${meta ? `. ${meta}` : ""}. ${described.label}${who ? `. ${who}` : ""}${others ? ". Not you" : ""}${bring ? `. Bring: ${bring}` : ""}${mustLine ? `. ${mustLine}` : ""}${compact || !item.confirmLine ? "" : `. ${item.confirmLine}`}`
  return (
    <button
      type="button"
      onClick={onClick}
      data-plan-id={item.id}
      data-for={others ? "others" : undefined}
      aria-label={`${raw}. ${detail}`}
      className={cn(
        "plan-card w-full",
        `plan-card--${kind}`,
        others && "plan-card--others",
        emphasize && "plan-card--emphasize",
        land && "plan-card--land",
      )}
    >
      <span className="plan-card__rail" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          {/* Zero-width spaces keep adjacent text as separate words in the accessible name. */}
          <span className="plan-card__kind shrink-0">
            {mode ? <TravelMark mode={mode} label={label} /> : label}
            {"\u200B"}
          </span>
          {compact ? (
            <AttendeeStack attendeeIds={item.attendeeIds} members={members} inline />
          ) : item.authorName ? (
            <span className="plan-card__by ml-auto truncate">
              {item.authorName}{"\u200B"}
            </span>
          ) : null}
        </span>
        <span className="plan-card__title">{item.title}{"\u200B"}</span>
        {compact ? null : <TravelRouteArc item={item} />}
        {!compact && item.confirmLine ? (
          <span className="plan-card__meta plan-card__status">{item.confirmLine}{"\u200B"}</span>
        ) : null}
        <PlanWhen item={item} day={day} dayItems={dayItems} />
        {meta ? <span className="plan-card__meta">{meta}{"\u200B"}</span> : null}
        {bring ? <span className="plan-card__meta">Bring: {bring}{"\u200B"}</span> : null}
        {mustLine ? <span className="plan-card__meta">{mustLine}{"\u200B"}</span> : null}
        {compact ? null : <AttendeeStack attendeeIds={item.attendeeIds} members={members} />}
      </span>
    </button>
  )
}

export function TripStoryView({
  mode,
  items,
  today,
  tripStart,
  tripEnd,
  currentUserId,
  members = [],
  emphasizeItemId,
  mustHaves = [],
  onEditItem,
  onStartFlight,
  onStartStay,
  onStartPlace: _onStartPlace,
  onInvite,
  readOnly = false,
  weather,
  filterName,
  markOthers = false,
  className,
  onShowTrip,
  onShowToday,
  pinnedDate,
  landDate,
  landItemId,
  proposals = [],
  highlightedProposalId = null,
  onConfirmProposal,
  onDismissProposal,
}: TripStoryViewProps) {
  const chapters = groupItemsByDay(items)
  const proposalsByDate = new Map<string, ProposalCardModel[]>()
  for (const proposal of proposals) {
    const date = proposal.listDate ?? null
    if (!date) continue
    const list = proposalsByDate.get(date) ?? []
    list.push(proposal)
    proposalsByDate.set(date, list)
  }
  const inlineConfirm = onConfirmProposal ?? (() => {})
  const inlineDismiss = onDismissProposal ?? (() => {})
  const brief = todayBrief(items, today, tripStart, tripEnd)
  const todayItems = brief.plans
  const tomorrowHint = chapters.find((chapter) => chapter.date > today)

  if (mode === "today") {
    const place = brief.sleep?.city || todayItems[0]?.location || "Today"

    return (
      <div className={cn("flex min-h-full flex-col", className)} data-today-screen="">
        <header className="today-lead">
          <div className="today-lead__head">
            <div className="today-lead__place">
              <p className="story-kicker">
                {formatChapterDate(today)} · Day {dayIndexInTrip(today, tripStart)}
              </p>
              <h2 className="story-chapter__place">{place}</h2>
            </div>
            {onShowTrip ? <TodaySwitch label="Full trip" onClick={onShowTrip} /> : null}
          </div>
          <div className="today-meta">
            {weather ? <DayWeather date={today} readings={weather.readings} units={weather.units} /> : null}
            {brief.sleep ? (
              <p className="today-facts__line">
                <span className="plan-when__tag">
                  <Moon className="plan-when__icon" aria-hidden="true" />
                  <span>
                    Sleep here tonight
                    {brief.sleep.city ? ` · ${brief.sleep.city}` : ""}
                    {` · ${brief.sleep.title}`}
                  </span>
                </span>
              </p>
            ) : (
              <p className="today-facts__line">
                <span className="today-missing">No stay booked tonight</span>
              </p>
            )}
            {brief.nextLeg ? (
              <p className="today-facts__line today-facts__next">
                <span className="plan-when__tag">
                  <span>{nextCopy(brief.nextLeg, today)}</span>
                </span>
              </p>
            ) : null}
          </div>
          <p className="story-lede today-lead__intro" data-filler={todayItems.length > 0 ? "true" : undefined}>
            {todayItems.length === 0
              ? filterName
                ? `No plans for ${filterName} today.`
                : readOnly
                ? "Nothing planned for today."
                : "Nothing planned yet — add what’s happening."
              : "Here’s what’s on for today."}
          </p>
        </header>

        <LiveWhisper items={items} currentUserId={currentUserId} />

        <div className="flex flex-col gap-2.5 pb-4" role="list">
          {todayItems.map((item, index) => {
            const kind = index === 0 ? ("now" as const) : inferPlanKind(item)
            return (
              <div key={item.id} role="listitem">
                <PlanCard
                  item={item}
                  day={today}
                  dayItems={todayItems}
                  kind={kind}
                  members={members}
                  emphasize={index === 0 || item.id === emphasizeItemId}
                  mustHaves={mustHaves}
                  viewerId={currentUserId}
                  markOthers={markOthers}
                  onClick={() => onEditItem(item)}
                />
              </div>
            )
          })}
        </div>
        {(proposalsByDate.get(today) ?? []).length > 0 ? (
          <div className="proposal-inline">
            {(proposalsByDate.get(today) ?? []).map((proposal) => (
              <ProposalCard
                key={proposal.proposalId}
                row={proposal}
                highlighted={highlightedProposalId === proposal.proposalId}
                anchorId={proposalAnchorId(proposal.proposalId, "inline", proposal.listDate)}
                onConfirm={inlineConfirm}
                onDismiss={inlineDismiss}
              />
            ))}
          </div>
        ) : null}

        {tomorrowHint && !brief.nextLeg ? (
          <p className="story-lede pb-4">
            Tomorrow · {tomorrowHint.items[0]?.title ?? formatChapterDate(tomorrowHint.date)}
          </p>
        ) : null}

      </div>
    )
  }

  if (items.length === 0 && filterName && proposals.length === 0) {
    return (
      <div className={cn("flex flex-col gap-3 py-6", className)}>
        {onShowToday ? <TodaySwitch label="Today" onClick={onShowToday} /> : null}
        <p className="story-lede" role="status">
          No plans for {filterName}.
        </p>
      </div>
    )
  }

  if (items.length === 0 && proposals.length === 0) {
    if (readOnly) {
      return (
        <div className={cn("flex flex-col gap-3 py-6", className)}>
          {onShowToday ? <TodaySwitch label="Today" onClick={onShowToday} /> : null}
          <p className="story-lede" role="status">
            No confirmed plans on this trip yet.
          </p>
        </div>
      )
    }
    return (
      <div className={cn("flex min-h-full flex-col pb-6 pt-5", className)}>
        {onShowToday ? <TodaySwitch label="Today" onClick={onShowToday} /> : null}
        <header>
          <p className="create-join__eyebrow create-join__eyebrow--ink">
            <span className="create-join__eyebrow-dot" aria-hidden="true" />
            Together
          </p>
          <h2 className="story-display story-display--arrive mt-2">Start the story</h2>
          <p className="story-lede mt-3">
            Flights and stays first — then fill the days between.
          </p>
        </header>

        <ul className="arrive-list mt-6" aria-label="Ways to start">
          <li>
            <button type="button" onClick={onStartFlight} className="arrive-row arrive-row--flight" disabled={!onStartFlight}>
              <span className="arrive-row__kind">Flight</span>
              <span className="arrive-row__copy">
                <span className="arrive-row__title">Add your flights</span>
                <span className="arrive-row__meta">Anchors the trip</span>
              </span>
              <span className="arrive-row__go" aria-hidden="true">
                →
              </span>
            </button>
          </li>
          <li>
            <button type="button" onClick={onStartStay} className="arrive-row arrive-row--stay" disabled={!onStartStay}>
              <span className="arrive-row__kind">Stay</span>
              <span className="arrive-row__copy">
                <span className="arrive-row__title">Add where you&apos;re staying</span>
                <span className="arrive-row__meta">Home base for each city</span>
              </span>
              <span className="arrive-row__go" aria-hidden="true">
                →
              </span>
            </button>
          </li>
        </ul>

        <div className="mt-auto space-y-4 pt-8">
          <button type="button" onClick={onInvite} className="create-join__submit" disabled={!onInvite}>
            <span>Invite people</span>
            <span className="create-join__submit-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </div>
    )
  }

  const shown = [...chapters]
  if (pinnedDate && !shown.some((chapter) => chapter.date === pinnedDate)) {
    shown.push({ date: pinnedDate, items: [] })
    shown.sort((left, right) => left.date.localeCompare(right.date))
  }
  for (const date of proposalsByDate.keys()) {
    if (!shown.some((chapter) => chapter.date === date)) {
      shown.push({ date, items: [] })
    }
  }
  shown.sort((left, right) => left.date.localeCompare(right.date))

  return (
    <div className={cn("flex min-h-full flex-col", className)}>
      <div className="story-lead">
        {onShowToday ? <TodaySwitch label="Today" onClick={onShowToday} /> : null}
        <LiveWhisper items={items} currentUserId={currentUserId} />
      </div>

      {shown.map((chapter) => {
        const stay = chapter.items.find((item) => inferPlanKind(item) === "stay")
        const place = chapter.items.length === 0 ? "Nothing planned" : stay?.location || chapter.items[0]?.location || "—"
        const note = stay && stay.startDate === chapter.date ? stay.notes?.trim() || undefined : undefined
        return (
          <section
            key={chapter.date}
            className="day-section"
            aria-labelledby={`chapter-date-${chapter.date} chapter-${chapter.date}`}
          >
            <header className="day-header" data-day-header={chapter.date}>
              <p id={`chapter-date-${chapter.date}`} className="story-chapter__date">
                {formatChapterDate(chapter.date)}
              </p>
              <h2 id={`chapter-${chapter.date}`} tabIndex={-1} className="story-chapter__place mt-1.5">
                {place}
              </h2>
              {weather ? (
                <DayWeather date={chapter.date} readings={weather.readings} units={weather.units} />
              ) : null}
              {note ? <LinkedNote text={note} className="story-chapter__note" /> : null}
            </header>
            <TripMiniMap className="mb-2.5" items={chapter.items} date={chapter.date} />
            <div className="flex flex-col gap-2.5" role="list">
              {chapter.items.map((item) => {
                const kind = inferPlanKind(item)
                return (
                  <div key={item.id} role="listitem">
                    <PlanCard
                      item={item}
                      day={chapter.date}
                      dayItems={chapter.items}
                      kind={kind}
                      members={members}
                      emphasize={item.id === emphasizeItemId}
                      land={chapter.date === landDate && item.id === landItemId}
                      mustHaves={mustHaves}
                      viewerId={currentUserId}
                      markOthers={markOthers}
                      onClick={() => onEditItem(item)}
                    />
                  </div>
                )
              })}
            </div>
            {(proposalsByDate.get(chapter.date) ?? []).length > 0 ? (
              <div className="proposal-inline">
                {(proposalsByDate.get(chapter.date) ?? []).map((proposal) => (
                  <ProposalCard
                    key={proposal.proposalId}
                    row={proposal}
                    highlighted={highlightedProposalId === proposal.proposalId}
                    anchorId={proposalAnchorId(proposal.proposalId, "inline", proposal.listDate)}
                    onConfirm={inlineConfirm}
                    onDismiss={inlineDismiss}
                  />
                ))}
              </div>
            ) : null}
          </section>
        )
      })}


      <p className="sr-only">
        Trip runs {tripStart} to {tripEnd}
      </p>
    </div>
  )
}
