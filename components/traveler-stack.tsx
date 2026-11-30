"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"

import { hueFor } from "@/lib/person-hue"
import { initial } from "@/lib/trip-kind"
import { firstName, orderTravelers, travelerAccessibleName, travelerLabel, type TravelerName } from "@/lib/travelers"

const FACE = 44
const OVERLAP = 6

function circleWidth(circles: number): number {
  if (circles <= 0) return 0
  return FACE + (circles - 1) * (FACE - OVERLAP)
}

function facesThatFit(budget: number, count: number): number {
  if (count <= 0) return 0
  if (circleWidth(count) <= budget + 1) return count
  for (let shown = count - 1; shown >= 0; shown -= 1) {
    if (circleWidth(shown + 1) <= budget + 1) return shown
  }
  return 0
}

export function TravelerStack({
  travelers,
  currentUserId,
  onOpen,
  selectedUserId,
  onSelectPerson,
  className = "",
}: {
  travelers: readonly TravelerName[]
  currentUserId?: string
  onOpen?: () => void
  selectedUserId?: string | null
  onSelectPerson?: (userId: string) => void
  className?: string
}) {
  const label = travelerLabel(travelers, currentUserId)
  const name = travelerAccessibleName(travelers, currentUserId)
  const ordered = orderTravelers(travelers, currentUserId)
  const [shownCount, setShownCount] = useState(ordered.length)
  const [extraOpen, setExtraOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLElement>(null)
  const extraRef = useRef<HTMLDivElement>(null)
  const extraId = useId()
  const filtering = Boolean(onSelectPerson)
  const shown = ordered.slice(0, shownCount)
  const overflow = ordered.slice(shown.length)
  const extra = overflow.length

  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    function measure() {
      const stack = rowRef.current
      const name = labelRef.current
      if (!stack || !name) return
      const chrome = stack.closest(".story-chrome")
      const style = getComputedStyle(stack)
      const pad = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
      const gap = Number.parseFloat(style.columnGap) || 0
      const labelBox = name.parentElement instanceof HTMLElement ? getComputedStyle(name.parentElement) : style
      const labelPad = (Number.parseFloat(labelBox.paddingLeft) || 0) + (Number.parseFloat(labelBox.paddingRight) || 0)
      let room = stack.clientWidth
      if (chrome instanceof HTMLElement) {
        const chromeStyle = getComputedStyle(chrome)
        const chromePad = (Number.parseFloat(chromeStyle.paddingLeft) || 0) + (Number.parseFloat(chromeStyle.paddingRight) || 0)
        let shared = 0
        let shares = 0
        for (const child of chrome.children) {
          if (!(child instanceof HTMLElement) || child === stack) continue
          if (Math.abs(child.offsetTop - stack.offsetTop) > 8) continue
          shared += child.getBoundingClientRect().width
          shares += 1
        }
        const column = Number.parseFloat(chromeStyle.columnGap) || 0
        room = chrome.clientWidth - chromePad - shared - column * shares
      }
      const next = facesThatFit(room - name.scrollWidth - labelPad - pad - gap, ordered.length)
      setShownCount((current) => (current === next ? current : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    if (row.parentElement) observer.observe(row.parentElement)
    return () => observer.disconnect()
  }, [ordered.length, label])

  useEffect(() => {
    if (!extraOpen) return
    function onPointer(event: PointerEvent) {
      if (!extraRef.current?.contains(event.target as Node)) setExtraOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setExtraOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [extraOpen])

  function faceButton(person: TravelerName, extraFace = false) {
    const pressed = selectedUserId === person.userId
    const you = person.userId === currentUserId
    const given = firstName(person.displayName)
    const state = pressed ? "showing their plans" : "show their plans"
    return (
      <button
        key={person.userId}
        type="button"
        data-traveler-face={extraFace ? undefined : ""}
        data-person={person.userId}
        aria-pressed={pressed}
        aria-current={pressed ? "true" : undefined}
        aria-label={you ? `${given}, you, ${state}` : `${given}, ${state}`}
        onClick={() => {
          onSelectPerson?.(person.userId)
          setExtraOpen(false)
        }}
        data-hue={hueFor(person.userId, travelers)}
        className={`traveler-face ${you ? "traveler-face--you" : "traveler-face--other"} ${pressed ? "traveler-face--selected" : ""}`}
      >
        <span className="traveler-face__initial">{initial(person.displayName)}</span>
      </button>
    )
  }

  const overflowPressed = overflow.some((person) => person.userId === selectedUserId)

  return (
    <div
      ref={rowRef}
      className={`flex min-w-0 max-w-full items-center gap-x-2 rounded-full pr-1 pl-1 ${className}`}
      role="group"
      aria-label={name}
      data-travelers=""
    >
      <span className="flex shrink-0 items-center">
        {shown.map((person, index) => (
          <span key={person.userId} className="relative" style={{ marginLeft: index === 0 ? 0 : -6, zIndex: index + 1 }}>
            {filtering ? faceButton(person) : (
              <span
                data-traveler-face=""
                data-person={person.userId}
                data-hue={hueFor(person.userId, travelers)}
                className={`traveler-face ${person.userId === currentUserId ? "traveler-face--you" : "traveler-face--other"}`}
              >
                <span className="traveler-face__initial">{initial(person.displayName)}</span>
              </span>
            )}
          </span>
        ))}
        {extra > 0 ? (
          <span ref={extraRef} className="relative" style={{ marginLeft: -6, zIndex: shown.length + 1 }}>
            {filtering ? (
              <>
                <button
                  type="button"
                  data-traveler-extra=""
                  className={`traveler-face traveler-face--other ${overflowPressed ? "traveler-face--selected" : ""}`}
                  aria-expanded={extraOpen}
                  aria-controls={extraId}
                  aria-label={`${extra} more ${extra === 1 ? "traveler" : "travelers"}`}
                  onClick={() => setExtraOpen((open) => !open)}
                >
                  +{extra}
                </button>
                {extraOpen ? (
                  <span id={extraId} role="group" aria-label="More travelers" className="traveler-extra">
                    {overflow.map((person) => faceButton(person, true))}
                  </span>
                ) : null}
              </>
            ) : (
              <span data-traveler-extra="" className="traveler-face traveler-face--other">
                +{extra}
              </span>
            )}
          </span>
        ) : null}
      </span>
      {onOpen ? (
        <button type="button" className="traveler-label" onClick={onOpen} aria-label={`${name}. ${label}`}>
          <span ref={labelRef} className="inline-block whitespace-nowrap">
            {label}
          </span>
        </button>
      ) : (
        <span className="traveler-label">
          <span ref={labelRef} className="inline-block whitespace-nowrap">
            {label}
          </span>
        </span>
      )}
    </div>
  )
}
