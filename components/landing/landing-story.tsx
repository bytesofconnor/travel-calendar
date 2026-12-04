"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"

import { AttendeeStack, type AttendeeMember } from "@/components/attendee-faces"
import { PlanCard } from "@/components/trip-story-view"
import type { TripItem } from "@/lib/kanban-store"
import { inferPlanKind } from "@/lib/trip-kind"

const BEAT_MS = 3500

const members: AttendeeMember[] = [
  { userId: "maya", displayName: "Maya Chen", image: "/landing/faces/maya.jpg", joinedAt: 1 },
  { userId: "luis", displayName: "Luis Ortega", image: "/landing/faces/luis.jpg", joinedAt: 2 },
  { userId: "priya", displayName: "Priya Shah", image: "/landing/faces/priya.jpg", joinedAt: 3 },
  { userId: "jonah", displayName: "Jonah Blake", image: "/landing/faces/jonah.jpg", joinedAt: 4 },
]

const everyone = members.map((member) => member.userId)

function item(partial: TripItem): TripItem {
  return partial
}

const flight = item({
  id: "flight-in",
  tripId: "nyc",
  title: "SFO to JFK",
  notes: "United",
  startDate: "2027-06-11",
  endDate: "2027-06-11",
  location: "SFO",
  locationTo: "JFK",
  startTime: "08:15",
  endTime: "16:40",
  planType: "flight",
  travelMode: "flight",
  flightCode: "UA 415",
  createdBy: "maya",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  authorName: "Maya Chen",
  attendeeIds: everyone,
})

const stay = item({
  id: "stay",
  tripId: "nyc",
  title: "The Ludlow",
  startDate: "2027-06-11",
  endDate: "2027-06-15",
  location: "Lower East Side",
  planType: "stay",
  createdBy: "maya",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  attendeeIds: everyone,
})

const train = item({
  id: "train-out",
  tripId: "nyc",
  title: "New York to Philadelphia",
  notes: "Amtrak",
  startDate: "2027-06-15",
  endDate: "2027-06-15",
  location: "New York",
  locationTo: "Philadelphia",
  startTime: "11:05",
  endTime: "12:28",
  planType: "flight",
  travelMode: "train",
  createdBy: "jonah",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  authorName: "Jonah Blake",
  attendeeIds: everyone,
})

const dinner = item({
  id: "dinner",
  tripId: "nyc",
  title: "Dinner on the roof",
  startDate: "2027-06-13",
  endDate: "2027-06-13",
  location: "The Ludlow",
  startTime: "19:30",
  planType: "place",
  createdBy: "priya",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  authorName: "Priya Shah",
  confirmLine: "Luis is on it",
  attendeeIds: ["priya", "luis"],
})

const plans = [flight, stay, train, dinner]

const photos = [
  {
    src: "/landing/story/skyline.jpg",
    alt: "Golden-hour Manhattan skyline, with the Empire State and Chrysler buildings.",
    credit: "Photo on Unsplash",
    href: "https://unsplash.com/photos/1485871981521-5b1fd3805eee",
  },
  {
    src: "/landing/story/hotel.jpg",
    alt: "A hotel room with a made bed and warm lamps.",
    credit: "Photo on Unsplash",
    href: "https://unsplash.com/photos/1618773928121-c32242e63f39",
  },
  {
    src: "/landing/story/moynihan.jpg",
    alt: "Moynihan Train Hall in New York, under the glass roof.",
    credit: "Photo: D. Benjamin Miller, CC0",
    href: "https://commons.wikimedia.org/wiki/File:Interior_of_Moynihan_Train_Hall.jpg",
  },
  {
    src: "/landing/story/hotel.jpg",
    alt: "A hotel room with a made bed and warm lamps.",
    credit: "Photo on Unsplash",
    href: "https://unsplash.com/photos/1618773928121-c32242e63f39",
  },
]

const captions = [
  { lead: "The flight in.", line: "Maya, Luis, Priya, and Jonah land at JFK." },
  { lead: "The stay.", line: "The Ludlow runs Friday through Tuesday." },
  { lead: "The train out.", line: "Amtrak from New York to Philadelphia." },
  { lead: "Priya adds dinner.", line: "It shows up on the desktop, and Luis is on it." },
]

