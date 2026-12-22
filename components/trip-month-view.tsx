"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from "react"
import { Bus, Car, CarTaxiFront, Footprints, MapPin, Moon, Plane, StickyNote, TrainFront, Van } from "lucide-react"

import { OtherFaces, type FaceMark } from "@/components/audience-toggle"
import { AttendeeStack, whoLine, type AttendeeMember } from "@/components/attendee-faces"
import { PlanWhen } from "@/components/plan-when"
import { resolveAttendance } from "@/lib/attendees"
import { includesViewer } from "@/lib/audience"
import type { TripItem } from "@/lib/kanban-store"
import { itemsOnDay, phoneDayMarks, phoneDaySummary, phonePlanLabel, stayBarsForWeek, stayPlaceName, tripEdges, type MonthDayCell } from "@/lib/month-layout"
import { describePlanWhen } from "@/lib/plan-when"
import { hueFor } from "@/lib/person-hue"
import { inferPlanKind, shownLabel, shownMode, type PlanKind } from "@/lib/trip-kind"
import { TravelMark } from "@/components/travel-mark"
import { cn } from "@/lib/utils"
import { DayWeather, type DayWeatherState } from "@/components/weather-chip"
import { TripMiniMap } from "@/components/trip-mini-map"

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

interface TripMonthViewProps {
  items: TripItem[]
  tripStart: string
  tripEnd: string
  today: string
  onEditItem: (item: TripItem) => void
  onAddItem?: (date: string) => void
  selectedDate: string | null
  onSelectDate: (date: string, planId?: string) => void
  weather?: DayWeatherState
  className?: string
  members?: readonly AttendeeMember[]
  viewerId?: string
  markOthers?: boolean
}

function planAt(event: MouseEvent<HTMLButtonElement>): string | undefined {
  if (event.detail === 0) return undefined
  const x = event.clientX
  const y = event.clientY
  const nodes = event.currentTarget.closest(".month-grid")?.querySelectorAll<HTMLElement>("[data-plan]")
  if (!nodes) return undefined
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const node = nodes[index]
    const rect = node.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return node.dataset.plan
  }
  return undefined
}

function monthKey(isoDate: string) {
  return /^\d{4}-\d{2}/.test(isoDate) ? isoDate.slice(0, 7) : ""
}

function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

function monthTitle(key: string) {
  const [year, month] = key.split("-").map(Number)
  return `${MONTHS[month - 1]} ${year}`
}

function localIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function buildDays(key: string): MonthDayCell[] {
  const [year, month] = key.split("-").map(Number)
  const first = new Date(year, month - 1, 1)
  const start = new Date(year, month - 1, 1 - first.getDay())
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return { iso: localIso(date), inMonth: date.getMonth() === month - 1 }
  })
}

function dateParts(iso: string) {
  const date = new Date(`${iso}T12:00:00`)
  return {
    weekday: WEEKDAYS[date.getDay()],
    month: MONTHS[date.getMonth()],
    day: date.getDate(),
  }
}

function eventPhrase(item: TripItem, people = "") {
  const label = shownLabel(item)
  const kind = inferPlanKind(item)
  const base =
    kind === "flight" || shownMode(item)
      ? item.locationTo?.trim()
        ? `${label} ${item.location.trim()} to ${item.locationTo.trim()}`
        : `${label} ${item.title}`
      : kind === "stay"
        ? `Stay ${item.title}`
        : `${label} ${item.title}`
  return people ? `${base}, ${people}, not you` : base
}

const word = "\u200B"

function planAccessibleName(label: string, title: string, described: { label: string; parts: { text: string }[] }) {
  const raw = `${label}${word}${title}${word}${described.parts.map((part) => `${part.text}${word}`).join("")}`
  return `${raw}. ${label} ${title}. ${described.label}`
}

function KindMark({ item }: { item: TripItem }) {
  const label = shownLabel(item)
  const mode = shownMode(item)
  if (!mode) return <>{label}</>
  return <TravelMark mode={mode} label={label} />
}

