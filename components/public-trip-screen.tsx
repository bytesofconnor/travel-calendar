"use client"

import { useMemo, useState } from "react"

import { DaySheet } from "@/components/day-sheet"
import { PageInset } from "@/components/page-shell"
import { StoryChrome } from "@/components/story-chrome"
import { TripListBody } from "@/components/trip-list-body"
import { TripMiniMap } from "@/components/trip-mini-map"
import { TripMonthView } from "@/components/trip-month-view"
import { TravelRouteArc } from "@/components/travel-route-arc"
import { TripWorkspace } from "@/components/trip-workspace"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useDayWeather } from "@/components/day-weather"
import { useTripThemePack } from "@/components/use-trip-theme-pack"
import { formatPlanSpan, formatTripDateRange, localIsoDate } from "@/lib/format-dates"
import { displayLink } from "@/lib/links"
import { formatClock } from "@/lib/plan-when"
import type { PublicTripShare } from "@/lib/share-link/public"
import { shareItems, shareMembers } from "@/lib/share-link/view"
import { tripDayCount } from "@/lib/trip-kind"
import type { TripItem } from "@/lib/kanban-store"

export function PublicTripScreen({
  trip,
  today: todayProp,
}: {
  trip: PublicTripShare
  today?: string | null
}) {
  useTripThemePack(trip.themePack)
  const members = useMemo(() => shareMembers(trip), [trip])
  const items = useMemo(() => shareItems(trip), [trip])
  const today = todayProp && /^\d{4}-\d{2}-\d{2}$/.test(todayProp) ? todayProp : localIsoDate()
  const weather = useDayWeather(items, { start: trip.startDate, end: trip.endDate })
  const [mode, setMode] = useState<"list" | "month">("list")
  const [monthDay, setMonthDay] = useState<string | null>(null)
  const [daySheet, setDaySheet] = useState<{ date: string; planId: string | null } | null>(null)
  const [plan, setPlan] = useState<TripItem | null>(null)
  const dayCount = tripDayCount(trip.startDate, trip.endDate)
  const coverMeta = [
    formatTripDateRange(trip.startDate, trip.endDate),
    `${dayCount} day${dayCount === 1 ? "" : "s"}`,
    `${members.length} going`,
  ].join(" · ")

  function openPlan(item: TripItem) {
    setPlan(item)
  }

  return (
    <>
      <TripWorkspace
        mode={mode}
        tripName={trip.name}
        meta={coverMeta}
        coverImageUrl={trip.coverImageUrl}
        toolbar={(options) => (
          <StoryChrome
            compact={options?.compact}
            mode={mode}
            onModeChange={setMode}
            travelers={members}
          />
        )}
        banners={
          <PageInset>
            <p className="py-2">
              <span
                className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-sm font-medium text-foreground"
                data-view-only=""
              >
                View-only trip
              </span>
            </p>
          </PageInset>
        }
      >
        {mode === "month" ? (
          <TripMonthView
            items={items}
            tripStart={trip.startDate}
            tripEnd={trip.endDate}
            today={today}
            onEditItem={openPlan}
            selectedDate={daySheet?.date ?? monthDay}
            onSelectDate={(date, planId) => {
              if (window.matchMedia("(max-width: 767px)").matches) {
                setMonthDay(date)
                return
              }
              setDaySheet({ date, planId: planId ?? null })
            }}
            weather={weather}
            members={members}
          />
        ) : (
          <TripListBody
            className="trip-list__story"
            items={items}
            today={today}
            tripStart={trip.startDate}
            tripEnd={trip.endDate}
            members={members}
            weather={weather}
            readOnly
            onEditItem={openPlan}
          />
        )}
      </TripWorkspace>

      <DaySheet
        open={daySheet !== null}
        date={daySheet?.date ?? trip.startDate}
        planId={daySheet?.planId}
        items={items}
        tripStart={trip.startDate}
        tripEnd={trip.endDate}
        members={members}
        weather={weather}
        onOpenChange={(open) => {
          if (!open) setDaySheet(null)
        }}
        onSelectDate={(date) => setDaySheet({ date, planId: null })}
        onOpenPlan={openPlan}
      />

      <Dialog open={plan !== null} onOpenChange={(open) => { if (!open) setPlan(null) }}>
        <DialogContent className="max-w-md border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle>{plan?.title ?? "Plan"}</DialogTitle>
            <DialogDescription>
              {plan ? formatPlanSpan(plan.startDate, plan.endDate) : "Confirmed plan"}
            </DialogDescription>
          </DialogHeader>
          {plan ? <PublicPlanDetail item={plan} going={trip.items.find((item) => item.id === plan.id)?.going ?? []} /> : null}
          <Button type="button" className="h-11" onClick={() => setPlan(null)}>
            Close
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}

function PublicPlanDetail({ item, going }: { item: TripItem; going: string[] }) {
  const place = [item.location, item.locationTo].filter(Boolean).join(" → ")
  const clock = [formatClock(item.startTime), formatClock(item.endTime)].filter(Boolean).join(" – ")
  const link = displayLink(item.link?.url ?? "", item.link?.label)
  return (
    <div className="space-y-2 text-sm leading-6 text-foreground">
      {clock ? <p>{clock}</p> : null}
      <TravelRouteArc item={item} size="detail" />
      {place ? <p>{place}</p> : null}
      {item.location.trim() || item.place ? <TripMiniMap item={item} /> : null}
      {item.address ? <p>{item.address}</p> : null}
      {going.length > 0 ? <p>Who&apos;s going: {going.join(", ")}</p> : null}
      {link ? (
        <p>
          <a href={link.href} className="underline" target="_blank" rel="noreferrer">
            {link.text}
          </a>
        </p>
      ) : null}
    </div>
  )
}
