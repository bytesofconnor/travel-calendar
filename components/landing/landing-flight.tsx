import { formatClock, memberById } from "@/lib/landing-demo"
import { LandingFaces } from "./landing-faces"

export function LandingFlight({ selected }: { selected: boolean }) {
  const blake = memberById("blake")
  return (
    <article className="landing-flight" data-selected={selected ? "true" : undefined}>
      <header className="landing-flight__head">
        <p className="landing-flight__kicker">Flight</p>
        <p className="landing-flight__who">{blake?.name}</p>
      </header>
      <div className="landing-flight__route">
        <div>
          <p className="landing-flight__code">SFO</p>
          <p className="landing-flight__time">{formatClock("08:15")}</p>
        </div>
        <svg className="landing-flight__arc" viewBox="0 0 160 56" aria-hidden="true">
          <path d="M8 42 C 48 6, 112 6, 152 42" />
          <circle cx="8" cy="42" r="3.2" />
          <circle cx="152" cy="42" r="3.2" />
        </svg>
        <div className="landing-flight__arrive">
          <p className="landing-flight__code">JFK</p>
          <p className="landing-flight__time">{formatClock("16:40")}</p>
        </div>
      </div>
      <footer className="landing-flight__foot">
        <p>5h 25m · +3h</p>
        <LandingFaces ids={["blake"]} size="sm" />
      </footer>
    </article>
  )
}