function dayName(
  iso: string,
  dayItems: TripItem[],
  isToday: boolean,
  inTrip: boolean,
  phrase: (item: TripItem) => string = eventPhrase,
) {
  const { weekday, month, day } = dateParts(iso)
  const head = isToday ? `${weekday} ${month} ${day}, today` : `${weekday} ${month} ${day}`
  const trip = inTrip ? ", on the trip" : ""
  if (dayItems.length === 0) return `${head}, no events${trip}`
  const noun = dayItems.length === 1 ? "event" : "events"
  return `${head}, ${dayItems.length} ${noun}: ${dayItems.map(phrase).join(", ")}${trip}`
}

function usePhoneMonth() {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)")
    const apply = () => setPhone(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])
  return phone
}

function agendaClock(item: TripItem, day: string, dayItems: TripItem[]) {
  const described = describePlanWhen(item, day, dayItems)
  const clock = described.parts.find((part) => /\d/.test(part.text) && /:|am|pm|Night/i.test(part.text))
  if (clock) return clock.text
  const first = described.parts[0]?.text ?? ""
  if (first.startsWith("Sleep")) return "Check-in"
  if (first.startsWith("Wake")) return "Check-out"
  return first || "All day"
}

function TypeIcon({ item }: { item: TripItem }) {
  const mode = shownMode(item)
  const kind = inferPlanKind(item)
  const className = "month-phone-plan__icon"
  if (mode === "train") return <TrainFront className={className} aria-hidden="true" />
  if (mode === "bus") return <Bus className={className} aria-hidden="true" />
  if (mode === "shuttle") return <Van className={className} aria-hidden="true" />
  if (mode === "taxi") return <CarTaxiFront className={className} aria-hidden="true" />
  if (mode === "walk") return <Footprints className={className} aria-hidden="true" />
  if (mode === "ride") return <Car className={className} aria-hidden="true" />
  if (mode === "flight" || kind === "flight") return <Plane className={className} aria-hidden="true" />
  if (kind === "stay") return <Moon className={className} aria-hidden="true" />
  if (kind === "note" || kind === "ask") return <StickyNote className={className} aria-hidden="true" />
  return <MapPin className={className} aria-hidden="true" />
}

function focusIndexFor(days: MonthDayCell[], today: string) {
  const todayIndex = days.findIndex((day) => day.inMonth && day.iso === today)
  if (todayIndex >= 0) return todayIndex
  const first = days.findIndex((day) => day.inMonth)
  return first >= 0 ? first : 0
}

function indexForDayNumber(days: MonthDayCell[], iso: string) {
  const dayNumber = iso.slice(8, 10)
  const match = days.findIndex((day) => day.inMonth && day.iso.slice(8, 10) === dayNumber)
  if (match >= 0) return match
  for (let index = days.length - 1; index >= 0; index -= 1) {
    if (days[index].inMonth) return index
  }
  return 0
}

function indexForIso(days: MonthDayCell[], iso: string) {
  const match = days.findIndex((day) => day.iso === iso)
  return match >= 0 ? match : focusIndexFor(days, iso)
}

