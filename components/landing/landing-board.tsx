"use client"

import Image from "next/image"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { brand } from "@/lib/brand"

import { LandingHills } from "./landing-hills"
import "./landing.css"

const stayPhoto = {
  src: "/landing/jane-street.jpg",
  alt: "Brownstone stoop with an iron rail in Greenwich Village.",
  creditHref: "https://commons.wikimedia.org/wiki/File:Brown_Stone_-_Greenwich_Village_(2111786604).jpg",
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduce(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])
  return reduce
}

function Scene({
  className,
  scene,
  reduce,
  children,
}: {
  className: string
  scene?: string
  reduce: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.2 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className={className}
      data-scene={scene}
      data-playing={!reduce && onScreen ? "true" : "false"}
    >
      {children}
    </div>
  )
}

function Face({ initials, hue }: { initials: string; hue: string }) {
  return <span className="avatar" data-hue={hue} data-initials={initials} data-size="card" aria-hidden="true" />
}

function Check() {
  return (
    <svg className="landing-check" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" />
      <path className="landing-check__mark" d="M4.2 8.3 L6.7 10.7 L11.8 5.4" />
    </svg>
  )
}

function KindIcon({ kind }: { kind: "flight" | "stay" | "walk" | "dinner" }) {
  const path = {
    flight: "M3 8.5 L13 5.5 L11.2 7.2 L13.5 12 L11.8 12.4 L9.8 8.4 L6.2 10.2 L6.6 12.2 L5.2 12.6 L4.2 9.4 L2.4 10.2 Z",
    stay: "M3 13.5 V6.5 L8 3.5 L13 6.5 V13.5 H9.5 V9.5 H6.5 V13.5 Z",
    walk: "M8 3.2 a1.3 1.3 0 1 0 0.1 0 M6.2 13.5 l1.2-4.2 L5.4 8.2 M9.8 13.5 L8.6 9.3 L11 8 M7.4 6.4 l2.2 2.2",
    dinner: "M5 3.5 v4.2 a1.6 1.6 0 0 0 3.2 0 V3.5 M6.6 3.5 V7 M8 7.7 V13 M11.2 3.5 v9.5",
  }[kind]
  return (
    <svg className="shot-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

function StayPhoto({ preload, alt }: { preload?: boolean; alt: string }) {
  return (
    <div className="shot-photo">
      <Image
        src={stayPhoto.src}
        alt={alt}
        fill
        sizes="(max-width: 48rem) 40vw, 240px"
        preload={preload}
        style={{ objectFit: "cover" }}
      />
    </div>
  )
}

function TripWindow({
  name,
  initials,
  hue,
  side,
  preload,
}: {
  name: string
  initials: string
  hue: string
  side: "mia" | "alex"
  preload?: boolean
}) {
  return (
    <div className={`landing-window landing-window--${side}`} aria-hidden={side === "mia" ? true : undefined}>
      <div className="landing-window__chrome">
        <span className="landing-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <Face initials={initials} hue={hue} />
        <span className="landing-window__name">{name}</span>
      </div>
      <div className="landing-window__body">
        <p className="shot-row">
          <KindIcon kind="flight" />
          <span>
            <span className="shot-day">Fri 11</span>
            Flight into JFK
          </span>
        </p>
        <div className="shot-stay">
          <StayPhoto preload={preload} alt={side === "alex" ? stayPhoto.alt : ""} />
          <p className="shot-stay__name">
            <span className="shot-day">Sat 12</span>
            Jane Street walk-up
          </p>
        </div>
        <p className="shot-row">
          <KindIcon kind="walk" />
          <span>
            <span className="shot-day">Sun 13</span>
            High Line walk
          </span>
          <span className="shot-claim">
            <Face initials="A" hue="0" />
          </span>
        </p>
        <p className={`shot-row shot-dinner shot-dinner--${side}`}>
          <KindIcon kind="dinner" />
          <span>
            <span className="shot-day">Tue 15</span>
            Dinner on Grove
          </span>
          <span className="shot-claim shot-claim--live">
            <Face initials="A" hue="0" />
            <Check />
          </span>
        </p>
        {side === "alex" ? <span className="shot-onit">I&apos;m on it</span> : <span className="shot-added">Added</span>}
      </div>
    </div>
  )
}

function MonthCrop() {
  return (
    <div className="shot-month">
      <p className="shot-month__title">June</p>
      <div className="shot-month__days">
        <span>Fri 11</span>
        <span>Sat 12</span>
        <span>Sun 13</span>
        <span>Mon 14</span>
        <span>Tue 15</span>
        <span>Wed 16</span>
      </div>
      <div className="shot-month__track">
        <span className="shot-month__flight">JFK</span>
        <span className="shot-month__stay">Jane Street</span>
        <span className="shot-month__flight">LGA</span>
      </div>
    </div>
  )
}

export function LandingBoard({
  onSignIn,
  signingIn,
}: {
  onSignIn: () => void
  signingIn: boolean
}) {
  const reduce = useReducedMotion()
  const [paused, setPaused] = useState(false)

  return (
    <div className="landing-board" data-motion={paused ? "paused" : "play"}>
      <section className="landing-stage" aria-label="New York ’27">
        <Scene className="landing-desk" reduce={reduce}>
          <div className="landing-desk__bar">
            <span className="landing-tag">Trip</span>
            <span className="landing-kicker">New York ’27</span>
            <span className="landing-live">
              <i className="landing-live__dot" aria-hidden="true" />
              Live
            </span>
            <button
              type="button"
              className="landing-pause"
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? "Play" : "Pause"}
            </button>
          </div>
          <div className="landing-pair">
            <TripWindow name="Mia" initials="M" hue="2" side="mia" />
            <TripWindow name="Alex" initials="A" hue="0" side="alex" preload />
          </div>
          <p className="landing-crew">Alex, Mia, Sam, and Jordan</p>
        </Scene>
        <p className="landing-caption">
          <strong>Everyone sees the same trip.</strong> Add a plan on one phone and it shows up on everyone&apos;s,
          instantly.
        </p>
        <p className="landing-credit">
          <a href={stayPhoto.creditHref}>Photo: Phil Whitehouse, CC BY 2.0</a>
        </p>
      </section>

      <section className="landing-benefits" aria-label="What the trip shows">
        <article>
          <Scene className="landing-moment" scene="plan" reduce={reduce}>
            <p className="shot-row">
              <KindIcon kind="flight" />
              <span>
                <span className="shot-day">Fri 11</span>
                Flight into JFK
              </span>
            </p>
            <p className="shot-row">
              <KindIcon kind="stay" />
              <span>
                <span className="shot-day">Sat 12</span>
                Jane Street walk-up
              </span>
            </p>
            <p className="shot-row">
              <KindIcon kind="walk" />
              <span>
                <span className="shot-day">Sun 13</span>
                High Line walk
              </span>
            </p>
            <p className="shot-row shot-dinner">
              <KindIcon kind="dinner" />
              <span>
                <span className="shot-day">Tue 15</span>
                Dinner on Grove
              </span>
            </p>
          </Scene>
          <h2>Everyone sees the plan.</h2>
          <p>One list holds the flight, the walk-up, and Sunday on the High Line.</p>
        </article>
        <article>
          <Scene className="landing-moment" scene="claim" reduce={reduce}>
            <p className="shot-row">
              <KindIcon kind="walk" />
              <span>
                <span className="shot-day">Sun 13</span>
                High Line walk
              </span>
              <span className="shot-claim shot-claim--live">
                <Face initials="A" hue="0" />
                <Check />
              </span>
            </p>
            <span className="shot-onit">I&apos;m on it</span>
          </Scene>
          <h2>Know who&apos;s handling what.</h2>
          <p>Alex took the High Line. You can see it before you ask.</p>
        </article>
        <article>
          <Scene className="landing-moment" scene="month" reduce={reduce}>
            <div className="shot-pane shot-pane--list" aria-hidden="true">
              <p className="shot-row">
                <KindIcon kind="flight" />
                <span>Flight into JFK</span>
              </p>
              <p className="shot-row">
                <KindIcon kind="stay" />
                <span>Jane Street walk-up</span>
              </p>
              <p className="shot-row">
                <KindIcon kind="dinner" />
                <span>Dinner on Grove</span>
              </p>
            </div>
            <div className="shot-pane shot-pane--month">
              <MonthCrop />
            </div>
          </Scene>
          <h2>Every night, sorted.</h2>
          <p>Jane Street covers Friday through Tuesday, labeled on the month.</p>
        </article>
      </section>

      <section className="landing-close">
        <h2>Start the trip together.</h2>
        <button type="button" className="landing-primary" onClick={onSignIn} disabled={signingIn}>
          {signingIn ? "Redirecting…" : "Sign in with Google"}
        </button>
        <LandingHills className="landing-close__hills" />
      </section>
      <footer className="landing-footer">
        <span>{brand.name}</span>
        <span>© 2026–2027</span>
        <a href="https://github.com/bytesofconnor">Made by bytesofconnor</a>
      </footer>
    </div>
  )
}
