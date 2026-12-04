"use client"

import { useEffect, useState } from "react"

import { brand } from "@/lib/brand"

import { LandingHills } from "./landing-hills"
import { LandingStory } from "./landing-story"
import "./landing.css"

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
        <LandingStory reduce={reduce} paused={paused} onTogglePause={() => setPaused((value) => !value)} />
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