function readPx(value: string) {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function shownLetters(element: HTMLElement) {
  const text = element.textContent ?? ""
  const node = element.firstChild
  if (!node || node.nodeType !== Node.TEXT_NODE) return 0
  if (element.scrollWidth <= element.clientWidth + 1) return text.match(/[A-Za-z0-9]/g)?.length ?? 0
  const style = getComputedStyle(element)
  const box = element.getBoundingClientRect()
  const left = box.left + readPx(style.paddingLeft)
  const right = box.right - readPx(style.paddingRight)
  const range = document.createRange()
  let count = 0
  for (let index = 0; index < text.length; index += 1) {
    range.setStart(node, index)
    range.setEnd(node, index + 1)
    const rect = range.getBoundingClientRect()
    if (rect.width <= 0) continue
    const center = rect.left + rect.width / 2
    if (center < left || center > right) continue
    if (/[A-Za-z0-9]/.test(text[index] ?? "")) count += 1
  }
  return count
}

function routeFits(element: HTMLElement) {
  const text = element.textContent ?? ""
  const arrow = text.indexOf("→")
  const node = element.firstChild
  if (arrow < 1 || !node || node.nodeType !== Node.TEXT_NODE) return false
  const range = document.createRange()
  range.setStart(node, 0)
  range.setEnd(node, arrow + 1)
  return range.getBoundingClientRect().width <= element.clientWidth + 1
}

function fitPhoneChips(scale: HTMLElement) {
  const phone = scale.clientWidth <= (readPx(getComputedStyle(scale).fontSize) || 16) * 32 + 0.5
  const columns = [...scale.querySelectorAll<HTMLElement>(".month-day__chips")]
  if (!phone) {
    columns.forEach((column) => {
      column.removeAttribute("data-fit")
      column.querySelectorAll<HTMLElement>(".month-chip").forEach((chip) => chip.removeAttribute("data-fit"))
    })
    return
  }
  columns.forEach((column) => {
    column.dataset.fit = "label"
    column.querySelectorAll<HTMLElement>(".month-chip").forEach((chip) => {
      chip.dataset.fit = "label"
    })
  })
  scale.getBoundingClientRect()
  columns.forEach((column) => {
    const shorts = [...column.querySelectorAll<HTMLElement>(".month-chip__short")].filter(
      (node) => getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0,
    )
    if (shorts.length === 0 || column.clientWidth < 8) {
      column.removeAttribute("data-fit")
      return
    }
    let fragment = false
    shorts.forEach((short) => {
      const chip = short.closest(".month-chip")
      if (!(chip instanceof HTMLElement)) return
      const overflow = short.scrollWidth > short.clientWidth + 1
      if (overflow && routeFits(short)) {
        chip.dataset.fit = "route"
        return
      }
      if (overflow && shownLetters(short) <= 2) fragment = true
    })
    column.dataset.fit = fragment ? "count" : "label"
  })
}

export function TripMonthView({
  items,
  tripStart,
  tripEnd,
  today,
  onEditItem,
  onAddItem,
  selectedDate,
  onSelectDate,
  weather,
  className,
  members = [],
  viewerId,
  markOthers = false,
}: TripMonthViewProps) {
  const memberIds = members.map((member) => member.userId)
  function forOthers(item: TripItem) {
    return markOthers && !includesViewer(item.attendeeIds, viewerId, memberIds)
  }
  function peopleOn(item: TripItem) {
    return forOthers(item) ? whoLine(item.attendeeIds, members) : ""
  }
  function namesFor(item: TripItem | undefined): FaceMark[] {
    if (!item || !forOthers(item)) return []
    const attendance = resolveAttendance(item.attendeeIds, memberIds)
    return attendance.includedIds.flatMap((id) => {
      const member = members.find((entry) => entry.userId === id)
      return member ? [{ name: member.displayName, hue: hueFor(member.userId, members) }] : []
    })
  }
  function phrase(item: TripItem) {
    return eventPhrase(item, peopleOn(item))
  }
  const initialMonth = monthKey(tripStart) || monthKey(today)
  const [month, setMonth] = useState(initialMonth)
  const days = useMemo(() => buildDays(month), [month])
  const [focusIndex, setFocusIndex] = useState(() => focusIndexFor(buildDays(initialMonth), today))
  const moveFocus = useRef(false)
  const focusRef = useRef<HTMLButtonElement | null>(null)
  const scaleRef = useRef<HTMLDivElement | null>(null)
  const agendaRef = useRef<HTMLElement | null>(null)
  const agendaHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const revealDay = useRef<string | null>(null)
  const phone = usePhoneMonth()
  const phoneDefault = today >= tripStart && today <= tripEnd ? today : tripStart
  const activeDate = selectedDate ?? (phone ? phoneDefault : null)

  useEffect(() => {
    const scale = scaleRef.current
    if (!scale) return
    let frame = 0
    let width = -1
    const apply = () => {
      frame = 0
      width = scale.clientWidth
      fitPhoneChips(scale)
    }
    const observer = new ResizeObserver(() => {
      if (scale.clientWidth === width || frame) return
      frame = requestAnimationFrame(apply)
    })
    observer.observe(scale)
    apply()
    const fontsReady = document.fonts?.ready
    let cancelled = false
    fontsReady?.then(() => {
      if (!cancelled && scale.isConnected) apply()
    }).catch(() => {})
    return () => {
      cancelled = true
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [items, month])

  const [trackedDate, setTrackedDate] = useState<string | null>(null)
  if (selectedDate !== trackedDate) {
    setTrackedDate(selectedDate)
    if (selectedDate) {
      const key = monthKey(selectedDate)
      if (key && key !== month) setMonth(key)
      const index = buildDays(key || month).findIndex((day) => day.iso === selectedDate)
      if (index >= 0) setFocusIndex(index)
    }
  }

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    focusRef.current?.focus()
  }, [focusIndex, month])

  useEffect(() => {
    if (!phone || revealDay.current == null || revealDay.current !== activeDate) return
    revealDay.current = null
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    agendaRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
    agendaHeadingRef.current?.focus({ preventScroll: true })
  }, [activeDate, phone])

  function showMonth(nextMonth: string, nextIndex: number, focus: boolean) {
    moveFocus.current = focus
    setMonth(nextMonth)
    setFocusIndex(nextIndex)
  }

  function changeMonth(delta: number) {
    const next = shiftMonth(month, delta)
    showMonth(next, focusIndexFor(buildDays(next), today), false)
  }

  function jumpTo(iso: string) {
    const nextMonth = monthKey(iso)
    const built = buildDays(nextMonth)
    setMonth(nextMonth)
    setFocusIndex(indexForIso(built, iso))
  }

  function onDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const key = event.key
    if ((event.ctrlKey || event.metaKey) && (key === "Home" || key === "End")) {
      event.preventDefault()
      if (key === "Home") {
        const first = days.findIndex((day) => day.inMonth)
        moveFocus.current = true
        setFocusIndex(first >= 0 ? first : 0)
        return
      }
      let last = 0
      days.forEach((day, dayIndex) => {
        if (day.inMonth) last = dayIndex
      })
      moveFocus.current = true
      setFocusIndex(last)
      return
    }
    if (key === "Home" || key === "End") {
      event.preventDefault()
      const weekStart = Math.floor(index / 7) * 7
      moveFocus.current = true
      setFocusIndex(key === "Home" ? weekStart : weekStart + 6)
      return
    }
    if (key === "PageUp" || key === "PageDown") {
      event.preventDefault()
      const nextMonth = shiftMonth(month, key === "PageUp" ? -1 : 1)
      const current = days[index]?.iso ?? today
      showMonth(nextMonth, indexForDayNumber(buildDays(nextMonth), current), true)
      return
    }
    const delta =
      key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : key === "ArrowDown" ? 7 : key === "ArrowUp" ? -7 : 0
    if (!delta) return
    event.preventDefault()
    const next = index + delta
    if (next < 0 || next >= days.length) return
    moveFocus.current = true
    setFocusIndex(next)
  }

  const tripMonth = monthKey(tripStart)
  const todayMonth = monthKey(today)
  const showTripStart = month !== tripMonth && tripMonth !== todayMonth
  const showToday = month !== todayMonth

  return (
    <section className={cn("month-view", className)} data-month-view>
      <div className="month-nav">
        <div className="month-nav__cluster">
          <button type="button" className="month-nav__btn" aria-label="Previous month" onClick={() => changeMonth(-1)}>
            <span aria-hidden="true">‹</span>
          </button>
          <h2 className="month-nav__title" id="month-view-title">
            {monthTitle(month)}
          </h2>
          <button type="button" className="month-nav__btn" aria-label="Next month" onClick={() => changeMonth(1)}>
            <span aria-hidden="true">›</span>
          </button>
        </div>
        <div className="month-nav__jumps">
          {showTripStart ? (
            <button type="button" className="month-nav__jump" onClick={() => jumpTo(tripStart)}>
              Trip start
            </button>
          ) : null}
          {showToday ? (
            <button type="button" className="month-nav__jump" onClick={() => jumpTo(today)}>
              Today
            </button>
          ) : null}
        </div>
      </div>

      <div className="month-scale" ref={scaleRef}>
        <div className="month-body">
          <div role="grid" aria-labelledby="month-view-title" className="month-grid">
            <div role="row" className="month-dow-row">
              {WEEKDAYS.map((weekday) => (
                <div key={weekday} role="columnheader" aria-label={weekday} className="month-dow">
                  <span className="month-dow__long">{weekday.slice(0, 3)}</span>
                  <span className="month-dow__short">{weekday.slice(0, 1)}</span>
                </div>
              ))}
            </div>
            {Array.from({ length: 6 }, (_, week) => {
              const weekDays = days.slice(week * 7, week * 7 + 7)
              const bars = stayBarsForWeek(weekDays, items)
              return (
                <div key={weekDays[0]?.iso ?? week} role="row" className="month-week">
                  {weekDays.map((day, column) => {
                    const index = week * 7 + column
                    const dayItems = itemsOnDay(items, day.iso)
                    const edges = tripEdges(days, index, tripStart, tripEnd)
                    const isToday = day.iso === today
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        role="gridcell"
                        id={`month-day-${day.iso}`}
                        ref={index === focusIndex ? focusRef : undefined}
                        tabIndex={index === focusIndex ? 0 : -1}
                        aria-selected={activeDate === day.iso}
                        aria-current={isToday ? "date" : undefined}
                        data-trip={edges.inTrip ? "true" : "false"}
                        data-outside={day.inMonth ? "false" : "true"}
                        data-today={isToday ? "true" : "false"}
                        className="month-day"
                        style={{ gridColumn: column + 1 }}
                        onClick={(event) => {
                          setFocusIndex(index)
                          if (phone) {
                            revealDay.current = day.iso
                            if (activeDate === day.iso) {
                              revealDay.current = null
                              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
                              agendaRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
                              agendaHeadingRef.current?.focus({ preventScroll: true })
                            }
                          }
                          onSelectDate(day.iso, planAt(event))
                        }}
                        onKeyDown={(event) => onDayKeyDown(event, index)}
                      >
                        <span className="sr-only month-day__spoken month-day__spoken--full">
                          {dayName(day.iso, dayItems, isToday, edges.inTrip, phrase)}
                        </span>
                        <span className="month-day__spoken month-day__spoken--short">{phoneDaySummary(day.iso, dayItems)}</span>
                      </button>
                    )
                  })}
                  <div className="month-face" aria-hidden="true">
                    {weekDays.map((day, column) => {
                      const index = week * 7 + column
                      const edges = tripEdges(days, index, tripStart, tripEnd)
                      return (
                        <span
                          key={`bg-${day.iso}`}
                          className="month-bg"
                          data-trip={edges.inTrip ? "true" : "false"}
                          data-outside={day.inMonth ? "false" : "true"}
                          data-edge={edges.edges || undefined}
                          data-join-left={edges.joinLeft ? "true" : "false"}
                          data-join-top={edges.joinTop ? "true" : "false"}
                          data-column={column}
                          style={{ gridColumn: column + 1 }}
                        />
                      )
                    })}
                    {weekDays.map((day, column) => {
                      const index = week * 7 + column
                      const edges = tripEdges(days, index, tripStart, tripEnd)
                      const isToday = day.iso === today
                      return (
                        <span
                          key={`num-${day.iso}`}
                          className="month-day__num"
                          data-outside={day.inMonth ? "false" : "true"}
                          data-trip={edges.inTrip ? "true" : "false"}
                          style={{ gridColumn: column + 1 }}
                        >
                          <span
                            className="month-day__date"
                            data-today={isToday ? "true" : "false"}
                            data-selected={activeDate === day.iso ? "true" : "false"}
                          >
                            {dateParts(day.iso).day}
                          </span>
                          {isToday ? <span className="month-day__today">Today</span> : null}
                        </span>
                      )
                    })}
                    <div className="month-bars">
                      {bars.map((bar) => {
                        const stay = items.find((item) => item.id === bar.id)
                        return (
                          <span
                            key={`${bar.id}-${bar.start}`}
                            className="month-bar"
                            data-plan={bar.id}
                            data-kind={bar.kind}
                            data-for={stay && forOthers(stay) ? "others" : undefined}
                            data-continues-before={bar.continuesBefore ? "true" : "false"}
                            data-continues-after={bar.continuesAfter ? "true" : "false"}
                            style={{ gridColumn: `${bar.start + 1} / ${bar.end + 2}`, gridRow: bar.lane + 1 }}
                          >
                            {bar.continuesBefore ? null : <span className="month-bar__kind">Stay</span>}
                            <OtherFaces people={namesFor(stay)} />
                            <span className="month-bar__title">{bar.title}</span>
                            <span className="month-bar__place">{stay ? stayPlaceName(stay) : bar.title}</span>
                          </span>
                        )
                      })}
                    </div>
                    {weekDays.map((day, column) => {
                      const dayPlans = itemsOnDay(items, day.iso)
                      const singles = dayPlans.filter((item) => inferPlanKind(item) !== "stay")
                      const marks = phoneDayMarks(dayPlans)
                      const extra = Math.max(0, singles.length - 2)
                      const kinds: PlanKind[] = []
                      for (const item of singles) {
                        const kind = inferPlanKind(item)
                        if (!kinds.includes(kind)) kinds.push(kind)
                      }
                      return (
                        <span
                          key={`chips-${day.iso}`}
                          className="month-day__chips"
                          data-date={day.iso}
                          style={{ gridColumn: column + 1 }}
                        >
                          {singles.map((item) => {
                            const kind = inferPlanKind(item)
                            const label = phonePlanLabel(item)
                            const route = label.includes("→") ? `${label.split("→")[0]}→` : ""
                            return (
                              <span
                                key={item.id}
                                className="month-chip"
                                data-kind={kind}
                                data-plan={item.id}
                                data-for={forOthers(item) ? "others" : undefined}
                              >
                                <OtherFaces people={namesFor(item)} />
                                <span className="month-chip__dot" />
                                <span className="month-chip__kind"><KindMark item={item} /></span>
                                <span className="month-chip__title">{item.title}</span>
                                <span className="month-chip__short">{label}</span>
                                {route ? <span className="month-chip__route">{route}</span> : null}
                              </span>
                            )
                          })}
                          {extra > 0 ? <span className="month-more">+{extra}</span> : null}
                          {singles.length > 0 ? (
                            <span className="month-squeeze">
                              {kinds.map((kind) => (
                                <span key={kind} className="month-squeeze__bar" data-kind={kind} />
                              ))}
                              <span className="month-squeeze__count">{singles.length}</span>
                            </span>
                          ) : null}
                          <span className="month-dots">
                            {marks.ids.map((id) => {
                              const plan = dayPlans.find((entry) => entry.id === id)
                              if (!plan) return null
                              return <span key={id} className="month-dot" data-kind={inferPlanKind(plan)} data-plan={id} />
                            })}
                            {marks.extra > 0 ? <span className="month-dots__more">+{marks.extra}</span> : null}
                          </span>
                        </span>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <PhoneDayAgenda
          date={activeDate}
          items={items}
          members={members}
          today={today}
          weather={weather}
          viewerId={viewerId}
          markOthers={markOthers}
          onEditItem={onEditItem}
          sectionRef={agendaRef}
          headingRef={agendaHeadingRef}
        />

        <MonthAgenda
          days={days}
          items={items}
          tripStart={tripStart}
          tripEnd={tripEnd}
          today={today}
          weather={weather}
          onEditItem={onEditItem}
          onAddItem={onAddItem}
          othersNames={namesFor}
        />
      </div>
    </section>
  )
}

function PhoneDayAgenda({
  date,
  items,
  members,
  today,
  weather,
  viewerId,
  markOthers,
  onEditItem,
  sectionRef,
  headingRef,
}: {
  date: string | null
  items: TripItem[]
  members: readonly AttendeeMember[]
  today: string
  weather?: DayWeatherState
  viewerId?: string
  markOthers?: boolean
  onEditItem: (item: TripItem) => void
  sectionRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  if (!date) return null
  const parts = dateParts(date)
  const dayItems = itemsOnDay(items, date)
  const label = `${parts.weekday} ${parts.month} ${parts.day}`
  return (
    <section className="month-phone-day" ref={sectionRef} data-phone-day={date} aria-label={label}>
      <h3 className="month-phone-day__title" tabIndex={-1} ref={headingRef}>
        {label}
        {date === today ? <span className="month-phone-day__today">Today</span> : null}
      </h3>
      {weather ? <DayWeather date={date} readings={weather.readings} units={weather.units} /> : null}
      <TripMiniMap className="mb-2.5" items={dayItems} date={date} />
      {dayItems.length > 0 ? (
        <ul className="month-phone-day__list">
          {dayItems.map((item) => {
            const kind = inferPlanKind(item)
            const memberIds = members.map((member) => member.userId)
            const others = Boolean(markOthers) && !includesViewer(item.attendeeIds, viewerId, memberIds)
            const who = others ? whoLine(item.attendeeIds, members) : ""
            const clock = agendaClock(item, date, dayItems)
            const visibleName = `${clock} ${item.title}`
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="month-phone-plan"
                  data-kind={kind}
                  data-plan={item.id}
                  data-for={others ? "others" : undefined}
                  aria-label={who ? `${visibleName}, ${who}, not you` : visibleName}
                  onClick={() => onEditItem(item)}
                >
                  <span className="month-phone-plan__time">{clock} </span>
                  <span className="month-phone-plan__kind">
                    <TypeIcon item={item} />
                  </span>
                  <span className="month-phone-plan__title">{item.title}</span>
                  <AttendeeStack attendeeIds={item.attendeeIds} members={members} inline />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="month-phone-day__empty">Nothing on this day yet.</p>
      )}
    </section>
  )
}

function MonthAgenda({
  days,
  items,
  tripStart,
  tripEnd,
  today,
  weather,
  onEditItem,
  onAddItem,
  othersNames,
}: {
  days: MonthDayCell[]
  items: TripItem[]
  tripStart: string
  tripEnd: string
  today: string
  weather?: DayWeatherState
  onEditItem: (item: TripItem) => void
  onAddItem?: (date: string) => void
  othersNames: (item: TripItem) => FaceMark[]
}) {
  const weeks = Array.from({ length: 6 }, (_, week) => days.slice(week * 7, week * 7 + 7))
  return (
    <div className="month-agenda">
      {weeks.map((weekDays) => {
        const visible = weekDays.filter((day) => day.inMonth)
        if (visible.length === 0) return null
        const start = dateParts(visible[0].iso)
        return (
          <section key={weekDays[0].iso} className="month-agenda__week">
            <h3 className="month-agenda__week-title">
              Week of {start.month} {start.day}
            </h3>
            {visible.map((day) => {
              const parts = dateParts(day.iso)
              const dayItems = itemsOnDay(items, day.iso)
              const inTrip = day.iso >= tripStart && day.iso <= tripEnd
              const label = `${parts.weekday} ${parts.month} ${parts.day}`
              return (
                <article key={day.iso} className="month-agenda__day" data-trip={inTrip ? "true" : "false"} data-today={day.iso === today ? "true" : "false"}>
                  <h4 className="month-agenda__date">{label}</h4>
                  {weather ? (
                    <DayWeather date={day.iso} readings={weather.readings} units={weather.units} />
                  ) : null}
                  {dayItems.length > 0 ? (
                    <ul className="month-agenda__list">
                      {dayItems.map((item) => {
                        const kind: PlanKind = inferPlanKind(item)
                        const described = describePlanWhen(item, day.iso, dayItems)
                        const label = shownLabel(item)
                        const faces = othersNames(item)
                        const people = faces.map((face) => face.name)
                        const named = planAccessibleName(label, item.title, described)
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              className="month-agenda__event"
                              data-kind={kind}
                              data-for={people.length > 0 ? "others" : undefined}
                              aria-label={people.length > 0 ? `${named}. ${people.join(", ")}. Not you` : named}
                              onClick={() => onEditItem(item)}
                            >
                              <OtherFaces people={faces} />
                              <span className="month-agenda__kind"><KindMark item={item} /></span>
                              {word}
                              <span className="month-agenda__title">{item.title}</span>
                              {word}
                              <PlanWhen item={item} day={day.iso} dayItems={dayItems} />
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="month-agenda__empty">No events</p>
                  )}
                  {onAddItem ? (
                    <button type="button" className="month-add" onClick={() => onAddItem(day.iso)}>
                      Add something on {label}
                    </button>
                  ) : null}
                </article>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
