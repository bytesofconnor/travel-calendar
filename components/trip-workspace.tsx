"use client"

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { ChevronDown } from "lucide-react"

import { JauntHomeMark } from "@/components/jaunt-mark"
import { PageInset, PageShell } from "@/components/page-shell"
import { SpectrumHairline, TripCover } from "@/components/trip-cover"

/**
 * Trip chrome that List and Month share. The cover and toolbar are the same
 * in both views. On a tall desktop the toolbar sticks and the cover scrolls
 * away. On a phone the header scrolls away, and a compact bar fades in
 * on the same glass. A tall phone sticks the toolbar under the status bar
 * until that bar appears. A short phone leaves the toolbar in flow, and the
 * compact bar appears before the toolbar reaches the status bar. Switching
 * views swaps the stage and returns the scroller to the top. A day opened
 * from Month sets preserveScroll so that reset does not run after the list
 * has already placed the day under the toolbar.
 */
export function TripWorkspace({
  mode,
  preserveScroll = false,
  tripName,
  meta,
  coverImageUrl,
  onOpenTrips,
  tripsOpen,
  toolbar,
  banners,
  composer,
  aside,
  extra,
  children,
}: {
  mode: "list" | "month"
  preserveScroll?: boolean
  tripName: string
  meta: string
  coverImageUrl?: string
  onOpenTrips?: () => void
  tripsOpen?: boolean
  toolbar: (options?: { compact?: boolean }) => ReactNode
  banners?: ReactNode
  composer?: ReactNode
  aside?: ReactNode
  extra?: ReactNode
  children: ReactNode
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const modeRef = useRef(mode)
  const compact = usePhoneCompact(scrollRef)
  const { present, shown } = useCompactPresence(compact)

  useEffect(() => {
    if (modeRef.current === mode) return
    modeRef.current = mode
    if (preserveScroll) return
    scrollRef.current?.scrollTo({ top: 0, behavior: "auto" })
  }, [mode, preserveScroll])

  return (
    <PageShell className="together-story page-frame">
      <div className="page-frame__row">
        <div className={composer ? "page-frame__column page-frame__column--add" : "page-frame__column"}>
          <div ref={scrollRef} className="story-scroll" data-trip-scroll data-compact={shown ? "true" : "false"}>
            <header className="trip-mast" data-trip-mast aria-hidden={shown ? true : undefined}>
              <TripCover
                className="trip-cover--compact"
                tripName={tripName}
                meta={meta}
                coverImageUrl={coverImageUrl}
                showHairline={false}
                onOpenTrips={onOpenTrips}
                tripsOpen={tripsOpen}
              />
            </header>
            <div className="story-chrome-sticky trip-toolbar" data-trip-toolbar>
              <div className="trip-toolbar__chrome" aria-hidden={shown ? true : undefined}>
                <SpectrumHairline />
                <div className="border-b border-border/80 bg-background">
                  <PageInset>{toolbar()}</PageInset>
                </div>
              </div>
              {banners}
            </div>
            <PageInset className="trip-stage-inset">
              <div className="trip-stage" data-story-mode={mode}>
                <div key={mode} className="trip-stage__panel">
                  {children}
                </div>
              </div>
            </PageInset>
          </div>
          {present ? (
            <div
              className="trip-compact"
              data-trip-compact
              data-visible={shown ? "true" : "false"}
              aria-hidden={shown ? undefined : true}
            >
              <div className="trip-compact__title">
                <JauntHomeMark compact />
                {onOpenTrips ? (
                  <button
                    type="button"
                    className="trip-compact__switch"
                    aria-haspopup="dialog"
                    aria-expanded={tripsOpen}
                    onClick={onOpenTrips}
                  >
                    <span className="trip-compact__name">{tripName}</span>
                    <ChevronDown className="trip-compact__chevron" aria-hidden="true" />
                    <span className="sr-only">Switch trip</span>
                  </button>
                ) : (
                  <p className="trip-compact__name">{tripName}</p>
                )}
              </div>
              <div className="trip-compact__tools">{toolbar({ compact: true })}</div>
            </div>
          ) : null}
          {composer}
        </div>
        {aside}
      </div>
      {extra}
    </PageShell>
  )
}

function usedSafeTop(scroller: HTMLElement) {
  const column = scroller.closest(".page-frame__column")
  if (!(column instanceof HTMLElement)) return 0
  const height = Number.parseFloat(getComputedStyle(column, "::before").height)
  return Number.isFinite(height) ? height : 0
}

function usePhoneCompact(scrollRef: RefObject<HTMLDivElement | null>) {
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    const media = window.matchMedia("(max-width: 767px)")

    const update = () => {
      if (!media.matches) {
        setCompact(false)
        return
      }
      const toolbar = scroller.querySelector<HTMLElement>("[data-trip-toolbar]")
      if (!toolbar) {
        setCompact(false)
        return
      }
      if (getComputedStyle(toolbar).position === "sticky") {
        const mast = scroller.querySelector<HTMLElement>("[data-trip-mast]")
        const height = (mast?.offsetHeight ?? 0) + toolbar.offsetHeight
        setCompact(height > 0 && scroller.scrollTop > height - 1)
        return
      }
      const safeTop = usedSafeTop(scroller)
      const limit = scroller.getBoundingClientRect().top + safeTop
      setCompact(scroller.scrollTop > 0 && toolbar.getBoundingClientRect().top <= limit + 1)
    }

    update()
    scroller.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    media.addEventListener("change", update)
    return () => {
      scroller.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      media.removeEventListener("change", update)
    }
  }, [scrollRef])

  return compact
}

function useCompactPresence(compact: boolean) {
  const [present, setPresent] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let reveal = 0
    const frame = requestAnimationFrame(() => {
      if (!compact) {
        setShown(false)
        if (reduce) setPresent(false)
        return
      }
      setPresent(true)
      if (reduce) {
        setShown(true)
        return
      }
      reveal = requestAnimationFrame(() => setShown(true))
    })
    return () => {
      cancelAnimationFrame(frame)
      if (reveal) cancelAnimationFrame(reveal)
    }
  }, [compact])

  useEffect(() => {
    if (compact || shown) return
    const timer = window.setTimeout(() => setPresent(false), 200)
    return () => window.clearTimeout(timer)
  }, [compact, shown])

  return { present, shown }
}
