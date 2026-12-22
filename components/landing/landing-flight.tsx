import { LANDING_PLANS, formatClock, memberById, planById } from "@/lib/landing-demo"

import { TravelRouteArc } from "@/components/travel-route-arc"

import { LandingFaces } from "./landing-faces"

const flight = planById("flight-in") ?? LANDING_PLANS[0]

export function LandingFlight({ selected }: { selected: boolean }) {
  const blake = memberById("blake")
  if (!flight) return null
  return (
    <article className="landing-flight" data-selected={selected ? "true" : undefined}>
      <header className="landing-flight__head">
        <p className="landing-flight__kicker">Flight</p>
        <p className="landing-flight__who">{blake?.name}</p>
      </header>
      <TravelRouteArc
        item={{
          title: flight.title,
          location: flight.location,
          locationTo: flight.locationTo,
          planType: "flight",
          travelMode: "flight",
          startDate: flight.startDate,
          endDate: flight.endDate,
          startTime: flight.startTime,
          endTime: flight.endTime,
        }}
      />
      <div className="landing-flight__clocks">
        <p>{flight.startTime ? formatClock(flight.startTime) : ""}</p>
        <p>{flight.endTime ? formatClock(flight.endTime) : ""}</p>
      </div>
      <footer className="landing-flight__foot">
        <LandingFaces ids={["blake"]} size="sm" />
      </footer>
    </article>
  )
}
