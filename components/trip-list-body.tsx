"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"

import { TripNights } from "@/components/trip-nights"
import { TripStoryView, type TripStoryViewProps } from "@/components/trip-story-view"
import { tripNights } from "@/lib/trip-glance"
import { isDateInTrip } from "@/lib/trip-kind"

export type DayLand = {
  date: string
  itemId: string | null
}

function stickyLine(scroller: HTMLElement) {
  const toolbar = scroller.querySelector("[data-trip-toolbar]")
  if (toolbar instanceof HTMLElement && getComputedStyle(toolbar).position === "sticky") {
    return toolbar.getBoundingClientRect().bottom
  }
  return scroller.getBoundingClientRect().top
}

function reveal(panel: HTMLElement) {
  const scroller = panel.closest("[data-trip-scroll]")
  if (!(scroller instanceof HTMLElement)) {
    panel.scrollIntoView({ block: "start" })
    return
  }
  const toolbar = scroller.querySelector("[data-trip-toolbar]")
  const sticky =
    toolbar instanceof HTMLElement && getComputedStyle(toolbar).position === "sticky"
      ? toolbar.getBoundingClientRect().height
      : 0
  const visibleTop = scroller.getBoundingClientRect().top + sticky + 12
  const panelTop = panel.getBoundingClientRect().top
  scroller.scrollTo({ top: scroller.scrollTop + panelTop - visibleTop, behavior: "auto" })
}

function placeDay(header: HTMLElement) {
  const scroller = header.closest("[data-trip-scroll]")
  if (!(scroller instanceof HTMLElement)) {
    header.scrollIntoView({ block: "start" })
    return
  }
  const top = header.getBoundingClientRect().top
  scroller.scrollTo({
    top: scroller.scrollTop + top - stickyLine(scroller),
    behavior: "auto",
  })
}

export function TripListBody({
  home,
  land = null,
  nightItems,
  forceAll = false,
  ...story
}: Omit<TripStoryViewProps, "mode" | "onShowTrip" | "onShowToday" | "pinnedDate" | "landDate" | "landItemId"> & {
  home?: ReactNode
  land?: DayLand | null
  nightItems?: TripStoryViewProps["items"]
  forceAll?: boolean
}) {
  const inTrip = isDateInTrip(story.today, story.tripStart, story.tripEnd)
  const [pane, setPane] = useState<"today" | "all">(land || forceAll ? "all" : inTrip ? "today" : "all")
  const [pinnedDate, setPinnedDate] = useState<string | null>(land?.date ?? null)
  const jumpDate = useRef<string | null>(null)
  const landedKey = useRef<string | null>(null)
  const shown = forceAll ? "all" : inTrip ? pane : "all"

  const nights = useMemo(
    () => tripNights(nightItems ?? story.items, story.tripStart, story.tripEnd),
    [nightItems, story.items, story.tripEnd, story.tripStart],
  )

  useEffect(() => {
    const date = jumpDate.current
    if (!date || shown !== "all") return
    const heading = document.getElementById(`chapter-${date}`)
    if (!(heading instanceof HTMLElement)) return
    jumpDate.current = null
    reveal(heading)
    heading.focus({ preventScroll: true })
  }, [shown, pinnedDate, story.items])

  useLayoutEffect(() => {
    if (!land) return
    const key = `${land.date}:${land.itemId ?? ""}`
    if (shown !== "all" || pinnedDate !== land.date) {
      if (landedKey.current === key) return
      setPinnedDate(land.date)
      setPane("all")
      return
    }
    const heading = document.getElementById(`chapter-${land.date}`)
    const header = heading?.closest("[data-day-header]")
    if (!(heading instanceof HTMLElement) || !(header instanceof HTMLElement)) return
    const scroller = header.closest("[data-trip-scroll]")
    const already =
      landedKey.current === key &&
      scroller instanceof HTMLElement &&
      Math.abs(header.getBoundingClientRect().top - stickyLine(scroller)) <= 1
    if (already) return
    landedKey.current = key
    placeDay(header)
    heading.focus({ preventScroll: true })
    if (!(scroller instanceof HTMLElement)) return
    const parked = scroller.scrollTop
    let cancelled = false
    document.fonts?.ready
      .then(() => {
        if (cancelled || landedKey.current !== key || Math.abs(scroller.scrollTop - parked) > 1) return
        if (Math.abs(header.getBoundingClientRect().top - stickyLine(scroller)) > 1) {
          placeDay(header)
          heading.focus({ preventScroll: true })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [land, pinnedDate, shown])

  function jump(date: string) {
    jumpDate.current = date
    setPinnedDate(date)
    setPane("all")
  }

  return (
    <div className="trip-list" data-pane={shown}>
      <TripNights nights={nights} today={story.today} onSelect={jump} />
      {home}
      <TripStoryView
        {...story}
        mode={shown === "today" ? "today" : "trip"}
        pinnedDate={pinnedDate}
        landDate={land?.date ?? null}
        landItemId={land?.itemId ?? null}
        onShowTrip={
          inTrip
            ? () => {
                setPane("all")
                const scroller = document.querySelector("[data-trip-scroll]")
                if (scroller instanceof HTMLElement) scroller.scrollTop = 0
              }
            : undefined
        }
        onShowToday={inTrip ? () => setPane("today") : undefined}
      />
    </div>
  )
}
