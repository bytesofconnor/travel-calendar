"use client"

import { useMemo, useState } from "react"

import {
  LANDING_PLANS,
  LANDING_TRIP,
  dayLabel,
  formatClock,
  kindLabel,
  landingDays,
  memberById,
  planById,
  plansOnDay,
} from "@/lib/landing-demo"

import { LandingCrew, LandingFaces } from "./landing-faces"
import { LandingFlight } from "./landing-flight"
import { LandingMap } from "./landing-map"

const MAP_FOR_PLAN: Record<string, string> = {
  stay: "ludlow",
  dinner: "grove",
  "train-out": "penn",
}

export function LandingStage() {
  const days = useMemo(() => landingDays(), [])
  const [day, setDay] = useState<string>(LANDING_TRIP.start)
  const [planId, setPlanId] = useState("flight-in")
  const [stopId, setStopId] = useState("ludlow")
  const selected = planById(planId) ?? LANDING_PLANS[0]
  const dayPlans = plansOnDay(day)
  const owner = selected ? memberById(selected.ownerId) : null

  function selectDay(iso: string) {
    setDay(iso)
    const next = plansOnDay(iso)[0]
    if (next) {
      setPlanId(next.id)
      const mapped = MAP_FOR_PLAN[next.id]
      if (mapped) setStopId(mapped)
    }
  }

  function selectPlan(id: string) {
    const plan = planById(id)
    if (!plan) return
    setPlanId(id)
    setDay(plan.startDate)
    const mapped = MAP_FOR_PLAN[id]
    if (mapped) setStopId(mapped)
  }

  function selectStop(id: string) {
    setStopId(id)
    if (id === "ludlow") selectPlan("stay")
    if (id === "grove") selectPlan("dinner")
    if (id === "penn") selectPlan("train-out")
  }

  return (
    <section className="landing-stage" aria-label={`${LANDING_TRIP.name} · ${LANDING_TRIP.rangeLabel}`}>
      <div className="landing-stage__chrome">
        <div>
          <p className="landing-kicker">{LANDING_TRIP.name}</p>
          <p className="landing-stage__range">{LANDING_TRIP.rangeLabel}</p>
        </div>
        <LandingCrew />
      </div>

      <div className="landing-days" role="tablist" aria-label="Trip days">
        {days.map((iso) => {
          const label = dayLabel(iso)
          return (
            <button
              key={iso}
              type="button"
              role="tab"
              className="landing-days__tab"
              aria-selected={day === iso}
              onClick={() => selectDay(iso)}
            >
              <span>{label.weekday}</span>
              <span className="landing-days__num">{label.day}</span>
            </button>
          )
        })}
      </div>

      <div className="landing-stage__grid">
        <div className="landing-stage__plans">
          <LandingFlight selected={planId === "flight-in"} />
          <ul className="landing-plan-list">
            {dayPlans.map((plan) => {
              const person = memberById(plan.ownerId)
              return (
                <li key={plan.id}>
                  <button
                    type="button"
                    className="landing-plan"
                    data-kind={plan.kind}
                    aria-pressed={planId === plan.id}
                    onClick={() => selectPlan(plan.id)}
                  >
                    <span className="landing-plan__kind">{kindLabel(plan.kind)}</span>
                    <span className="landing-plan__title">{plan.title}</span>
                    <span className="landing-plan__meta">
                      {plan.startTime ? formatClock(plan.startTime) : plan.location}
                      {person ? ` · ${person.given}` : ""}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="landing-stage__side">
          <LandingMap activeId={stopId} onSelect={selectStop} />
          {selected && selected.kind !== "flight" ? (
            <div className="landing-detail" aria-live="polite">
              <p className="landing-detail__kicker">{kindLabel(selected.kind)}</p>
              <p className="landing-detail__title">{selected.title}</p>
              <p className="landing-detail__copy">{selected.detail}</p>
              <div className="landing-detail__foot">
                <span>{owner?.name}</span>
                <LandingFaces ids={selected.attendeeIds} size="sm" />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
