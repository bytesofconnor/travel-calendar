"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Bot, Calendar, Ellipsis } from "lucide-react"

import type { Id } from "@/convex/_generated/dataModel"
import { AddTripButton } from "@/components/capture-dock"
import { useDayWeather } from "@/components/day-weather"
import { TripWorkspace } from "@/components/trip-workspace"
import { TemperatureMenuItems } from "@/components/weather-chip"
import { ConfirmQueue } from "@/components/confirm-queue"
import { revealProposalNotice, useProposalLand, type ProposalCardModel } from "@/components/proposal-card"
import { proposalDiff, proposalListDate, type ProposalKind, type ProposalSnapshot } from "@/lib/proposal-diff"
import { glanceUrl } from "@/shared/confirmCopy"
import { CreateJoinScreen } from "@/components/create-join-screen"
import { EditTripDialog } from "@/components/edit-trip-dialog"
import { ItemDialog } from "@/components/item-dialog"
import { PaywallScreen } from "@/components/paywall-screen"
import { ShareTripDialog } from "@/components/share-trip-dialog"
import { ThemePackPickerMenuItems } from "@/components/theme-pack-menu"
import { noteOthers, TripHome } from "@/components/trip-home"
import { TripLoader } from "@/components/trip-loader"
import { TripMonthView } from "@/components/trip-month-view"
import { TripListBody, type DayLand } from "@/components/trip-list-body"
import { TripsSheet } from "@/components/trips-sheet"
import { useTripThemePack } from "@/components/use-trip-theme-pack"
import { AddToCalendarSheet } from "@/components/add-to-calendar-sheet"
import {
  AgentsSheet,
  type AgentGrantView,
  type MintedGrant,
} from "@/components/agents-sheet"
import { SaveErrorBanner } from "@/components/save-error-banner"
import { Button } from "@/components/ui/button"
import { OthersCount, useAudience } from "@/components/audience-toggle"
import { PersonFilter } from "@/components/person-filter"
import { IdeasLink, IdeasSheet } from "@/components/ideas-sheet"
import { MustHaveLink, MustHaveSheet } from "@/components/pack-sheet"
import { packLeft, type PackRecord } from "@/lib/packing"
import { StoryChrome } from "@/components/story-chrome"
import { hiddenFromViewer, plansForAudience, type Audience } from "@/lib/audience"
import { itemsOnDay } from "@/lib/month-layout"
import { filterItems, writeWho } from "@/lib/person-filter"
import { chooseFace, planScope, scopeAudience, selectedUser, type PlanScope } from "@/lib/plan-scope"
import { firstName, travelerLabel } from "@/lib/travelers"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Trip, TripItem, TripItemInput, TripMember } from "@/lib/kanban-store"
import { goIdsForDay, openIdeas, plansWithoutNotes, type IdeaRecord } from "@/lib/ideas"
import { composerDate, defaultPlanDate } from "@/lib/plan-form"
import { readDayInView } from "@/lib/day-in-view"
import { DaySheet } from "@/components/day-sheet"
import type { PlanType } from "@/lib/plan-types"
import { buildTripHome, type GapAction } from "@/lib/trip-home/detect"
import type { WeatherReading, WeatherUnits } from "@/lib/weather"
import { parseThemePack, type ThemePackId } from "@/lib/theme-packs"
import { OfflineBanner } from "@/components/offline-banner"
import { useBrowserOffline } from "@/components/use-offline-status"
import { useCachedTripSnapshot } from "@/components/use-offline-trip"
import { saveTripSnapshot } from "@/lib/offline-trip-cache"
import { REVIEW_SHARE_TOKEN, REVIEW_SHARE_TOKEN_ROTATED } from "@/lib/share-link/review"

const TRIP_ID = "trip_lisbon"
const USER_ID = "user_connor"
const REVIEW_TRIP_ID = "trips_review" as Id<"trips">
const REVIEW_CALENDAR_TOKEN = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
const REVIEW_CALENDAR_TOKEN_RESET = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
const REVIEW_AGENT_SITE = "https://bright-mouse-917.convex.site"
const REVIEW_AGENT_CREATED = Date.parse("2026-11-01T12:00:00.000Z")

const REVIEW_GRANTS: AgentGrantView[] = [
  {
    id: "grant_lisbon_helper",
    name: "Lisbon helper",
    keyPrefix: "tg_lisbon",
    scopes: ["read", "propose"],
    confirmEnabled: false,
    createdAt: REVIEW_AGENT_CREATED,
  },
]

