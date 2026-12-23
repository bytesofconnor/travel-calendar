export type LandingKind = "flight" | "stay" | "train" | "place"

export type LandingMember = {
  id: string
  name: string
  given: string
  initials: string
  hue: number
}

export type LandingPlan = {
  id: string
  kind: LandingKind
  title: string
  startDate: string
  endDate: string
  startTime?: string
  endTime?: string
  location: string
  locationTo?: string
  ownerId: string
  attendeeIds: readonly string[]
  detail: string
}

export type LandingNight = {
  iso: string
  covered: boolean
}

export type LandingMapStop = {
  id: string
  n: number
  label: string
  title: string
  lat: number
  lng: number
}

export const LANDING_TRIP = {
  name: "New York '27",
  start: "2027-06-11",
  end: "2027-06-17",
  rangeLabel: "Jun 11–17",
} as const

export const LANDING_MEMBERS: readonly LandingMember[] = [
  { id: "blake", name: "Blake Noodleman", given: "Blake", initials: "BN", hue: 0 },
  { id: "marcus", name: "Marcus Pringle", given: "Marcus", initials: "MP", hue: 1 },
  { id: "gus", name: "Gus Butterfield", given: "Gus", initials: "GB", hue: 2 },
  { id: "tilly", name: "Tilly Fizz", given: "Tilly", initials: "TF", hue: 3 },
]

const everyone = LANDING_MEMBERS.map((member) => member.id)

export const LANDING_PLANS: readonly LandingPlan[] = [
  {
    id: "flight-in",
    kind: "flight",
    title: "SFO to JFK",
    startDate: "2027-06-11",
    endDate: "2027-06-11",
    startTime: "08:15",
    endTime: "16:40",
    location: "SFO",
    locationTo: "JFK",
    ownerId: "blake",
    attendeeIds: everyone,
    detail: "5h 25m · +3h. Blake has the flight in.",
  },
  {
    id: "stay",
    kind: "stay",
    title: "The Ludlow",
    startDate: "2027-06-11",
    endDate: "2027-06-16",
    location: "Lower East Side",
    ownerId: "marcus",
    attendeeIds: everyone,
    detail: "Five nights on the Lower East Side. Marcus has the stay.",
  },
  {
    id: "dinner",
    kind: "place",
    title: "Dinner on Grove",
    startDate: "2027-06-15",
    endDate: "2027-06-15",
    startTime: "19:30",
    location: "West Village",
    ownerId: "tilly",
    attendeeIds: ["tilly", "marcus"],
    detail: "Grove Street, 7:30 PM. Tilly and Marcus.",
  },
  {
    id: "train-out",
    kind: "train",
    title: "New York to Philadelphia",
    startDate: "2027-06-16",
    endDate: "2027-06-16",
    startTime: "11:05",
    endTime: "12:28",
    location: "Penn Station",
    locationTo: "Philadelphia",
    ownerId: "gus",
    attendeeIds: everyone,
    detail: "Amtrak from Penn Station. Gus has the train.",
  },
]

export const LANDING_MAP_STOPS: readonly LandingMapStop[] = [
  { id: "ludlow", n: 1, label: "The Ludlow", title: "The Ludlow", lat: 40.7216, lng: -73.9877 },
  { id: "grove", n: 2, label: "Dinner on Grove", title: "Dinner on Grove", lat: 40.7336, lng: -74.0027 },
  { id: "penn", n: 3, label: "Penn Station", title: "Penn Station", lat: 40.7506, lng: -73.9935 },
]

export function isoAdd(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day + days)
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0")
  const nextDay = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`
}

export function landingDays() {
  return Array.from({ length: 7 }, (_, index) => isoAdd(LANDING_TRIP.start, index))
}

export function landingNights(): LandingNight[] {
  const nights: LandingNight[] = []
  for (let iso: string = LANDING_TRIP.start; iso < LANDING_TRIP.end; iso = isoAdd(iso, 1)) {
    const covered = LANDING_PLANS.some(
      (plan) => plan.kind === "stay" && plan.startDate <= iso && iso < plan.endDate,
    )
    nights.push({ iso, covered })
  }
  return nights
}

export function nightCoverage() {
  const nights = landingNights()
  const covered = nights.filter((night) => night.covered).length
  return { covered, total: nights.length, label: `${covered} of ${nights.length} nights covered` }
}

export function memberById(id: string) {
  return LANDING_MEMBERS.find((member) => member.id === id) ?? null
}

export function planById(id: string) {
  return LANDING_PLANS.find((plan) => plan.id === id) ?? null
}

export function plansOnDay(iso: string) {
  return LANDING_PLANS.filter((plan) => plan.startDate <= iso && iso <= plan.endDate)
}

export function dayLabel(iso: string) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  return {
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
    day: String(day),
    long: date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
  }
}

export function formatClock(value: string) {
  const [hourText, minute] = value.split(":")
  const hour = Number(hourText)
  const suffix = hour >= 12 ? "PM" : "AM"
  const twelve = hour % 12 === 0 ? 12 : hour % 12
  return `${twelve}:${minute} ${suffix}`
}

export function kindLabel(kind: LandingKind) {
  if (kind === "flight") return "Flight"
  if (kind === "stay") return "Stay"
  if (kind === "train") return "Train"
  return "Activity"
}
