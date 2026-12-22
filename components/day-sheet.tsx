"use client"

import { useEffect, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react"

import { OthersCount } from "@/components/audience-toggle"
import { PlanCard } from "@/components/trip-story-view"
import { TripMiniMap } from "@/components/trip-mini-map"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"
import type { AttendeeMember } from "@/components/attendee-faces"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { TripItem } from "@/lib/kanban-store"
import { itemsOnDay } from "@/lib/month-layout"
import type { PackRecord } from "@/lib/packing"
import { dayCity } from "@/lib/trip-glance"
import { inferPlanKind } from "@/lib/trip-kind"

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

interface DaySheetProps {
  open: boolean
  date: string
  planId?: string | null
  items: TripItem[]
  tripStart: string
  tripEnd: string
  members: readonly AttendeeMember[]
  mustHaves?: readonly PackRecord[]
  weather?: DayWeatherState
  onOpenChange: (open: boolean) => void
  onSelectDate: (date: string) => void
  onOpenPlan: (item: TripItem) => void
  onAdd?: (date: string) => void
  viewerId?: string
  markOthers?: boolean
  othersOnDay?: number
  onShowEveryone?: () => void
}

function shiftIso(iso: string, delta: number) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

function heading(iso: string) {
  const date = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`
}

function tripScroll() {
  const scroller = document.querySelector("[data-trip-scroll]")
  return scroller instanceof HTMLElement ? scroller : null
}

function pinScroll(scroller: HTMLElement, saved: number) {
  if (Math.abs(scroller.scrollTop - saved) > 1) scroller.scrollTop = saved
}

export function DaySheet({
  open,
  date,
  items,
  tripStart,
  tripEnd,
  members,
  mustHaves = [],
  weather,
  onOpenChange,
  onSelectDate,
  onOpenPlan,
  onAdd,
  viewerId,
  markOthers = false,
  othersOnDay = 0,
  onShowEveryone,
}: DaySheetProps) {
  const savedScroll = useRef<number | null>(null)
  const focusDate = useRef(date)

  function restoreScroll() {
    const saved = savedScroll.current
    const scroller = tripScroll()
    if (saved == null || !scroller) return
    pinScroll(scroller, saved)
  }

  useLayoutEffect(() => {
    if (open) focusDate.current = date
    if (open && savedScroll.current == null) {
      const scroller = tripScroll()
      if (scroller) savedScroll.current = scroller.scrollTop
    }
    restoreScroll()
  }, [open, date])

  useEffect(() => {
    const scroller = tripScroll()
    const saved = savedScroll.current
    if (!scroller || saved == null) return
    const pin = () => pinScroll(scroller, saved)
    pin()
    if (!open) {
      let frames = 0
      let raf = 0
      const tick = () => {
        pin()
        frames += 1
        if (frames < 8) raf = requestAnimationFrame(tick)
        else savedScroll.current = null
      }
      raf = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(raf)
    }
    scroller.addEventListener("scroll", pin)
    const raf = requestAnimationFrame(pin)
    return () => {
      cancelAnimationFrame(raf)
      scroller.removeEventListener("scroll", pin)
      pin()
    }
  }, [open, date])

  const dayItems = itemsOnDay(items, date)
  const city = dayCity(items, date, tripStart, tripEnd)
  const title = heading(date)

  function onHandlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const handle = event.currentTarget
    const startY = event.clientY
    const startX = event.clientX
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const sheet = handle.closest<HTMLElement>("[data-day-sheet]")
    handle.setPointerCapture(event.pointerId)
    function move(pointer: PointerEvent) {
      const dy = pointer.clientY - startY
      const dx = pointer.clientX - startX
      if (!sheet || reduce || dy <= 0 || Math.abs(dx) > dy) {
        sheet?.style.removeProperty("--day-shift")
        return
      }
      sheet.style.setProperty("--day-shift", `${dy}px`)
    }
    function end(pointer: PointerEvent) {
      const dy = pointer.clientY - startY
      const dx = pointer.clientX - startX
      sheet?.style.removeProperty("--day-shift")
      handle.removeEventListener("pointermove", move)
      handle.removeEventListener("pointerup", end)
      handle.removeEventListener("pointercancel", end)
      if (dy > 72 && dy > Math.abs(dx)) onOpenChange(false)
    }
    handle.addEventListener("pointermove", move)
    handle.addEventListener("pointerup", end)
    handle.addEventListener("pointercancel", end)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-day-sheet=""
        className="day-sheet"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          restoreScroll()
          const root = event.currentTarget
          if (!(root instanceof HTMLElement)) return
          root.querySelector<HTMLElement>("[data-slot=dialog-close]")?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(`month-day-${focusDate.current}`)?.focus({ preventScroll: true })
          restoreScroll()
        }}
        onPointerDownOutside={(event) => {
          if (document.querySelector("[data-plan-dialog]")) event.preventDefault()
        }}
        onInteractOutside={(event) => {
          if (document.querySelector("[data-plan-dialog]")) event.preventDefault()
        }}
        onFocusOutside={(event) => {
          if (document.querySelector("[data-plan-dialog]")) event.preventDefault()
        }}
      >
        <div className="day-sheet__handle" aria-hidden="true" onPointerDown={onHandlePointerDown} />
        <DialogHeader className="day-sheet__header">
          <div className="day-sheet__navline">
            <button type="button" className="day-sheet__nav" aria-label="Previous day" onClick={() => onSelectDate(shiftIso(date, -1))}>
              <span aria-hidden="true">‹</span>
            </button>
            <DialogTitle className="day-sheet__title">{title}</DialogTitle>
            <button type="button" className="day-sheet__nav" aria-label="Next day" onClick={() => onSelectDate(shiftIso(date, 1))}>
              <span aria-hidden="true">›</span>
            </button>
          </div>
          {city ? <p className="day-sheet__city">{city}</p> : null}
          {weather ? <DayWeather date={date} readings={weather.readings} units={weather.units} /> : null}
        </DialogHeader>
        <div className="day-sheet__body">
          <TripMiniMap className="mb-2.5" items={dayItems} date={date} />
          {dayItems.length > 0 ? (
            <div className="day-sheet__list" role="list">
              {dayItems.map((item) => (
                <div key={item.id} role="listitem">
                  <PlanCard
                    item={item}
                    day={date}
                    dayItems={dayItems}
                    kind={inferPlanKind(item)}
                    members={members}
                    mustHaves={mustHaves}
                    compact
                    viewerId={viewerId}
                    markOthers={markOthers}
                    onClick={() => onOpenPlan(item)}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="day-sheet__empty">Nothing on this day yet.</p>
          )}
          {onShowEveryone ? <OthersCount count={othersOnDay} onShow={onShowEveryone} /> : null}
        </div>
        {onAdd ? (
          <div className="day-sheet__footer">
            <button type="button" className="day-sheet__add" onClick={() => onAdd(date)}>
              + Add to this day
            </button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