function StoryCards({
  beat,
  landDinner,
}: {
  beat: number
  landDinner: boolean
}) {
  return (
    <div className="story-cards">
      {plans.map((plan, index) => (
        <div key={plan.id} className={plan.id === "dinner" ? "story-dinner" : undefined} data-show={plan.id === "dinner" && beat === 3 ? "true" : undefined}>
          <PlanCard
            item={plan}
            day={plan.startDate}
            dayItems={plans}
            kind={inferPlanKind(plan)}
            members={members}
            emphasize={index === beat}
            land={plan.id === "dinner" && landDinner && beat === 3}
            onClick={() => {}}
          />
        </div>
      ))}
      <div className="story-month" data-show={beat === 1 ? "true" : "false"}>
        <div className="story-month__days">
          <span>Fri 11</span>
          <span>Sat 12</span>
          <span>Sun 13</span>
          <span>Mon 14</span>
          <span>Tue 15</span>
        </div>
        <div className="month-bars">
          <span className="month-bar" data-kind="stay" data-continues-before="false" data-continues-after="false" style={{ gridColumn: "1 / 5", gridRow: 1 }}>
            <span className="month-bar__kind">Stay</span>
            <AttendeeStack attendeeIds={everyone} members={members} inline />
            <span className="month-bar__title">The Ludlow</span>
          </span>
        </div>
      </div>
    </div>
  )
}

function StoryPhoto({ beat }: { beat: number }) {
  const photo = photos[beat] ?? photos[0]
  return (
    <figure className="story-photo">
      <Image src={photo.src} alt={photo.alt} width={1500} height={1000} sizes="(max-width: 48rem) 92vw, 720px" preload={beat === 0} />
    </figure>
  )
}

export function LandingStory({
  reduce,
  paused,
  onTogglePause,
}: {
  reduce: boolean
  paused: boolean
  onTogglePause: () => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [beat, setBeat] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [onScreen, setOnScreen] = useState(false)

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.25 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reduce || paused || hovering || !onScreen) return
    const id = window.setInterval(() => setBeat((current) => (current + 1) % captions.length), BEAT_MS)
    return () => window.clearInterval(id)
  }, [reduce, paused, hovering, onScreen])

  if (reduce) {
    return (
      <div className="story-board">
        {captions.map((caption, index) => (
          <section key={caption.lead} className="story-still" aria-label={caption.lead}>
            <div className="landing-caption">
              <h2 className="landing-caption__lead">{caption.lead}</h2>
              <p>{caption.line}</p>
            </div>
            <StoryPhoto beat={index} />
            <div className="story-pair">
              <div className="story-frame">
                <p className="story-frame__name">Phone</p>
                <StoryCards beat={index} landDinner={false} />
              </div>
              <div className="story-frame">
                <p className="story-frame__name">Desktop</p>
                <StoryCards beat={index} landDinner={false} />
              </div>
            </div>
          </section>
        ))}
        <p className="landing-credit">
          <a href={photos[2].href}>{photos[2].credit}</a>
          <a href={photos[0].href}>Skyline and room on Unsplash</a>
        </p>
      </div>
    )
  }

  const caption = captions[beat] ?? captions[0]
  const photo = photos[beat] ?? photos[0]

  return (
    <div
      ref={stageRef}
      className="story-stage"
      data-beat={beat}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="story-stage__bar">
        <p className="story-kicker">New York ’27</p>
        <span className="story-pulse" aria-hidden="true" />
        <button type="button" className="landing-pause" aria-pressed={paused} onClick={onTogglePause}>
          {paused ? "Play" : "Pause"}
        </button>
      </div>
      <div className="landing-caption" aria-live="polite">
        <h2 className="landing-caption__lead">{caption.lead}</h2>
        <p>{caption.line}</p>
      </div>
      <StoryPhoto beat={beat} />
      <div className="story-pair">
        <div className="story-frame">
          <p className="story-frame__name">Phone</p>
          <span className="story-cursor" aria-hidden="true" />
          <StoryCards beat={beat} landDinner={false} />
        </div>
        <div className="story-frame">
          <p className="story-frame__name">Desktop</p>
          <StoryCards beat={beat} landDinner />
        </div>
      </div>
      <p className="landing-credit">
        <a href={photo.href}>{photo.credit}</a>
      </p>
    </div>
  )
}