function mintReviewToken() {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return `tg_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

const members: TripMember[] = [
  { tripId: TRIP_ID, userId: USER_ID, role: "owner", displayName: "Blake Noodleman", image: "/avatars/connor.svg" },
  { tripId: TRIP_ID, userId: "user_alex", role: "partner", displayName: "Marcus Pringle" },
  { tripId: TRIP_ID, userId: "user_mom", role: "partner", displayName: "Gus Butterfield" },
  { tripId: TRIP_ID, userId: "user_dad", role: "partner", displayName: "Tilly Fizz" },
]

const trips: Trip[] = [
  {
    id: TRIP_ID,
    name: "Lisbon '26",
    inviteCode: "ab12cd34ef56",
    startDate: "2026-11-18",
    endDate: "2026-11-24",
    createdBy: USER_ID,
    createdAt: "2026-11-01T12:00:00.000Z",
    themePack: null,
  },
  {
    id: "trip_kyoto",
    name: "Kyoto in spring",
    inviteCode: "ky0t0spring1",
    startDate: "2027-03-28",
    endDate: "2027-04-04",
    createdBy: USER_ID,
    createdAt: "2026-10-02T12:00:00.000Z",
    themePack: "dusk-rose",
  },
]

const items: TripItem[] = [
  {
    id: "item_flight",
    tripId: TRIP_ID,
    title: "TAP to Lisbon",
    notes: "Aisle seats together",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "SFO",
    locationTo: "LIS",
    createdBy: USER_ID,
    createdAt: "2026-11-02T12:00:00.000Z",
    updatedAt: "2026-11-02T12:00:00.000Z",
    authorName: "Blake",
    confirmLine: "Blake proposed · Marcus confirmed",
  },
  {
    id: "item_stay",
    tripId: TRIP_ID,
    title: "Alfama apartment",
    notes: "Keys in the lockbox. Door notes at https://www.airbnb.com/h/alfama-lockbox",
    link: { label: "Booking", url: "https://www.booking.com/hotel/pt/alfama.html?aid=123" },
    startDate: "2026-11-18",
    endDate: "2026-11-24",
    location: "Alfama, Lisbon",
    planType: "stay",
    place: {
      name: "Alfama, Lisbon",
      lat: 38.712,
      lng: -9.13,
      country: "PT",
      timeZone: "Europe/Lisbon",
    },
    createdBy: "user_alex",
    createdAt: "2026-11-02T13:00:00.000Z",
    updatedAt: "2026-11-02T13:00:00.000Z",
    authorName: "Marcus",
    confirmLine: "Marcus proposed · Blake confirmed",
  },
  {
    id: "item_place",
    tripId: TRIP_ID,
    title: "Time Out Market",
    startDate: "2026-11-19",
    endDate: "2026-11-19",
    location: "Cais do Sodré",
    createdBy: "user_alex",
    createdAt: "2026-11-03T12:00:00.000Z",
    updatedAt: "2026-11-03T12:00:00.000Z",
    authorName: "Marcus",
    confirmLine: "Marcus proposed · waiting on Blake",
    attendeeIds: [USER_ID, "user_alex"],
  },
  {
    id: "item_tiles",
    tripId: TRIP_ID,
    title: "Tile museum",
    startDate: "2026-11-20",
    endDate: "2026-11-20",
    location: "Azulejo",
    createdBy: "user_alex",
    createdAt: "2026-11-04T12:00:00.000Z",
    updatedAt: "2026-11-04T12:00:00.000Z",
    authorName: "Marcus",
    attendeeIds: ["user_alex"],
  },
  {
    id: "item_fado",
    tripId: TRIP_ID,
    title: "Fado night",
    startDate: "2026-11-21",
    endDate: "2026-11-21",
    location: "Alfama",
    createdBy: "user_mom",
    createdAt: "2026-11-04T13:00:00.000Z",
    updatedAt: "2026-11-04T13:00:00.000Z",
    authorName: "Gus",
    attendeeIds: ["user_alex", "user_mom"],
  },
  {
    id: "item_pastel",
    tripId: TRIP_ID,
    title: "Pastel run",
    startDate: "2026-11-22",
    endDate: "2026-11-22",
    location: "Belem",
    createdBy: "user_dad",
    createdAt: "2026-11-04T14:00:00.000Z",
    updatedAt: "2026-11-04T14:00:00.000Z",
    authorName: "Tilly",
    attendeeIds: ["user_alex", "user_dad"],
  },
]

const layoutItems: TripItem[] = [
  ...items,
  {
    id: "item_long_flight",
    tripId: TRIP_ID,
    title: "Flight to Rio",
    startDate: "2026-11-24",
    endDate: "2026-11-24",
    startTime: "08:15",
    endTime: "16:40",
    location: "San Francisco International",
    locationTo: "Rio de Janeiro",
    planType: "flight",
    travelMode: "flight",
    createdBy: USER_ID,
    createdAt: "2026-11-04T15:00:00.000Z",
    updatedAt: "2026-11-04T15:00:00.000Z",
    authorName: "Blake",
  },
  {
    id: "item_alfama_coffee",
    tripId: TRIP_ID,
    title: "Alfama coffee",
    startDate: "2026-11-23",
    endDate: "2026-11-23",
    location: "Alfama, Lisbon",
    planType: "place",
    createdBy: USER_ID,
    createdAt: "2026-11-04T16:00:00.000Z",
    updatedAt: "2026-11-04T16:00:00.000Z",
    authorName: "Blake",
  },
  {
    id: "item_alfama_walk",
    tripId: TRIP_ID,
    title: "Alfama walk",
    startDate: "2026-11-23",
    endDate: "2026-11-23",
    location: "Alfama, Lisbon",
    planType: "place",
    createdBy: USER_ID,
    createdAt: "2026-11-04T16:30:00.000Z",
    updatedAt: "2026-11-04T16:30:00.000Z",
    authorName: "Blake",
  },
]

const editItem = items[2]

function reviewProposal(input: {
  proposalId: string
  kind: ProposalKind
  summary: string
  proposedByName: string
  pendingForName: string | null
  before: ProposalSnapshot | null
  after: ProposalSnapshot | null
  host?: string
  viewer?: boolean
  canConfirm?: boolean
  canDismiss?: boolean
}): ProposalCardModel {
  const diffs = proposalDiff({ kind: input.kind, before: input.before, after: input.after })
  return {
    proposalId: input.proposalId,
    tripId: TRIP_ID,
    kind: input.kind,
    summary: input.summary,
    glanceUrl: glanceUrl(input.proposalId),
    proposedByName: input.proposedByName,
    pendingForName: input.pendingForName,
    canConfirm: input.viewer ? false : (input.canConfirm ?? true),
    canDismiss: input.viewer ? false : (input.canDismiss ?? true),
    viewer: Boolean(input.viewer),
    diffs,
    host: input.host,
    listDate: proposalListDate({ kind: input.kind, before: input.before, after: input.after }),
  }
}

const stayBefore: ProposalSnapshot = {
  title: "Alfama apartment",
  startDate: "2026-11-18",
  endDate: "2026-11-24",
  location: "Alfama, Lisbon",
  notes: "Keys in the lockbox. Door notes at https://www.airbnb.com/h/alfama-lockbox",
  linkUrl: "https://www.booking.com/hotel/pt/alfama.html?aid=123",
  linkLabel: "Booking",
}

function reviewProposals(viewer: boolean): ProposalCardModel[] {
  return [
    reviewProposal({
      proposalId: "prop_market",
      kind: "plan_add",
      summary: "Add Time Out Market · Cais do Sodré",
      proposedByName: "Marcus Pringle",
      pendingForName: "Blake Noodleman",
      before: null,
      after: {
        title: "Time Out Market",
        startDate: "2026-11-19",
        endDate: "2026-11-19",
        location: "Cais do Sodré",
      },
      host: "grok",
      viewer,
    }),
    reviewProposal({
      proposalId: "prop_checkin",
      kind: "plan_update",
      summary: "Update Alfama apartment · Alfama, Lisbon",
      proposedByName: "Gus Butterfield",
      pendingForName: "Blake Noodleman",
      before: stayBefore,
      after: {
        ...stayBefore,
        startDate: "2026-11-18",
        endDate: "2026-11-24",
        notes: "Check in after 3 PM so the flight lands first.",
      },
      viewer,
    }),
    reviewProposal({
      proposalId: "prop_tiles",
      kind: "plan_update",
      summary: "Update Tile museum · Azulejo",
      proposedByName: "Tilly Fizz",
      pendingForName: "Blake Noodleman",
      before: {
        title: "Tile museum",
        startDate: "2026-11-20",
        endDate: "2026-11-20",
        location: "Azulejo",
        attendees: ["Marcus Pringle"],
      },
      after: {
        title: "Tile museum",
        startDate: "2026-11-20",
        endDate: "2026-11-20",
        startTime: "15:00",
        location: "Alfama, Lisbon",
        attendees: ["Marcus Pringle"],
      },
      viewer,
    }),
  ]
}

const travelItems: TripItem[] = [
  {
    id: "mode_train",
    tripId: TRIP_ID,
    title: "Train Hanoi → Lao Cai",
    planType: "flight",
    travelMode: "train",
    flightCode: "SE1",
    startDate: "2026-11-18",
    endDate: "2026-11-19",
    location: "Hanoi",
    locationTo: "Lao Cai",
    createdBy: USER_ID,
    createdAt: "2026-11-02T12:00:00.000Z",
    updatedAt: "2026-11-02T12:00:00.000Z",
    authorName: "Blake",
    confirmLine: "Blake proposed · Marcus confirmed",
  },
  {
    id: "mode_grab",
    tripId: TRIP_ID,
    title: "Grab to hotel",
    planType: "flight",
    travelMode: "taxi",
    flightCode: "Grab",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "Noi Bai",
    locationTo: "Old Quarter hotel",
    createdBy: USER_ID,
    createdAt: "2026-11-02T13:00:00.000Z",
    updatedAt: "2026-11-02T13:00:00.000Z",
    authorName: "Blake",
    confirmLine: "Blake proposed",
  },
]

const coveredItems: TripItem[] = [
  {
    id: "item_place_only",
    tripId: TRIP_ID,
    title: "Time Out Market",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "Cais do Sodré",
    createdBy: "user_alex",
    createdAt: "2026-11-03T12:00:00.000Z",
    updatedAt: "2026-11-03T12:00:00.000Z",
    authorName: "Marcus",
  },
]

const vietnamItems: TripItem[] = [
  {
    id: "vn-flight-in",
    tripId: TRIP_ID,
    title: "SFO to HAN",
    startDate: "2027-06-11",
    endDate: "2027-06-11",
    location: "SFO",
    locationTo: "HAN",
    createdBy: USER_ID,
    createdAt: "2027-01-02T12:00:00.000Z",
    updatedAt: "2027-01-02T12:00:00.000Z",
  },
  {
    id: "vn-hanoi",
    tripId: TRIP_ID,
    title: "Old Quarter apartment",
    startDate: "2027-06-11",
    endDate: "2027-06-19",
    location: "Hanoi",
    createdBy: USER_ID,
    createdAt: "2027-01-02T13:00:00.000Z",
    updatedAt: "2027-01-02T13:00:00.000Z",
  },
  {
    id: "vn-train",
    tripId: TRIP_ID,
    title: "Train Street",
    startDate: "2027-06-12",
    endDate: "2027-06-12",
    location: "Hanoi",
    createdBy: "user_alex",
    createdAt: "2027-01-03T12:00:00.000Z",
    updatedAt: "2027-01-03T12:00:00.000Z",
  },
  {
    id: "vn-flight-danang",
    tripId: TRIP_ID,
    title: "HAN to DAD",
    startDate: "2027-06-23",
    endDate: "2027-06-23",
    location: "HAN",
    locationTo: "DAD",
    createdBy: USER_ID,
    createdAt: "2027-01-04T12:00:00.000Z",
    updatedAt: "2027-01-04T12:00:00.000Z",
  },
  {
    id: "vn-hoian",
    tripId: TRIP_ID,
    title: "Hội An house",
    startDate: "2027-06-23",
    endDate: "2027-06-24",
    location: "Hội An",
    createdBy: "user_mom",
    createdAt: "2027-01-04T13:00:00.000Z",
    updatedAt: "2027-01-04T13:00:00.000Z",
  },
  {
    id: "vn-lanterns",
    tripId: TRIP_ID,
    title: "Lantern walk",
    startDate: "2027-06-20",
    endDate: "2027-06-20",
    location: "Hội An",
    createdBy: "user_dad",
    createdAt: "2027-01-05T12:00:00.000Z",
    updatedAt: "2027-01-05T12:00:00.000Z",
  },
  {
    id: "vn-flight-sgn",
    tripId: TRIP_ID,
    title: "DAD to SGN",
    startDate: "2027-06-24",
    endDate: "2027-06-24",
    location: "DAD",
    locationTo: "SGN",
    createdBy: USER_ID,
    createdAt: "2027-01-06T12:00:00.000Z",
    updatedAt: "2027-01-06T12:00:00.000Z",
  },
  {
    id: "vn-saigon",
    tripId: TRIP_ID,
    title: "District 1 loft",
    startDate: "2027-06-24",
    endDate: "2027-07-02",
    location: "Ho Chi Minh City",
    createdBy: USER_ID,
    createdAt: "2027-01-06T13:00:00.000Z",
    updatedAt: "2027-01-06T13:00:00.000Z",
  },
  {
    id: "vn-benthanh",
    tripId: TRIP_ID,
    title: "Ben Thanh Market",
    startDate: "2027-06-26",
    endDate: "2027-06-26",
    location: "Ho Chi Minh City",
    createdBy: "user_alex",
    createdAt: "2027-01-07T12:00:00.000Z",
    updatedAt: "2027-01-07T12:00:00.000Z",
  },
  {
    id: "vn-flight-home",
    tripId: TRIP_ID,
    title: "SGN to SFO",
    startDate: "2027-07-02",
    endDate: "2027-07-02",
    location: "SGN",
    locationTo: "SFO",
    createdBy: USER_ID,
    createdAt: "2027-01-08T12:00:00.000Z",
    updatedAt: "2027-01-08T12:00:00.000Z",
  },
]

const timingItems: TripItem[] = [
  {
    id: "dc-flight",
    tripId: TRIP_ID,
    title: "MN to DC",
    startDate: "2027-06-11",
    endDate: "2027-06-11",
    location: "MSP",
    locationTo: "DC",
    planType: "flight",
    startTime: "09:40",
    endTime: "13:15",
    createdBy: USER_ID,
    createdAt: "2027-01-02T12:00:00.000Z",
    updatedAt: "2027-01-02T12:00:00.000Z",
    authorName: "Blake",
  },
  {
    id: "dc-stay",
    tripId: TRIP_ID,
    title: "Airbnb",
    startDate: "2027-06-11",
    endDate: "2027-06-14",
    location: "Washington DC",
    planType: "stay",
    createdBy: USER_ID,
    createdAt: "2027-01-02T13:00:00.000Z",
    updatedAt: "2027-01-02T13:00:00.000Z",
    authorName: "Blake",
  },
  {
    id: "dc-lunch",
    tripId: TRIP_ID,
    title: "Lunch",
    startDate: "2027-06-12",
    endDate: "2027-06-12",
    location: "Washington DC",
    planType: "place",
    startTime: "12:30",
    createdBy: "user_caitlin",
    createdAt: "2027-01-03T12:00:00.000Z",
    updatedAt: "2027-01-03T12:00:00.000Z",
  },
  {
    id: "dc-museum",
    tripId: TRIP_ID,
    title: "Museum",
    startDate: "2027-06-12",
    endDate: "2027-06-12",
    location: "Washington DC",
    planType: "place",
    createdBy: USER_ID,
    createdAt: "2027-01-03T13:00:00.000Z",
    updatedAt: "2027-01-03T13:00:00.000Z",
  },
  {
    id: "dc-back",
    tripId: TRIP_ID,
    title: "DC to MN",
    startDate: "2027-06-14",
    endDate: "2027-06-14",
    location: "DC",
    locationTo: "MSP",
    planType: "flight",
    startTime: "16:00",
    endTime: "18:10",
    createdBy: USER_ID,
    createdAt: "2027-01-04T12:00:00.000Z",
    updatedAt: "2027-01-04T12:00:00.000Z",
  },
]

const monthItems: TripItem[] = [
  ...items,
  {
    id: "item_tram",
    tripId: TRIP_ID,
    title: "Tram 28",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "Alfama",
    createdBy: USER_ID,
    createdAt: "2026-11-03T14:00:00.000Z",
    updatedAt: "2026-11-03T14:00:00.000Z",
  },
  {
    id: "item_dinner",
    tripId: TRIP_ID,
    title: "Dinner",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "Baixa",
    createdBy: "user_alex",
    createdAt: "2026-11-03T15:00:00.000Z",
    updatedAt: "2026-11-03T15:00:00.000Z",
  },
  {
    id: "item_lx",
    tripId: TRIP_ID,
    title: "LX Factory",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    location: "Alcântara",
    planType: "place",
    startTime: "15:00",
    createdBy: USER_ID,
    createdAt: "2026-11-03T16:00:00.000Z",
    updatedAt: "2026-11-03T16:00:00.000Z",
  },
]

const REVIEW_NOW = { instant: "2026-11-17T18:00:00.000Z", timeZone: "America/Los_Angeles" }
const LATER_NOW = { instant: "2027-06-01T12:00:00.000Z", timeZone: "Asia/Ho_Chi_Minh" }

const REVIEW_WEATHER: Record<string, WeatherReading> = Object.fromEntries(
  ["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23"].map((date) => [
    date,
    {
      date,
      name: "Alfama, Lisbon",
      high: 64,
      low: 54,
      precip: 40,
      condition: "Rain",
      typical: true,
      units: "f" as const,
    },
  ]),
)

function TripFrame({
  screen,
  view,
  preserveScroll,
  onViewChange,
  themePack,
  travelers,
  meta,
  tripName,
  units,
  onUnits,
  onOpenMembers,
  selectedUserId,
  onSelectPerson,
  onAdd,
  onOpenTrips,
  tripsOpen,
  tools,
  audience,
  onAudience,
  canManageAgents,
  proposals,
  highlightedProposalId,
  onConfirmProposal,
  onDismissProposal,
  proposalNotice,
  offlineSavedAt,
  writesLocked = false,
  children,
}: {
  screen: string
  view: "list" | "month"
  preserveScroll?: boolean
  onViewChange: (view: "list" | "month") => void
  themePack: ThemePackId | null
  travelers: TripMember[]
  meta: string
  tripName: string
  units: WeatherUnits
  onUnits: (units: WeatherUnits) => void
  onOpenMembers: () => void
  selectedUserId?: string | null
  onSelectPerson?: (userId: string) => void
  onAdd: () => void
  onOpenTrips: () => void
  tripsOpen: boolean
  tools?: ReactNode
  audience: Audience | null
  onAudience: (audience: Audience) => void
  canManageAgents: boolean
  proposals: ProposalCardModel[]
  highlightedProposalId: string | null
  onConfirmProposal: (proposalId: string) => void
  onDismissProposal: (proposalId: string) => void
  proposalNotice: string
  offlineSavedAt?: number | null
  writesLocked?: boolean
  children: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(screen === "theme")
  const [calendarOpen, setCalendarOpen] = useState(screen === "calendar")
  const [agentsOpen, setAgentsOpen] = useState(screen === "agents")
  const [saveFailed, setSaveFailed] = useState(screen === "save-error")
  const [calendarToken, setCalendarToken] = useState(REVIEW_CALENDAR_TOKEN)
  const [grants, setGrants] = useState<AgentGrantView[]>(REVIEW_GRANTS)
  const [minted, setMinted] = useState<MintedGrant | null>(null)

  return (
    <div data-review-ready="true" data-screen={screen} className="min-w-0">
    <TripWorkspace
      mode={view}
      preserveScroll={preserveScroll}
      tripName={tripName}
      meta={meta}
      onOpenTrips={onOpenTrips}
      tripsOpen={tripsOpen}
      toolbar={(options) => (
                  <StoryChrome
                    compact={options?.compact}
                    mode={view}
                    onModeChange={onViewChange}
                    onInvite={onOpenMembers}
                    travelers={travelers}
                    currentUserId={USER_ID}
                    onOpenMembers={onOpenMembers}
                    selectedUserId={selectedUserId}
                    onSelectPerson={onSelectPerson}
                    audience={audience}
                    onAudience={onAudience}
                    tools={tools}
                    menu={
                      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            className="story-chrome__hit"
                            aria-label="More actions"
                          >
                            <Ellipsis className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" collisionPadding={8} className="w-60">
                          <ThemePackPickerMenuItems
                            tripId={REVIEW_TRIP_ID}
                            themePack={themePack}
                            onError={() => {}}
                          />
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => setCalendarOpen(true)}>
                            <Calendar className="h-4 w-4" />
                            Add to calendar
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setAgentsOpen(true)}>
                            <Bot className="h-4 w-4" />
                            Agents
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <TemperatureMenuItems units={units} onChange={onUnits} />
                          <DropdownMenuSeparator />
                          <DropdownMenuItem>Edit trip</DropdownMenuItem>
                          <DropdownMenuItem>Sign out</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
      )}
      composer={<AddTripButton onAdd={onAdd} disabled={writesLocked} />}
      banners={
        <>
          {offlineSavedAt ? <OfflineBanner savedAt={offlineSavedAt} /> : null}
          {saveFailed ? <SaveErrorBanner onRetry={() => setSaveFailed(false)} /> : null}
          {proposalNotice ? (
            <p className="proposal-notice px-4 py-2 text-sm font-semibold" role="status">
              {proposalNotice}
            </p>
          ) : null}
        </>
      }
    >
            {proposals.length > 0 ? (
              <ConfirmQueue
                rows={proposals}
                highlightedId={highlightedProposalId}
                inlineIds={proposals.filter((row) => row.listDate).map((row) => row.proposalId)}
                onConfirm={onConfirmProposal}
                onDismiss={onDismissProposal}
              />
            ) : null}
            {children}
    </TripWorkspace>
      <AddToCalendarSheet
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        tripName="Lisbon '26"
        token={calendarToken}
        origin="https://www.travelcalendar.space"
        onReset={() => {
          setCalendarToken((current) =>
            current === REVIEW_CALENDAR_TOKEN ? REVIEW_CALENDAR_TOKEN_RESET : REVIEW_CALENDAR_TOKEN,
          )
        }}
      />
      <AgentsSheet
        open={agentsOpen}
        onOpenChange={(next) => {
          setAgentsOpen(next)
          if (!next) setMinted(null)
        }}
        tripId={TRIP_ID}
        tripName="Lisbon '26"
        grants={grants}
        minted={minted}
        canManage={canManageAgents}
        siteUrl={REVIEW_AGENT_SITE}
        onCreate={(name) => {
          if (writesLocked) return
          const token = mintReviewToken()
          const created: MintedGrant = {
            id: `grant_${Date.now()}`,
            name,
            keyPrefix: token.slice(0, 10),
            scopes: ["read", "propose"],
            confirmEnabled: false,
            createdAt: Date.now(),
            token,
          }
          setGrants((current) => [created, ...current])
          setMinted(created)
        }}
        onSetConfirm={(grantId, confirm) => {
          if (writesLocked) return
          setGrants((current) =>
            current.map((grant) => {
              if (grant.id !== grantId || grant.revokedAt !== undefined) return grant
              const scopes: AgentGrantView["scopes"] = confirm
                ? ["read", "propose", "confirm"]
                : ["read", "propose"]
              return { ...grant, confirmEnabled: confirm, scopes }
            }),
          )
        }}
        onRevoke={(grantId) => {
          if (writesLocked) return
          setGrants((current) =>
            current.map((grant) =>
              grant.id === grantId && grant.revokedAt === undefined
                ? { ...grant, revokedAt: Date.now() }
                : grant,
            ),
          )
        }}
      />
    </div>
  )
}

const PARTY: TripMember[] = [
  { tripId: TRIP_ID, userId: USER_ID, role: "owner", displayName: "Blake Noodleman", image: "/avatars/connor.svg" },
  { tripId: TRIP_ID, userId: "user_alex", role: "partner", displayName: "Marcus Pringle" },
  { tripId: TRIP_ID, userId: "user_mom", role: "partner", displayName: "Gus Butterfield" },
  { tripId: TRIP_ID, userId: "user_dad", role: "partner", displayName: "Tilly Fizz" },
]

function partyMembers(party: number | null): TripMember[] {
  if (!party) return members
  return PARTY.slice(0, Math.min(PARTY.length, Math.max(1, party)))
}

export function ReviewGallery({
  screen,
  theme,
  party = null,
  who = null,
  today: todayProp = null,
  name = null,
  role = null,
  actorSwitch = false,
  loaderDelay = null,
  proposalId = null,
  viewer = false,
}: {
  screen: string
  theme: string | null
  party?: number | null
  who?: string | null
  today?: string | null
  name?: string | null
  role?: string | null
  actorSwitch?: boolean
  loaderDelay?: number | null
  proposalId?: string | null
  viewer?: boolean
}) {
  const themePack = parseThemePack(theme)
  useTripThemePack(themePack)
  useEffect(() => {
    if (screen !== "loading") return
    document.documentElement.dataset.uiReady = "true"
  }, [screen])
  const [tripName, setTripName] = useState("Lisbon '26")
  const [tripStart, setTripStart] = useState("2026-11-18")
  const [tripEnd, setTripEnd] = useState("2026-11-24")
  const [displayName, setDisplayName] = useState("Blake Noodleman")
  const [joinInput, setJoinInput] = useState("ab12cd34ef56")
  const [createName, setCreateName] = useState("")
  const browserOffline = useBrowserOffline()
  const { snapshot: cachedSnapshot, setSnapshot: setCachedSnapshot } = useCachedTripSnapshot()
  const layout = screen === "layout"
  const [plans, setPlans] = useState(layout ? layoutItems : items)
  const [ideas, setIdeas] = useState<IdeaRecord[]>([])
  const [ideasOpen, setIdeasOpen] = useState(false)
  const [packs, setPacks] = useState<PackRecord[]>([
    { id: "pack_passports", label: "Passports", isChecked: false, sortOrder: 0 },
    { id: "pack_shoulders", label: "Covered shoulders", isChecked: false, planId: "item_place", sortOrder: 1 },
    { id: "pack_cash", label: "Cash for tips", isChecked: false, planId: "item_place", sortOrder: 2 },
    { id: "pack_rain", label: "Rain jacket", isChecked: false, planId: "item_place", sortOrder: 3 },
  ])
  const [packOpen, setPackOpen] = useState(false)
  const [actorId, setActorId] = useState(USER_ID)
  const [placing, setPlacing] = useState<IdeaRecord | null>(null)
  const ideasLinkRef = useRef<HTMLButtonElement>(null)
  const setIdeasLink = useCallback((node: HTMLButtonElement | null) => {
    if (!node || node.closest("[data-trip-compact]")) return
    ideasLinkRef.current = node
  }, [])
  const skipIdeasFocus = useRef(false)
  const vietnam = screen === "vietnam"
  const timing = screen === "timing"
  const showHome = screen === "trip" || screen === "layout" || screen === "proposals" || screen === "covered" || screen === "travel" || vietnam || timing
  const showProposals = screen === "confirm" || screen === "proposals" || Boolean(proposalId)
  const tripStartDate = vietnam || timing ? "2027-06-11" : "2026-11-18"
  const tripEndDate = vietnam ? "2027-07-02" : timing ? "2027-06-14" : screen === "covered" ? "2026-11-18" : "2026-11-24"
  const shownPlans =
    browserOffline && cachedSnapshot && (screen === "trip" || screen === "month") ? cachedSnapshot.items : plans
  const catalog = vietnam ? vietnamItems : timing ? timingItems : screen === "month" ? monthItems : screen === "covered" ? coveredItems : screen === "travel" ? travelItems : shownPlans
  const homePlans = vietnam ? vietnamItems : timing ? timingItems : screen === "covered" ? coveredItems : screen === "travel" ? travelItems : shownPlans
  const homeNow = vietnam || timing ? LATER_NOW : REVIEW_NOW
  const home = useMemo(
    () =>
      buildTripHome({
        trip: { startDate: tripStartDate, endDate: tripEndDate },
        plans: plansWithoutNotes(homePlans),
        now: homeNow,
      }),
    [homePlans, homeNow, tripEndDate, tripStartDate],
  )
  const [claims, setClaims] = useState<Array<{ gapId: string; userId: string; displayName: string }>>([])
  const writesLocked = browserOffline
  useEffect(() => {
    if (screen !== "trip" && screen !== "month") return
    if (browserOffline) return
    const trip = trips[0]
    if (!trip) return
    void saveTripSnapshot({
      tripId: trip.id,
      viewerId: USER_ID,
      trip,
      trips,
      members,
      items: plans,
      ideas,
      packingItems: packs.map((pack) => ({
        id: pack.id,
        tripId: trip.id,
        label: pack.label,
        isChecked: pack.isChecked,
        sortOrder: pack.sortOrder,
        planId: pack.planId ?? null,
        assigneeUserId: pack.assigneeUserId ?? null,
        createdBy: USER_ID,
        updatedBy: USER_ID,
        createdAt: "2026-11-02T12:00:00.000Z",
        updatedAt: "2026-11-02T12:00:00.000Z",
      })),
      gapClaims: claims,
    }).then(setCachedSnapshot)
  }, [browserOffline, claims, ideas, packs, plans, screen, setCachedSnapshot])
  const [planOpen, setPlanOpen] = useState(screen === "add" || screen === "edit" || screen === "edit-flight" || screen === "edit-stay")
  const [planView, setPlanView] = useState<"detail" | "edit">("edit")
  const [planSeed, setPlanSeed] = useState<Partial<TripItemInput> | null>(null)
  const [planEdit, setPlanEdit] = useState<TripItem | null>(
    screen === "edit" ? editItem : screen === "edit-flight" ? items[0] : screen === "edit-stay" ? items[1] : null,
  )
  const [initialType, setInitialType] = useState<PlanType | null>(screen === "add" ? "place" : null)
  const [tripsOpen, setTripsOpen] = useState(screen === "trips")
  const [pickedTripId, setPickedTripId] = useState<string | null>(null)
  const [personId, setPersonId] = useState<string | null>(who)
  const { audience, choose: chooseAudience } = useAudience(TRIP_ID)
  const weather = useDayWeather(homePlans, { start: tripStartDate, end: tripEndDate }, REVIEW_WEATHER)
  const [view, setView] = useState<"list" | "month">(proposalId ? "list" : screen === "month" || vietnam ? "month" : "list")
  const [pending, setPending] = useState(() => reviewProposals(viewer))
  const [proposalNotice, setProposalNotice] = useState("")
  useProposalLand(proposalId, Boolean(proposalId && showProposals))
  const [land, setLand] = useState<DayLand | null>(null)
  const [daySheet, setDaySheet] = useState<{ date: string; planId: string | null } | null>(null)
  const [monthDay, setMonthDay] = useState<string | null>(null)
  const [preserveScroll, setPreserveScroll] = useState(false)
  const [shareOpen, setShareOpen] = useState(screen === "invite")
  const [readOnlyToken, setReadOnlyToken] = useState<string | null>(null)
  const roster = partyMembers(vietnam ? 5 : timing ? 2 : party)
  const memberIds = roster.map((member) => member.userId)
  const knownPerson = personId && roster.some((member) => member.userId === personId) ? personId : null
  const scope = planScope(audience, knownPerson, USER_ID)
  const activePerson = scope.kind === "person" ? roster.find((member) => member.userId === scope.userId) ?? null : null
  const datedCatalog = plansWithoutNotes(catalog)
  const visibleItems =
    scope.kind === "person" && activePerson
      ? filterItems(datedCatalog, activePerson.userId, memberIds)
      : plansForAudience(datedCatalog, scope.kind === "everyone" ? "everyone" : "mine", USER_ID, memberIds)
  const hiddenCount = scope.kind === "mine" ? hiddenFromViewer(datedCatalog, USER_ID, memberIds) : 0
  function commit(next: PlanScope) {
    if (next.kind === "person") {
      setPersonId(next.userId)
      writeWho(next.userId)
      return
    }
    chooseAudience(next.kind)
    setPersonId(null)
    writeWho(null)
  }
  function showEveryone() {
    commit({ kind: "everyone" })
  }
  const shownIdeas = openIdeas(
    ideas,
    catalog.map((item) => ({
      id: item.id,
      title: item.title,
      linkUrl: item.link?.url,
      createdBy: item.createdBy,
      startDate: item.startDate,
      planType: item.planType,
    })),
  )
  function addLocalIdea(text: string, linkUrl?: string) {
    setIdeas((current) => [
      ...current,
      {
        id: `idea_${Date.now()}`,
        text,
        ...(linkUrl ? { linkUrl } : {}),
        suggestedBy: actorId,
        goUserIds: [],
        status: "open",
      },
    ])
  }
  function toggleLocalIdea(idea: IdeaRecord) {
    setIdeas((current) =>
      current.map((entry) => {
        if (entry.id !== idea.id || entry.status !== "open") return entry
        const going = entry.goUserIds.includes(actorId)
        return {
          ...entry,
          goUserIds: going ? entry.goUserIds.filter((id) => id !== actorId) : [...entry.goUserIds, actorId],
        }
      }),
    )
  }
  function beginPlace(idea: IdeaRecord) {
    const fixtureToday = vietnam ? "2027-06-18" : timing ? "2027-06-11" : "2026-11-18"
    const fallback = defaultPlanDate({
      tripStart: tripStartDate,
      tripEnd: tripEndDate,
      plans: plansWithoutNotes(catalog),
      today: todayProp && /^\d{4}-\d{2}-\d{2}$/.test(todayProp) ? todayProp : fixtureToday,
    })
    const date = idea.suggestedDate ?? fallback
    setPlacing(idea)
    setPlanEdit(null)
    setInitialType("place")
    setPlanSeed({
      title: idea.text,
      startDate: date,
      endDate: date,
      location: "",
      planType: "place",
      attendeeIds: goIdsForDay(
        idea.goUserIds,
        actorId,
        roster.map((member) => member.userId),
      ),
      ...(idea.linkUrl ? { link: { label: "Link", url: idea.linkUrl } } : {}),
    })
    skipIdeasFocus.current = true
    setIdeasOpen(false)
    setPlanOpen(true)
  }
  const pickedTrip = trips.find((trip) => trip.id === pickedTripId)
  const tripTitle = pickedTrip
    ? pickedTrip.name
    : timing
      ? "DC weekend"
      : (name ?? "Lisbon '26")
  const coverMeta = vietnam
    ? `Jun 11 – Jul 2 · 22 days · ${travelerLabel(roster, USER_ID)}`
    : timing
      ? `Jun 11 – 14 · 4 days · ${travelerLabel(roster, USER_ID)}`
      : `Nov 18 – 24 · 7 days · ${travelerLabel(roster, USER_ID)}`

  if (screen === "join" || screen === "create") {
    const mode = screen === "join" ? "join" : "create"
    return (
      <div data-review-ready="true" data-screen={screen}>
        <CreateJoinScreen
          mode={mode}
          onModeChange={() => {}}
          displayName={displayName}
          onDisplayNameChange={setDisplayName}
          tripName={mode === "create" ? createName : "Lisbon '26"}
          onTripNameChange={setCreateName}
          tripStart={tripStart}
          onTripStartChange={setTripStart}
          tripEnd={tripEnd}
          onTripEndChange={setTripEnd}
          joinInput={joinInput}
          onJoinInputChange={setJoinInput}
          isMutating={false}
          errorMessage=""
          hasTrips
          onCreate={() => {}}
          onJoin={() => {}}
          onBackToTrips={() => {}}
          onSignOut={() => {}}
        />
      </div>
    )
  }

  if (screen === "loading") {
    return (
      <div data-review-ready="true" data-screen={screen}>
        <TripLoader revealAfterMs={loaderDelay ?? undefined} />
      </div>
    )
  }

  if (screen === "paywall") {
    return (
      <div data-review-ready="true" data-screen={screen}>
        <PaywallScreen userId={USER_ID} paymentLink={null} onAccessGranted={() => {}} />
      </div>
    )
  }

  const fixtureToday = vietnam ? "2027-06-18" : timing ? "2027-06-11" : "2026-11-18"
  const today = todayProp && /^\d{4}-\d{2}-\d{2}$/.test(todayProp) ? todayProp : fixtureToday

  function openAdd(date?: string) {
    if (writesLocked) return
    const explicit = typeof date === "string" ? date.trim() : ""
    const chosen =
      explicit ||
      composerDate({
        selected: daySheet?.date ?? monthDay,
        visible: readDayInView(),
        tripStart: tripStartDate,
        today,
      })
    setPlacing(null)
    setPlanEdit(null)
    setInitialType(null)
    setPlanView("edit")
    setPlanSeed({ startDate: chosen, endDate: chosen })
    setPlanOpen(true)
  }

  function openPlan(item: TripItem | null, date?: string) {
    setPlacing(null)
    if (item) {
      setPlanSeed(null)
      setPlanEdit(item)
      setInitialType(null)
      setPlanView("detail")
      setPlanOpen(true)
      return
    }
    setPlanEdit(null)
    setInitialType(null)
    setPlanView("edit")
    setPlanSeed(date ? { startDate: date, endDate: date } : null)
    setPlanOpen(true)
  }

  function openAction(action: GapAction) {
    setPlacing(null)
    if (action.itemId) {
      const item = homePlans.find((entry) => entry.id === action.itemId)
      if (item) {
        setPlanEdit(item)
        setPlanSeed(null)
        setInitialType(null)
        setPlanView("edit")
        setPlanOpen(true)
        return
      }
    }
    setPlanEdit(null)
    setPlanView("edit")
    setInitialType(action.flow === "stay" ? "stay" : action.flow === "place" ? "place" : "flight")
    setPlanSeed({
      title: action.title,
      startDate: action.startDate,
      endDate: action.endDate,
      location: action.location,
      locationTo: action.locationTo,
    })
    setPlanOpen(true)
  }

  function showView(next: "list" | "month") {
    setPreserveScroll(false)
    setLand(null)
    setView(next)
  }

  return (
    <>
      <TripFrame
        screen={screen}
        view={view}
        preserveScroll={preserveScroll}
        onViewChange={showView}
        themePack={themePack}
        travelers={roster}
        meta={coverMeta}
        tripName={tripTitle}
        units={weather.units}
        onUnits={weather.choose}
        onOpenMembers={() => setShareOpen(true)}
        selectedUserId={selectedUser(scope, USER_ID)}
        audience={scopeAudience(scope)}
        onAudience={(next) => commit({ kind: next })}
        canManageAgents={role !== "viewer"}
        onSelectPerson={(userId) => commit(chooseFace(scope, userId, USER_ID))}
        proposals={showProposals ? pending : []}
        highlightedProposalId={proposalId}
        onConfirmProposal={(id) => {
          setPending((current) => current.filter((row) => row.proposalId !== id))
          setProposalNotice("Confirmed.")
          window.requestAnimationFrame(() => revealProposalNotice())
        }}
        onDismissProposal={(id) => {
          setPending((current) => current.filter((row) => row.proposalId !== id))
          setProposalNotice("Dismissed.")
          window.requestAnimationFrame(() => revealProposalNotice())
        }}
        proposalNotice={proposalNotice}
        offlineSavedAt={writesLocked ? cachedSnapshot?.savedAt ?? null : null}
        writesLocked={writesLocked}
        onAdd={openAdd}
        onOpenTrips={() => setTripsOpen(true)}
        tripsOpen={tripsOpen}
        tools={
          <>
            <IdeasLink
              ref={setIdeasLink}
              count={shownIdeas.length}
              onClick={() => setIdeasOpen(true)}
            />
            <MustHaveLink left={packLeft(packs)} onClick={() => setPackOpen(true)} />
          </>
        }
      >
        <OthersCount count={scope.kind === "mine" ? hiddenCount : 0} onShow={showEveryone} />
        {activePerson ? (
          <PersonFilter
            name={firstName(activePerson.displayName)}
            count={visibleItems.length}
            total={catalog.length}
            onClear={showEveryone}
          />
        ) : null}
        {view === "month" ? (
          <TripMonthView
            items={visibleItems}
            tripStart={tripStartDate}
            tripEnd={tripEndDate}
            today={today}
            onEditItem={(item) => openPlan(item)}
            onAddItem={(date) => openPlan(null, date)}
            selectedDate={daySheet?.date ?? monthDay}
            onSelectDate={(date, planId) => {
              if (window.matchMedia("(max-width: 767px)").matches) {
                setMonthDay(date)
                return
              }
              setDaySheet({ date, planId: planId ?? null })
            }}
            weather={weather}
            members={roster}
            viewerId={USER_ID}
            markOthers={scope.kind === "everyone"}
          />
        ) : (
          <TripListBody
            className="trip-list__story"
            land={land}
            forceAll={Boolean(proposalId) || screen === "proposals"}
            nightItems={datedCatalog}
            proposals={showProposals ? pending.filter((row) => row.listDate) : []}
            highlightedProposalId={proposalId}
            onConfirmProposal={(id) => {
              setPending((current) => current.filter((row) => row.proposalId !== id))
              setProposalNotice("Confirmed.")
              window.requestAnimationFrame(() => revealProposalNotice())
            }}
            onDismissProposal={(id) => {
              setPending((current) => current.filter((row) => row.proposalId !== id))
              setProposalNotice("Dismissed.")
              window.requestAnimationFrame(() => revealProposalNotice())
            }}
            markOthers={scope.kind === "everyone"}
            home={
              showHome ? (
                <TripHome
                  className="trip-list__rail"
                  model={{
                    ...home,
                    upcoming: noteOthers(
                      home.upcoming.filter((item) => visibleItems.some((plan) => plan.id === item.id)),
                      datedCatalog,
                      roster,
                      USER_ID,
                      scope.kind === "everyone",
                    ),
                  }}
                  plans={homePlans}
                  members={roster}
                  claims={claims}
                  currentUserId={USER_ID}
                  onClaim={(gapId, claimed) => {
                    if (writesLocked) return
                    setClaims((current) => {
                      const rest = current.filter((claim) => claim.gapId !== gapId)
                      if (!claimed) return rest
                      return [...rest, { gapId, userId: USER_ID, displayName: "Blake" }]
                    })
                  }}
                  onAction={openAction}
                  onOpenItem={(id) => {
                    const item = homePlans.find((entry) => entry.id === id)
                    if (item) openPlan(item)
                  }}
                  weather={weather}
                />
              ) : null
            }
            items={visibleItems}
            filterName={activePerson ? firstName(activePerson.displayName) : undefined}
            today={today}
            tripStart={tripStartDate}
            tripEnd={tripEndDate}
            dayNumber={1}
            currentUserId={USER_ID}
            members={roster}
            mustHaves={packs}
            onEditItem={(item) => openPlan(item)}
            onStartFlight={() => {}}
            onStartStay={() => {}}
            onStartPlace={() => {}}
            onInvite={() => setShareOpen(true)}
            weather={weather}
          />
        )}
      </TripFrame>
      <TripsSheet
        open={tripsOpen}
        onOpenChange={setTripsOpen}
        trips={trips}
        activeTripId={pickedTripId ?? TRIP_ID}
        onSelectTrip={setPickedTripId}
        onCreateTrip={() => setTripsOpen(false)}
        onJoinTrip={() => setTripsOpen(false)}
      />
      <DaySheet
        open={daySheet !== null}
        date={daySheet?.date ?? tripStartDate}
        planId={daySheet?.planId}
        items={visibleItems}
        tripStart={tripStartDate}
        tripEnd={tripEndDate}
        members={roster}
        mustHaves={packs}
        weather={weather}
        viewerId={USER_ID}
        markOthers={scope.kind === "everyone"}
        othersOnDay={
          daySheet && scope.kind === "mine"
            ? hiddenFromViewer(itemsOnDay(datedCatalog, daySheet.date), USER_ID, memberIds)
            : 0
        }
        onShowEveryone={showEveryone}
        onOpenChange={(open) => {
          if (!open) setDaySheet(null)
        }}
        onSelectDate={(date) => setDaySheet({ date, planId: null })}
        onOpenPlan={(item) => openPlan(item)}
        onAdd={(date) => openAdd(date)}
      />
      <ItemDialog
        open={planOpen}
        onOpenChange={(open) => {
          setPlanOpen(open)
          if (!open) setPlacing(null)
        }}
        defaultDate={
          planSeed?.startDate ??
          defaultPlanDate({
            tripStart: tripStartDate,
            tripEnd: tripEndDate,
            plans: plansWithoutNotes(homePlans),
            today: "2026-11-18",
          })
        }
        editItem={planEdit}
        initialInput={planSeed}
        initialType={initialType}
        readOnly={writesLocked}
        initialView={planView}
        placeHint="Lisbon"
        units={weather.units}
        currentUserName={roster.find((member) => member.userId === actorId)?.displayName ?? "Blake"}
        members={roster}
        mustHaves={
          planEdit
            ? packs.filter((item) => item.planId === planEdit.id).map((item) => ({ id: item.id, label: item.label }))
            : []
        }
        onSave={(input, existing, mustHaves = []) => {
          const keepMustHaves = (planId: string) => {
            setPacks((current) => {
              const others = current.filter((item) => item.planId !== planId)
              const kept = mustHaves.map((item, index) => {
                const previous = current.find((entry) => entry.id === item.id)
                return {
                  id: item.id ?? `pack_${planId}_${index}_${item.label}`,
                  label: item.label,
                  isChecked: previous?.isChecked ?? false,
                  planId,
                  assigneeUserId: previous?.assigneeUserId,
                  sortOrder: others.length + index,
                }
              })
              return [...others, ...kept]
            })
          }
          if (placing && !existing) {
            const id = `plan_${placing.id}`
            const planType = input.planType === "stay" || input.planType === "flight" ? input.planType : "place"
            setPlans((current) => [
              ...current,
              {
                id,
                tripId: TRIP_ID,
                title: input.title,
                startDate: input.startDate,
                endDate: input.endDate,
                location: input.location,
                ...(input.locationTo ? { locationTo: input.locationTo } : {}),
                ...(input.startTime ? { startTime: input.startTime } : {}),
                planType,
                createdBy: actorId,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                ...(input.attendeeIds && input.attendeeIds.length > 0 ? { attendeeIds: input.attendeeIds } : {}),
              },
            ])
            setIdeas((current) => {
              const placed = { ...placing, status: "placed" as const, derived: false }
              return current.some((idea) => idea.id === placing.id)
                ? current.map((idea) => (idea.id === placing.id ? { ...idea, status: "placed" } : idea))
                : [...current, placed]
            })
            setPlacing(null)
            setIdeasOpen(false)
            keepMustHaves(id)
            return
          }
          if (!existing) return
          keepMustHaves(existing.id)
          const nextIds = input.attendeeIds && input.attendeeIds.length > 0 ? input.attendeeIds : undefined
          setPlans((current) =>
            current.map((item) => (item.id === existing.id ? { ...item, attendeeIds: nextIds } : item)),
          )
          setPlanEdit((current) => (current && current.id === existing.id ? { ...current, attendeeIds: nextIds } : current))
        }}
        onDelete={() => {}}
      />
      <ShareTripDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        tripName={tripTitle}
        inviteCode="ab12cd34ef56"
        inviteUrl="https://www.travelcalendar.space/?join=ab12cd34ef56"
        members={roster}
        currentUserId={USER_ID}
        canManageReadOnly
        readOnlyToken={readOnlyToken}
        readOnlyBusy={writesLocked}
        onEnableReadOnly={() => {
          if (writesLocked) return
          setReadOnlyToken(REVIEW_SHARE_TOKEN)
        }}
        onRevokeReadOnly={() => {
          if (writesLocked) return
          setReadOnlyToken(null)
        }}
        onRotateReadOnly={() => {
          if (writesLocked) return
          setReadOnlyToken((current) =>
            current === REVIEW_SHARE_TOKEN_ROTATED ? REVIEW_SHARE_TOKEN : REVIEW_SHARE_TOKEN_ROTATED,
          )
        }}
      />
      <EditTripDialog
        open={screen === "edit-trip"}
        onOpenChange={() => {}}
        tripName={tripName}
        onTripNameChange={setTripName}
        tripStart={tripStart}
        onTripStartChange={(value) => {
          setTripStart(value)
          if (!tripEnd || value > tripEnd) setTripEnd(value)
        }}
        tripEnd={tripEnd}
        onTripEndChange={setTripEnd}
        onCancel={() => {}}
        onSave={() => {}}
        saveDisabled={false}
        isSaving={false}
      />
      <IdeasSheet
        open={ideasOpen}
        onOpenChange={setIdeasOpen}
        ideas={shownIdeas}
        members={roster}
        currentUserId={actorId}
        reviewActorSwitch={actorSwitch}
        actors={roster.map((member) => ({ userId: member.userId, displayName: member.displayName }))}
        actorId={actorId}
        onActor={setActorId}
        onAdd={addLocalIdea}
        onToggle={toggleLocalIdea}
        onPlace={beginPlace}
        returnFocusRef={ideasLinkRef}
        skipReturnFocusRef={skipIdeasFocus}
      />
      <MustHaveSheet
        open={packOpen}
        onOpenChange={setPackOpen}
        items={packs}
        plans={shownPlans.map((plan) => ({ id: plan.id, title: plan.title, startDate: plan.startDate, endDate: plan.endDate }))}
        members={roster}
        currentUserId={actorId}
        onAdd={(label) =>
          setPacks((current) => [
            ...current,
            { id: `pack_${current.length + 1}`, label, isChecked: false, sortOrder: current.length },
          ])
        }
        onToggle={(item) =>
          setPacks((current) => current.map((entry) => (entry.id === item.id ? { ...entry, isChecked: !entry.isChecked } : entry)))
        }
        onAssign={(item, userId) =>
          setPacks((current) => current.map((entry) => (entry.id === item.id ? { ...entry, assigneeUserId: userId } : entry)))
        }
      />
    </>
  )
}
