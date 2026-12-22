"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { useConvexAuth, useMutation, useQuery } from "convex/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Bot,
  Calendar,
  Ellipsis,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Pencil,
} from "lucide-react"

import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { SaveErrorBanner } from "@/components/save-error-banner"
import { Button } from "@/components/ui/button"
import { publicError } from "@/lib/client-error"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EditTripDialog } from "./edit-trip-dialog"
import { OthersCount, useAudience } from "./audience-toggle"
import { PersonFilter } from "./person-filter"
import { StoryChrome } from "./story-chrome"
import {
  DEFAULT_TRIP_END,
  DEFAULT_TRIP_NAME,
  DEFAULT_TRIP_START,
  withAuthorNames,
  withPackingAuthorNames,
  type Trip,
  type TripItem,
  type TripItemInput,
  type TripMember,
  type TripPackingItem,
} from "@/lib/kanban-store"
import { buildTripHome, type GapAction } from "@/lib/trip-home/detect"
import {
  dayIndexInTrip,
  tripDayCount,
} from "@/lib/trip-kind"
import { formatTripDateRange } from "@/lib/format-dates"
import { goIdsForDay, openIdeas, plansWithoutNotes, type IdeaRecord } from "@/lib/ideas"
import { composerDate, defaultPlanDate, guessPlanType, tripPlaceHint } from "@/lib/plan-form"
import { readDayInView } from "@/lib/day-in-view"
import type { PlanType } from "@/lib/plan-types"
import { hiddenFromViewer, plansForAudience } from "@/lib/audience"
import { filterItems, writeWho } from "@/lib/person-filter"
import { chooseFace, planScope, scopeAudience, selectedUser, type PlanScope } from "@/lib/plan-scope"
import { itemsOnDay } from "@/lib/month-layout"
import { addedPlanMessage, firstName, travelerLabel } from "@/lib/travelers"
import { oauthRedirectTo } from "@/lib/oauth-redirect"
import { parseThemePack } from "@/lib/theme-packs"
import { StatusBanner } from "@/components/ds"
import { ThemePackPickerMenuItems } from "@/components/theme-pack-menu"
import { useTripThemePack } from "@/components/use-trip-theme-pack"
import { OfflineBanner } from "@/components/offline-banner"
import { useCachedTripSnapshot } from "@/components/use-offline-trip"
import { useBrowserOffline } from "@/components/use-offline-status"
import { shouldUseCachedTrip } from "@/lib/offline-status"
import { clearTripSnapshots, saveTripSnapshot } from "@/lib/offline-trip-cache"
import { AddToCalendarSheet } from "./add-to-calendar-sheet"
import { AgentsSheet, type AgentGrantView, type MintedGrant } from "./agents-sheet"
import { AddTripButton, type CaptureKind } from "./capture-dock"
import { useDayWeather } from "./day-weather"
import { PageShell } from "./page-shell"
import { TemperatureMenuItems } from "./weather-chip"
import { TripWorkspace } from "./trip-workspace"
import { ConfirmQueue } from "./confirm-queue"
import { revealProposalNotice, useProposalLand, type ProposalCardModel } from "./proposal-card"
import { CreateJoinScreen } from "./create-join-screen"
import { ItemDialog } from "./item-dialog"
import { LoginScreen } from "./login-screen"
import { PaywallScreen } from "./paywall-screen"
import { ShareTripDialog } from "./share-trip-dialog"
import { IdeasLink, IdeasSheet } from "./ideas-sheet"
import { MustHaveLink, MustHaveSheet } from "./pack-sheet"
import { packLeft } from "@/lib/packing"
import { noteOthers, TripHome } from "./trip-home"
import { TripMonthView } from "./trip-month-view"
import { DaySheet } from "./day-sheet"
import { TripListBody, type DayLand } from "./trip-list-body"
import { TripLoader } from "./trip-loader"
import { TripsSheet } from "./trips-sheet"

const LAST_TRIP_KEY = "travel-calendar:last-trip-id"

interface ConvexTripCalendarAppProps {
  joinCode?: string
  proposalId?: string
  tripId?: string
  planId?: string
  who?: string
  start?: "create"
}

type ConvexTripDoc = {
  _id: Id<"trips">
  name: string
  inviteCode: string
  startDate: string
  endDate: string
  createdBy: Id<"users">
  _creationTime: number
  coverImageUrl?: string
  coverImagePhotographer?: string
  coverImageSourceUrl?: string
  coverImageQuery?: string
  themePack: string | null
}

function toIso(ms: number) {
  return new Date(ms).toISOString()
}

function storedPlace(place: TripItemInput["place"]) {
  if (!place || typeof place.lat !== "number" || typeof place.lng !== "number") return null
  return {
    name: place.name,
    lat: place.lat,
    lng: place.lng,
    ...(place.label ? { label: place.label } : {}),
    ...(place.kind ? { kind: place.kind } : {}),
    ...(place.code ? { code: place.code } : {}),
    ...(place.city ? { city: place.city } : {}),
    ...(place.country ? { country: place.country } : {}),
    ...(place.timeZone ? { timeZone: place.timeZone } : {}),
  }
}

function mapTrip(doc: ConvexTripDoc): Trip {
  return {
    id: doc._id,
    name: doc.name,
    inviteCode: doc.inviteCode,
    startDate: doc.startDate,
    endDate: doc.endDate,
    createdBy: doc.createdBy,
    createdAt: toIso(doc._creationTime),
    coverImageUrl: doc.coverImageUrl,
    coverImagePhotographer: doc.coverImagePhotographer,
    coverImageSourceUrl: doc.coverImageSourceUrl,
    coverImageQuery: doc.coverImageQuery,
    themePack: parseThemePack(doc.themePack),
  }
}

function guessDisplayName(user: { email: string | null; name: string | null } | null | undefined) {
  if (!user) return ""
  if (user.name?.trim()) return user.name.trim()
  const emailPrefix = user.email?.split("@")[0]
  return emailPrefix ? emailPrefix.replace(/[._-]+/g, " ") : ""
}

function authErrorMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : ""
  if (/AUTH_RESEND_KEY|Missing AUTH_RESEND/i.test(message)) {
    return "Email OTP needs AUTH_RESEND_KEY set in your Convex deployment env (npx convex env set AUTH_RESEND_KEY …)."
  }
  return publicError(error, fallback)
}

function LoadingJourney({ label = "Loading your trip", detail }: { label?: string; detail?: string }) {
  return <TripLoader label={label} detail={detail} />
}

export function ConvexTripCalendarApp({ joinCode, proposalId, tripId, planId, who, start }: ConvexTripCalendarAppProps) {
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth()
  const { signIn, signOut } = useAuthActions()
  // Calendar store no longer drives primary workspace chrome (Together Story).

  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip")
  const access = useQuery(api.access.hasAccess, isAuthenticated ? {} : "skip")
  const tripsQuery = useQuery(
    api.trips.listMine,
    isAuthenticated && access && (!access.required || access.granted) ? {} : "skip",
  )

  const [activeTripId, setActiveTripId] = useState<Id<"trips"> | null>(null)
  const [showCreateJoin, setShowCreateJoin] = useState(start === "create")
  const [createJoinMode, setCreateJoinMode] = useState<"create" | "join">("create")
  const [autoJoinAttempted, setAutoJoinAttempted] = useState(false)

  const bundle = useQuery(api.trips.getBundle, activeTripId ? { tripId: activeTripId } : "skip")
  const grantsQuery = useQuery(
    api.agentGrants.list,
    isAuthenticated && activeTripId ? { tripId: activeTripId } : "skip",
  )
  const browserOffline = useBrowserOffline()
  const { snapshot: cachedSnapshot, ready: cacheReady, setSnapshot: setCachedSnapshot } = useCachedTripSnapshot()
  const pendingQuery = useQuery(
    api.proposals.pending,
    isAuthenticated && me ? (proposalId ? { proposalId, confirmId: proposalId } : {}) : "skip",
  )

  const createTrip = useMutation(api.trips.create)
  const joinTrip = useMutation(api.trips.join)
  const updateTrip = useMutation(api.trips.update)
  const updateCover = useMutation(api.trips.updateCover)
  const createItem = useMutation(api.items.create)
  const updateItem = useMutation(api.items.update)
  const removeItem = useMutation(api.items.remove)
  const confirmProposal = useMutation(api.proposals.confirm)
  const rejectProposal = useMutation(api.proposals.reject)
  const addIdea = useMutation(api.ideas.add)
  const toggleIdea = useMutation(api.ideas.toggleGo)
  const ensureIdea = useMutation(api.ideas.ensureFromNote)
  const placeIdea = useMutation(api.ideas.putOnDay)
  const ensureCalendar = useMutation(api.calendarFeeds.ensure)
  const resetCalendar = useMutation(api.calendarFeeds.reset)
  const enableShareLink = useMutation(api.tripShareLinks.enable)
  const rotateShareLink = useMutation(api.tripShareLinks.rotate)
  const revokeShareLink = useMutation(api.tripShareLinks.revoke)
  const createGrant = useMutation(api.agentGrants.create)
  const setGrantConfirm = useMutation(api.agentGrants.setConfirm)
  const revokeGrant = useMutation(api.agentGrants.revoke)
  const addPacking = useMutation(api.packing.add)
  const togglePacking = useMutation(api.packing.toggle)
  const assignPacking = useMutation(api.packing.assign)
  const removePacking = useMutation(api.packing.remove)
  const setGapClaim = useMutation(api.gapClaims.set)

  const [tripName, setTripName] = useState(DEFAULT_TRIP_NAME)
  const [tripStart, setTripStart] = useState(DEFAULT_TRIP_START)
  const [tripEnd, setTripEnd] = useState(DEFAULT_TRIP_END)
  const [email, setEmail] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [joinInput, setJoinInput] = useState(joinCode ?? "")
  const [authMessage, setAuthMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const failedSave = useRef<{ input: TripItemInput; existing?: TripItem; mustHaves?: { id?: string; label: string }[] } | null>(null)
  const [canRetrySave, setCanRetrySave] = useState(false)
  const [isSendingAuth, setIsSendingAuth] = useState(false)
  const [isSendingEmailCode, setIsSendingEmailCode] = useState(false)
  const [isVerifyingCode, setIsVerifyingCode] = useState(false)
  const [isSigningInWithGoogle, setIsSigningInWithGoogle] = useState(false)
  const [hasPendingCode, setHasPendingCode] = useState(false)
  const [isMutating, setIsMutating] = useState(false)
  const [shareMessage, setShareMessage] = useState("")
  const [ideasOpen, setIdeasOpen] = useState(false)
  const [placingIdea, setPlacingIdea] = useState<IdeaRecord | null>(null)
  const ideasLinkRef = useRef<HTMLButtonElement>(null)
  const setIdeasLink = useCallback((node: HTMLButtonElement | null) => {
    if (!node || node.closest("[data-trip-compact]")) return
    ideasLinkRef.current = node
  }, [])
  const skipIdeasFocus = useRef(false)
  const [isEditingTripDetails, setIsEditingTripDetails] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarToken, setCalendarToken] = useState<string | null>(null)
  const [calendarError, setCalendarError] = useState("")
  const [shareLinkBusy, setShareLinkBusy] = useState(false)
  const [agentsOpen, setAgentsOpen] = useState(false)
  const [mintedGrant, setMintedGrant] = useState<MintedGrant | null>(null)
  const [agentsError, setAgentsError] = useState("")
  const [agentsBusy, setAgentsBusy] = useState(false)
  const [isRefreshingCover, setIsRefreshingCover] = useState(false)
  const [storyMode, setStoryMode] = useState<"list" | "month">("list")
  const [storyModeReady, setStoryModeReady] = useState(false)
  const [land, setLand] = useState<DayLand | null>(null)
  const [daySheet, setDaySheet] = useState<{ date: string; planId: string | null } | null>(null)
  const [monthDay, setMonthDay] = useState<string | null>(null)
  const [preserveScroll, setPreserveScroll] = useState(false)
  const [peek, setPeek] = useState<"must" | null>(null)
  const [tripsOpen, setTripsOpen] = useState(false)
  const [itemDialogOpen, setItemDialogOpen] = useState(false)
  const [planView, setPlanView] = useState<"detail" | "edit">("edit")
  const [editItem, setEditItem] = useState<TripItem | null>(null)
  const [defaultItemDate, setDefaultItemDate] = useState<string | null>(null)
  const [initialItemInput, setInitialItemInput] = useState<Partial<TripItemInput> | null>(null)
  const [initialType, setInitialType] = useState<PlanType | null>(null)
  const [emphasizeItemId, setEmphasizeItemId] = useState<string | null>(null)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [homeNow] = useState(() => ({
    instant: new Date().toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  }))
  const [claimDraft, setClaimDraft] = useState<Record<string, string | null>>({})
  const [personId, setPersonId] = useState<string | null>(who ?? null)
  const { audience, choose: chooseAudience } = useAudience(activeTripId)

  const liveTrips = useMemo(() => (tripsQuery ?? []).map(mapTrip), [tripsQuery])
  const paywalled = Boolean(access && access.required && !access.granted)

  const liveTrip = useMemo(() => (bundle?.trip ? mapTrip(bundle.trip) : null), [bundle?.trip])
  const liveReady = Boolean(isAuthenticated && bundle && liveTrip)
  const useCachedTrip = shouldUseCachedTrip({
    liveReady,
    browserOffline,
    hasSnapshot: Boolean(cachedSnapshot),
  })
  const writesLocked = browserOffline || useCachedTrip
  const trip = liveTrip ?? (useCachedTrip && cachedSnapshot ? cachedSnapshot.trip : null)
  const allTrips = useMemo(
    () => (liveTrips.length > 0 ? liveTrips : useCachedTrip && cachedSnapshot ? cachedSnapshot.trips : []),
    [cachedSnapshot, liveTrips, useCachedTrip],
  )
  const workspacePack =
    (isAuthenticated || useCachedTrip) && !paywalled && !showCreateJoin && (activeTripId || trip)
      ? (allTrips.find((candidate) => candidate.id === (activeTripId ?? trip?.id))?.themePack ?? trip?.themePack ?? null)
      : null
  useTripThemePack(workspacePack)

  const liveMembers: TripMember[] = useMemo(() => {
    if (!bundle) return []
    return bundle.members.map((member) => ({
      tripId: member.tripId,
      userId: member.userId,
      role: member.role,
      displayName: member.displayName,
      email: me && member.userId === me._id ? me.email : null,
      image: member.image ?? null,
      joinedAt: member.joinedAt,
    }))
  }, [bundle, me])
  const members = useMemo(
    () => (liveMembers.length > 0 ? liveMembers : useCachedTrip && cachedSnapshot ? cachedSnapshot.members : []),
    [cachedSnapshot, liveMembers, useCachedTrip],
  )

  const liveItems: TripItem[] = useMemo(() => {
    if (!bundle) return []
    return withAuthorNames(
      bundle.items.map((item) => {
        const proposed = item.proposedBy
          ? members.find((member) => member.userId === item.proposedBy)?.displayName
          : undefined
        const confirmed = item.confirmedBy
          ? members.find((member) => member.userId === item.confirmedBy)?.displayName
          : undefined
        return {
          id: item._id,
          tripId: item.tripId,
          title: item.title,
          notes: item.notes,
          link: item.linkUrl ? { label: item.linkLabel ?? "Link", url: item.linkUrl } : undefined,
          startDate: item.startDate,
          endDate: item.endDate,
          location: item.location,
          locationTo: item.locationTo,
          planType: item.planType,
          travelMode: item.travelMode,
          place: item.place,
          placeTo: item.placeTo,
          confirmation: item.confirmation,
          flightCode: item.flightCode,
          address: item.address,
          startTime: item.startTime,
          endTime: item.endTime,
          startTimeZone: item.startTimeZone,
          endTimeZone: item.endTimeZone,
          createdBy: item.createdBy,
          createdAt: toIso(item._creationTime),
          updatedAt: toIso(item._creationTime),
          confirmLine:
            proposed && confirmed ? `${proposed} proposed · ${confirmed} confirmed` : undefined,
          ...(item.attendeeIds && item.attendeeIds.length > 0 ? { attendeeIds: item.attendeeIds } : {}),
        }
      }),
      members,
    )
  }, [bundle, members])
  const items = useMemo(
    () => (liveItems.length > 0 ? liveItems : useCachedTrip && cachedSnapshot ? cachedSnapshot.items : []),
    [cachedSnapshot, liveItems, useCachedTrip],
  )

  const liveIdeas: IdeaRecord[] = useMemo(() => {
    if (!bundle) return []
    return bundle.ideas.map((idea) => ({
      id: idea._id,
      text: idea.text,
      ...(idea.linkUrl ? { linkUrl: idea.linkUrl } : {}),
      suggestedBy: idea.suggestedBy,
      goUserIds: idea.goUserIds,
      status: idea.status,
      ...(idea.suggestedDate ? { suggestedDate: idea.suggestedDate } : {}),
      ...(idea.sourceItemId ? { sourceItemId: idea.sourceItemId } : {}),
    }))
  }, [bundle])
  const storedIdeas = useMemo(
    () => (liveIdeas.length > 0 ? liveIdeas : useCachedTrip && cachedSnapshot ? cachedSnapshot.ideas : []),
    [cachedSnapshot, liveIdeas, useCachedTrip],
  )

  const ideaList = useMemo(
    () =>
      openIdeas(
        storedIdeas,
        items
          .filter((item) => item.planType === "note")
          .map((item) => ({
            id: item.id,
            title: item.title,
            linkUrl: item.link?.url,
            createdBy: item.createdBy,
            startDate: item.startDate,
            planType: item.planType,
          })),
      ),
    [items, storedIdeas],
  )

  const datedItems = useMemo(() => plansWithoutNotes(items), [items])

  const livePackingItems: TripPackingItem[] = useMemo(() => {
    if (!bundle) return []
    return withPackingAuthorNames(
      bundle.packingItems.map((item) => ({
        id: item._id,
        tripId: item.tripId,
        label: item.label,
        isChecked: item.isChecked,
        sortOrder: item.sortOrder,
        planId: item.planId ?? null,
        assigneeUserId: item.assigneeUserId ?? null,
        createdBy: item.createdBy ?? null,
        updatedBy: item.updatedBy ?? null,
        createdAt: toIso(item._creationTime),
        updatedAt: toIso(item._creationTime),
      })),
      members,
    )
  }, [bundle, members])
  const packingItems = useMemo(
    () =>
      livePackingItems.length > 0
        ? livePackingItems
        : useCachedTrip && cachedSnapshot
          ? cachedSnapshot.packingItems
          : [],
    [cachedSnapshot, livePackingItems, useCachedTrip],
  )

  const userId = me?._id ?? (useCachedTrip ? cachedSnapshot?.viewerId : undefined)
  const currentMember = members.find((member) => member.userId === userId)
  const canManageReadOnly = currentMember?.role === "owner" || currentMember?.role === "partner"
  const shareLink = useQuery(
    api.tripShareLinks.current,
    shareOpen && trip && canManageReadOnly && !writesLocked ? { tripId: trip.id as Id<"trips"> } : "skip",
  )

  useEffect(() => {
    if (!trip || storyModeReady) return
    if (planId || proposalId) {
      setStoryMode("list")
      if (planId) setEmphasizeItemId(planId)
    }
    setStoryModeReady(true)
  }, [planId, proposalId, storyModeReady, trip])

  const homeModel = useMemo(() => {
    if (!trip) return null
    return buildTripHome({
      trip: { startDate: trip.startDate, endDate: trip.endDate },
      plans: datedItems.map((item) => ({
        id: item.id,
        title: item.title,
        startDate: item.startDate,
        endDate: item.endDate,
        location: item.location ?? "",
        locationTo: item.locationTo,
        startTime: item.startTime,
        endTime: item.endTime,
        startTimeZone: item.startTimeZone,
        endTimeZone: item.endTimeZone,
        notes: item.notes,
        planType: item.planType,
        travelMode: item.travelMode,
      })),
      now: homeNow,
    })
  }, [datedItems, homeNow, trip])
  const weather = useDayWeather(datedItems, {
    start: trip?.startDate ?? today,
    end: trip?.endDate ?? today,
  })
  const homeClaims = useMemo(() => {
    const byGap = new Map<string, { gapId: string; userId: string; displayName: string }>()
    for (const claim of bundle?.gapClaims ?? (useCachedTrip && cachedSnapshot ? cachedSnapshot.gapClaims : [])) {
      byGap.set(claim.gapId, {
        gapId: claim.gapId,
        userId: claim.userId,
        displayName: claim.displayName,
      })
    }
    for (const [gapId, holderId] of Object.entries(claimDraft)) {
      if (!holderId) {
        byGap.delete(gapId)
        continue
      }
      const member = members.find((entry) => entry.userId === holderId)
      byGap.set(gapId, {
        gapId,
        userId: holderId,
        displayName: member?.displayName ?? "You",
      })
    }
    return [...byGap.values()]
  }, [bundle?.gapClaims, cachedSnapshot, claimDraft, members, useCachedTrip])

  useEffect(() => {
    if (me && !displayName.trim()) {
      setDisplayName(guessDisplayName(me))
    }
  }, [displayName, me])

  // Pick active trip when trip list loads
  useEffect(() => {
    if (!tripsQuery) return

    if (tripsQuery.length === 0) {
      setActiveTripId(null)
      setShowCreateJoin(true)
      return
    }

    const preferredJoin = (joinCode ?? "").trim().toLowerCase()
    const savedTripId = typeof window !== "undefined" ? window.localStorage.getItem(LAST_TRIP_KEY) : null

    setActiveTripId((current) => {
      if (preferredJoin) {
        const byInvite = tripsQuery.find((candidate) => candidate.inviteCode === preferredJoin)
        if (byInvite) return byInvite._id
      }
      if (proposalId && pendingQuery) {
        const linked = pendingQuery.find((row) => row.proposalId === proposalId)
        if (linked?.tripId && tripsQuery.some((candidate) => candidate._id === linked.tripId)) {
          return linked.tripId
        }
      }
      if (tripId && tripsQuery.some((candidate) => candidate._id === tripId)) {
        return tripId as Id<"trips">
      }
      if (current && tripsQuery.some((candidate) => candidate._id === current)) {
        return current
      }
      if (savedTripId) {
        const saved = tripsQuery.find((candidate) => candidate._id === savedTripId)
        if (saved) return saved._id
      }
      return tripsQuery[0]._id
    })
  }, [tripsQuery, joinCode, tripId, proposalId, pendingQuery])

  // Auto-join when authenticated with zero trips and a join code
  useEffect(() => {
    if (!isAuthenticated || !tripsQuery || autoJoinAttempted) return
    if (tripsQuery.length > 0) return

    const pendingJoin = (joinInput.trim() || joinCode?.trim() || "").toLowerCase()
    if (!pendingJoin) return

    const name = displayName.trim() || guessDisplayName(me)
    if (!name) return

    setAutoJoinAttempted(true)
    void (async () => {
      setIsMutating(true)
      setErrorMessage("")
      try {
        const tripId = await joinTrip({ inviteCode: pendingJoin, displayName: name })
        setActiveTripId(tripId)
        setShowCreateJoin(false)
        if (typeof window !== "undefined") {
          window.localStorage.setItem(LAST_TRIP_KEY, tripId)
        }
      } catch (error) {
        clearSaveRetry(); setErrorMessage(publicError(error, "Invite code not found."))
        setShowCreateJoin(true)
      } finally {
        setIsMutating(false)
      }
    })()
  }, [autoJoinAttempted, displayName, isAuthenticated, joinCode, joinInput, joinTrip, me, tripsQuery])

  useEffect(() => {
    if (!trip) return
    setTripName(trip.name)
    setTripStart(trip.startDate)
    setTripEnd(trip.endDate)
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LAST_TRIP_KEY, trip.id)
    }
  }, [trip])

  useEffect(() => {
    if (!liveReady || !trip || !userId || !bundle) return
    void saveTripSnapshot({
      tripId: trip.id,
      viewerId: userId,
      trip,
      trips: allTrips,
      members,
      items,
      ideas: storedIdeas,
      packingItems,
      gapClaims: (bundle.gapClaims ?? []).map((claim) => ({
        gapId: claim.gapId,
        userId: claim.userId,
        displayName: claim.displayName,
      })),
    }).then(setCachedSnapshot)
  }, [allTrips, bundle, items, liveReady, members, packingItems, setCachedSnapshot, storedIdeas, trip, userId])

  useEffect(() => {
    if (!useCachedTrip || !cachedSnapshot) return
    setActiveTripId(cachedSnapshot.tripId as Id<"trips">)
    setShowCreateJoin(false)
  }, [cachedSnapshot, useCachedTrip])

  useEffect(() => {
    if (currentMember?.displayName) {
      setDisplayName(currentMember.displayName)
    }
  }, [currentMember?.displayName])

  async function handleContinueWithGoogle() {
    setIsSigningInWithGoogle(true)
    setAuthMessage("")
    setErrorMessage("")
    try {
      await signIn("google", { redirectTo: oauthRedirectTo(window.location.href) })
    } catch (error) {
      clearSaveRetry(); setErrorMessage(authErrorMessage(error, "Unable to sign in with Google."))
      setIsSigningInWithGoogle(false)
    }
  }

  async function handleSendEmailCode() {
    if (!email.trim()) return

    setIsSendingEmailCode(true)
    setAuthMessage("")
    setErrorMessage("")
    try {
      await signIn("resend-otp", { email: email.trim() })
      setHasPendingCode(true)
      setAuthMessage(`Code sent to ${email.trim()}.`)
    } catch (error) {
      clearSaveRetry(); setErrorMessage(authErrorMessage(error, "Unable to send email code."))
    } finally {
      setIsSendingEmailCode(false)
    }
  }

  async function handleVerifyEmailCode() {
    if (!email.trim() || verificationCode.trim().length < 6) return

    setIsVerifyingCode(true)
    setAuthMessage("")
    setErrorMessage("")
    try {
      await signIn("resend-otp", { email: email.trim(), code: verificationCode.trim() })
      setHasPendingCode(false)
      setVerificationCode("")
      setAuthMessage("You’re signed in. Loading your trip…")
    } catch (error) {
      clearSaveRetry(); setErrorMessage(authErrorMessage(error, "Invalid or expired code."))
    } finally {
      setIsVerifyingCode(false)
    }
  }

  function handleSendMagicLink() {
    setIsSendingAuth(false)
    setAuthMessage("Magic links aren’t enabled yet — use the email code instead.")
  }

  async function applyCoverForTrip(tripId: Id<"trips">, name: string) {
    try {
      const response = await fetch("/api/covers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripName: name }),
      })
      if (!response.ok) return
      const cover = (await response.json()) as {
        imageUrl: string
        photographer: string
        sourceUrl: string
        query: string
      }
      await updateCover({
        tripId,
        coverImageUrl: cover.imageUrl,
        coverImagePhotographer: cover.photographer,
        coverImageSourceUrl: cover.sourceUrl,
        coverImageQuery: cover.query,
      })
    } catch {
      // Cover is best-effort; trip still works without it.
    }
  }

  async function handleCreateTrip() {
    if (!displayName.trim() || !tripName.trim()) return

    setIsMutating(true)
    setErrorMessage("")
    try {
      const created = await createTrip({
        name: tripName.trim(),
        startDate: tripStart,
        endDate: tripEnd,
        displayName: displayName.trim(),
      })
      const tripId = created.tripId
      setActiveTripId(tripId)
      setShowCreateJoin(false)
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LAST_TRIP_KEY, tripId)
      }
      void applyCoverForTrip(tripId, tripName.trim())
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to create trip."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleJoinTrip(inviteCode: string, nextDisplayName: string) {
    if (!inviteCode.trim() || !nextDisplayName.trim()) return

    setIsMutating(true)
    setErrorMessage("")
    try {
      const tripId = await joinTrip({
        inviteCode: inviteCode.trim().toLowerCase(),
        displayName: nextDisplayName.trim(),
      })
      setActiveTripId(tripId)
      setShowCreateJoin(false)
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LAST_TRIP_KEY, tripId)
      }
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Invite code not found."))
    } finally {
      setIsMutating(false)
    }
  }

  function clearSaveRetry() {
    failedSave.current = null
    setCanRetrySave(false)
  }

  async function handleSaveItem(
    input: TripItemInput,
    existingItem?: TripItem,
    mustHaves?: { id?: string; label: string }[],
  ) {
    if (!trip || !userId) return false
    if (writesLocked) {
      setErrorMessage("Add and edit wait until you are back online.")
      return false
    }

    setIsMutating(true)
    setErrorMessage("")
    try {
      const payload = {
        title: input.title,
        notes: input.notes,
        linkLabel: input.link?.label,
        linkUrl: input.link?.url,
        startDate: input.startDate,
        endDate: input.endDate,
        location: input.location,
        locationTo: input.locationTo,
        planType: input.planType,
        ...(input.travelMode ? { travelMode: input.travelMode } : {}),
        place: storedPlace(input.place),
        placeTo: storedPlace(input.placeTo),
        confirmation: input.confirmation ?? "",
        flightCode: input.flightCode ?? "",
        address: input.address ?? "",
        startTime: input.startTime,
        endTime: input.endTime,
        startTimeZone: input.startTimeZone,
        endTimeZone: input.endTimeZone,
        ...(input.attendeeIds !== undefined
          ? { attendeeIds: input.attendeeIds as Id<"users">[] }
          : {}),
      }
      let planId = existingItem?.id
      if (existingItem) {
        await updateItem({ itemId: existingItem.id as Id<"tripItems">, ...payload })
        setEmphasizeItemId(existingItem.id)
      } else if (placingIdea) {
        let ideaId = placingIdea.id as Id<"tripIdeas">
        if (placingIdea.derived && placingIdea.sourceItemId) {
          ideaId = await ensureIdea({
            tripId: trip.id as Id<"trips">,
            sourceItemId: placingIdea.sourceItemId as Id<"tripItems">,
          })
        }
        const placed = await placeIdea({
          ideaId,
          title: payload.title,
          notes: payload.notes,
          linkLabel: payload.linkLabel,
          linkUrl: payload.linkUrl,
          startDate: payload.startDate,
          endDate: payload.endDate,
          location: payload.location,
          locationTo: payload.locationTo,
          planType: payload.planType === "stay" || payload.planType === "flight" ? payload.planType : "place",
          ...(payload.travelMode ? { travelMode: payload.travelMode } : {}),
          place: payload.place,
          placeTo: payload.placeTo,
          startTime: payload.startTime,
          endTime: payload.endTime,
          startTimeZone: payload.startTimeZone,
          endTimeZone: payload.endTimeZone,
          confirmation: payload.confirmation,
          flightCode: payload.flightCode,
          address: payload.address,
          ...(payload.attendeeIds !== undefined ? { attendeeIds: payload.attendeeIds } : {}),
        })
        planId = placed.itemId
        setEmphasizeItemId(placed.itemId)
        setPlacingIdea(null)
        setIdeasOpen(false)
        setShareMessage(addedPlanMessage(input.attendeeIds, members))
        window.setTimeout(() => setShareMessage(""), 2000)
      } else {
        const created = await createItem({ tripId: trip.id as Id<"trips">, ...payload })
        planId = created.itemId
        setEmphasizeItemId(created.itemId)
        setShareMessage(addedPlanMessage(input.attendeeIds, members))
        window.setTimeout(() => setShareMessage(""), 2000)
      }
      if (planId && mustHaves) {
        const current = packingItems.filter((item) => item.planId === planId)
        const keep = new Set(mustHaves.flatMap((item) => (item.id ? [item.id] : [])))
        for (const item of current) {
          if (!keep.has(item.id)) await removePacking({ itemId: item.id as Id<"tripPackingItems"> })
        }
        for (const item of mustHaves) {
          const label = item.label.trim()
          if (!label || item.id) continue
          await addPacking({
            tripId: trip.id as Id<"trips">,
            label,
            planId: planId as Id<"tripItems">,
          })
        }
      }
      clearSaveRetry()
      return true
    } catch (error) {
      console.error("Couldn't save that plan.", error)
      failedSave.current = { input, existing: existingItem, mustHaves }
      setCanRetrySave(true)
      setErrorMessage("Couldn't save that plan. Try again.")
      return false
    } finally {
      setIsMutating(false)
    }
  }

  async function retrySave() {
    const pending = failedSave.current
    if (!pending) return
    await handleSaveItem(pending.input, pending.existing, pending.mustHaves)
  }

  function openGap(action: GapAction) {
    setPlacingIdea(null)
    if (action.itemId) {
      const item = items.find((entry) => entry.id === action.itemId)
      if (item) {
        openEditItem(item, "edit")
        return
      }
    }
    setEditItem(null)
    setDefaultItemDate(action.startDate)
    setInitialType(action.flow === "stay" ? "stay" : action.flow === "place" ? "place" : "flight")
    setInitialItemInput({
      title: action.title,
      startDate: action.startDate,
      endDate: action.endDate,
      location: action.location,
      locationTo: action.locationTo,
    })
    setPlanView("edit")
    setItemDialogOpen(true)
  }

  async function handleClaim(gapId: string, claimed: boolean) {
    if (!trip || !userId) return
    if (writesLocked) return
    setClaimDraft((current) => ({ ...current, [gapId]: claimed ? userId : null }))
    try {
      await setGapClaim({ tripId: trip.id as Id<"trips">, gapId, claimed })
      setClaimDraft((current) => {
        if (!(gapId in current)) return current
        const next = { ...current }
        delete next[gapId]
        return next
      })
    } catch (error) {
      setClaimDraft((current) => {
        const next = { ...current }
        delete next[gapId]
        return next
      })
      clearSaveRetry(); setErrorMessage(publicError(error, "Couldn't update who's on it."))
    }
  }

  function openCapture(kind?: CaptureKind, date?: string, text?: string) {
    if (writesLocked) {
      setErrorMessage("Add and edit wait until you are back online.")
      return
    }
    const explicit = date?.trim()
    const baseDate = explicit
      ? explicit
      : composerDate({
          selected: daySheet?.date ?? monthDay,
          visible: readDayInView(),
          tripStart: trip?.startDate,
          today,
        })
    const typed = kind ?? (text?.trim() ? guessPlanType(text) : null)
    setPlacingIdea(null)
    setEditItem(null)
    setDefaultItemDate(baseDate)
    setInitialType(typed)
    setInitialItemInput({
      title: text?.trim() ?? "",
      startDate: baseDate,
      endDate: baseDate,
    })
    setPlanView("edit")
    setItemDialogOpen(true)
  }

  function openEditItem(item: TripItem, view: "detail" | "edit" = "detail") {
    setPlacingIdea(null)
    setEditItem(item)
    setDefaultItemDate(item.startDate)
    setInitialItemInput(null)
    setInitialType(null)
    setPlanView(view)
    setItemDialogOpen(true)
  }

  async function handleDeleteItem(itemId: string) {
    if (!trip) return
    if (writesLocked) return

    setIsMutating(true)
    setErrorMessage("")
    try {
      await removeItem({ itemId: itemId as Id<"tripItems"> })
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to delete plan."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleAddPackingItem(label: string, planId?: string) {
    if (!trip) return
    if (writesLocked) return

    setIsMutating(true)
    setErrorMessage("")
    try {
      await addPacking({
        tripId: trip.id as Id<"trips">,
        label: label.trim(),
        ...(planId ? { planId: planId as Id<"tripItems"> } : {}),
      })
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to add must-have."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleAssignPacking(itemId: string, assigneeUserId: string | null) {
    if (writesLocked) return
    setIsMutating(true)
    setErrorMessage("")
    try {
      await assignPacking({
        itemId: itemId as Id<"tripPackingItems">,
        ...(assigneeUserId ? { assigneeUserId: assigneeUserId as Id<"users"> } : {}),
      })
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to update must-have."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleAddIdea(text: string, linkUrl?: string) {
    if (!trip) return
    if (writesLocked) return
    setErrorMessage("")
    try {
      await addIdea({ tripId: trip.id as Id<"trips">, text, ...(linkUrl ? { linkUrl } : {}) })
    } catch (error) {
      clearSaveRetry()
      setErrorMessage(publicError(error, "Couldn't add that idea."))
    }
  }

  async function handleToggleIdea(idea: IdeaRecord) {
    if (!trip) return
    if (writesLocked) return
    setErrorMessage("")
    try {
      const ideaId =
        idea.derived && idea.sourceItemId
          ? await ensureIdea({
              tripId: trip.id as Id<"trips">,
              sourceItemId: idea.sourceItemId as Id<"tripItems">,
            })
          : (idea.id as Id<"tripIdeas">)
      await toggleIdea({ ideaId })
    } catch (error) {
      clearSaveRetry()
      setErrorMessage(publicError(error, "Couldn't update who'd go."))
    }
  }

  function handlePlaceIdea(idea: IdeaRecord) {
    if (!trip || !userId) return
    const date =
      idea.suggestedDate ||
      defaultPlanDate({
        tripStart: trip.startDate,
        tripEnd: trip.endDate,
        plans: datedItems,
        today,
      })
    setPlacingIdea(idea)
    setEditItem(null)
    setInitialType("place")
    setDefaultItemDate(date)
    setInitialItemInput({
      title: idea.text,
      startDate: date,
      endDate: date,
      location: "",
      planType: "place",
      attendeeIds: goIdsForDay(
        idea.goUserIds,
        userId,
        members.map((member) => member.userId),
      ),
      ...(idea.linkUrl ? { link: { label: "Link", url: idea.linkUrl } } : {}),
    })
    skipIdeasFocus.current = true
    setIdeasOpen(false)
    setItemDialogOpen(true)
  }

  async function handleTogglePackingItem(item: { id: string }, nextChecked: boolean) {
    if (writesLocked) return
    setIsMutating(true)
    setErrorMessage("")
    try {
      await togglePacking({ itemId: item.id as Id<"tripPackingItems">, isChecked: nextChecked })
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to update must-have."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleRefreshCover() {
    if (!trip || currentMember?.role !== "owner") return
    setIsRefreshingCover(true)
    setErrorMessage("")
    try {
      const response = await fetch("/api/covers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripName: trip.name }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(data?.error ?? "Unable to refresh cover.")
      }
      const cover = (await response.json()) as {
        imageUrl: string
        photographer: string
        sourceUrl: string
        query: string
      }
      await updateCover({
        tripId: trip.id as Id<"trips">,
        coverImageUrl: cover.imageUrl,
        coverImagePhotographer: cover.photographer,
        coverImageSourceUrl: cover.sourceUrl,
        coverImageQuery: cover.query,
      })
      setShareMessage("Cover updated.")
      window.setTimeout(() => setShareMessage(""), 2000)
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to refresh cover."))
    } finally {
      setIsRefreshingCover(false)
    }
  }

  async function handleSaveTripDetails() {
    if (!trip || currentMember?.role !== "owner" || !tripName.trim() || !tripStart || !tripEnd) return

    setIsMutating(true)
    setErrorMessage("")
    try {
      await updateTrip({
        tripId: trip.id as Id<"trips">,
        name: tripName.trim(),
        startDate: tripStart,
        endDate: tripEnd,
      })
      setIsEditingTripDetails(false)
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to update trip."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleConfirmProposal(proposalId: string) {
    const name = (displayName.trim() || currentMember?.displayName || guessDisplayName(me)).trim()
    setIsMutating(true)
    setErrorMessage("")
    try {
      const result = await confirmProposal({
        proposalId: proposalId as Id<"proposals">,
        ...(name ? { displayName: name } : {}),
      })
      if (result.status === "confirmed" && result.target === "trip" && result.op === "add" && result.tripId) {
        const tripId = String(result.tripId) as Id<"trips">
        setActiveTripId(tripId)
        setShowCreateJoin(false)
        if (typeof window !== "undefined") {
          window.localStorage.setItem(LAST_TRIP_KEY, tripId)
        }
      }
      setShareMessage("Confirmed.")
      window.requestAnimationFrame(() => revealProposalNotice())
      window.setTimeout(() => setShareMessage(""), 2000)
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to confirm."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleRejectProposal(proposalId: string) {
    setIsMutating(true)
    setErrorMessage("")
    try {
      await rejectProposal({ proposalId: proposalId as Id<"proposals"> })
      setShareMessage("Dismissed.")
      window.requestAnimationFrame(() => revealProposalNotice())
      window.setTimeout(() => setShareMessage(""), 2000)
    } catch (error) {
      clearSaveRetry(); setErrorMessage(publicError(error, "Unable to dismiss."))
    } finally {
      setIsMutating(false)
    }
  }

  async function handleSignOut() {
    await clearTripSnapshots()
    setCachedSnapshot(null)
    await signOut()
    setActiveTripId(null)
    setShowCreateJoin(false)
    setAutoJoinAttempted(false)
    setErrorMessage("")
    setAuthMessage("")
  }

  function handleSwitchTrip(nextTripId: string) {
    setActiveTripId(nextTripId as Id<"trips">)
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LAST_TRIP_KEY, nextTripId)
    }
  }

  const pendingRows: ProposalCardModel[] = (pendingQuery ?? []).map((row) => ({
    proposalId: row.proposalId,
    tripId: row.tripId,
    itemId: row.itemId,
    kind: row.kind,
    summary: row.summary,
    glanceUrl: row.glanceUrl,
    proposedByName: row.proposedByName,
    pendingForName: row.pendingForName,
    canConfirm: row.canConfirm,
    canDismiss: row.canDismiss,
    viewer: row.viewer,
    diffs: row.diffs,
    host: row.host,
    listDate: row.listDate,
  }))
  const tripProposals = pendingRows.filter((row) => row.tripId && row.tripId === activeTripId && row.listDate)
  const inlineProposalIds = tripProposals.map((row) => row.proposalId)
  useProposalLand(proposalId, Boolean(proposalId && pendingQuery && (trip || showCreateJoin || !activeTripId)))

  const confirmQueue = (
    <ConfirmQueue
      rows={pendingRows}
      highlightedId={proposalId}
      inlineIds={inlineProposalIds}
      onConfirm={(id) => void handleConfirmProposal(id)}
      onDismiss={(id) => void handleRejectProposal(id)}
    />
  )

  if (!cacheReady && browserOffline) {
    return <LoadingJourney label="Checking sign-in" />
  }

  if (authLoading && !useCachedTrip) {
    return <LoadingJourney label="Checking sign-in" />
  }

  if (!isAuthenticated && !useCachedTrip) {
    return (
      <LoginScreen
        email={email}
        verificationCode={verificationCode}
        joinInput={joinInput}
        isSendingAuth={isSendingAuth}
        isSendingEmailCode={isSendingEmailCode}
        isVerifyingCode={isVerifyingCode}
        isSigningInWithGoogle={isSigningInWithGoogle}
        hasPendingCode={hasPendingCode}
        authMessage={authMessage}
        errorMessage={errorMessage}
        onEmailChange={setEmail}
        onVerificationCodeChange={setVerificationCode}
        onJoinInputChange={(value) => setJoinInput(value.toLowerCase())}
        onSendEmailCode={() => void handleSendEmailCode()}
        onSendMagicLink={handleSendMagicLink}
        onVerifyEmailCode={() => void handleVerifyEmailCode()}
        onContinueWithGoogle={() => void handleContinueWithGoogle()}
        emailAuthEnabled={false}
        notice={start === "create" ? "Sign in to start the trip." : undefined}
      />
    )
  }

  if ((me === undefined || access === undefined) && !useCachedTrip) {
    return <LoadingJourney label="Loading your trips" detail="Opening your calendar" />
  }

  if (!useCachedTrip && access?.required && !access.granted && me) {
    return (
      <PaywallScreen
        userId={me._id}
        paymentLink={access.paymentUrl}
        onAccessGranted={() => window.location.reload()}
      />
    )
  }

  if (tripsQuery === undefined && !useCachedTrip) {
    return <LoadingJourney />
  }

  if (browserOffline && cacheReady && !cachedSnapshot && !liveReady) {
    return (
      <PageShell className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
        <p className="max-w-md text-center text-base font-medium text-foreground">You are offline.</p>
        <p className="max-w-md text-center text-sm leading-6 text-muted-foreground">
          Open this trip once while online to save it for the plane.
        </p>
      </PageShell>
    )
  }

  // Wait for trip selection effect before showing create/join flash
  if (!useCachedTrip && tripsQuery && tripsQuery.length > 0 && !activeTripId && !showCreateJoin) {
    return <LoadingJourney />
  }

  if (!useCachedTrip && (showCreateJoin || !activeTripId)) {
    return (
      <CreateJoinScreen
        mode={createJoinMode}
        onModeChange={setCreateJoinMode}
        displayName={displayName}
        onDisplayNameChange={setDisplayName}
        tripName={tripName}
        onTripNameChange={setTripName}
        tripStart={tripStart}
        onTripStartChange={setTripStart}
        tripEnd={tripEnd}
        onTripEndChange={setTripEnd}
        joinInput={joinInput}
        onJoinInputChange={setJoinInput}
        isMutating={isMutating}
        errorMessage={errorMessage}
        hasTrips={allTrips.length > 0}
        onCreate={() => void handleCreateTrip()}
        onJoin={() => void handleJoinTrip(joinInput, displayName)}
        onBackToTrips={
          allTrips.length > 0
            ? () => {
                setShowCreateJoin(false)
                setErrorMessage("")
              }
            : undefined
        }
        onSignOut={() => void handleSignOut()}
        notice={confirmQueue}
      />
    )
  }

  if ((bundle === undefined || !trip) && !useCachedTrip) {
    return <LoadingJourney />
  }

  if (!trip) {
    return <LoadingJourney />
  }

  if (bundle === null && !useCachedTrip) {
    return (
      <PageShell className="flex min-h-dvh flex-col items-center justify-center gap-4">
        <p className="text-sm text-muted-foreground">You don’t have access to this trip.</p>
        <Button
          onClick={() => {
            setActiveTripId(null)
            setShowCreateJoin(true)
          }}
        >
          Choose another trip
        </Button>
      </PageShell>
    )
  }

  const dayCount = tripDayCount(trip.startDate, trip.endDate)
  const coverMeta = [
    formatTripDateRange(trip.startDate, trip.endDate),
    `${dayCount} day${dayCount === 1 ? "" : "s"}`,
    travelerLabel(members, userId),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ")
  const memberIds = members.map((member) => member.userId)
  const knownPerson = personId && members.some((member) => member.userId === personId) ? personId : null
  const scope = planScope(audience, knownPerson, userId)
  const activePerson = scope.kind === "person" ? members.find((member) => member.userId === scope.userId) ?? null : null
  const visibleItems =
    scope.kind === "person" && activePerson
      ? filterItems(datedItems, activePerson.userId, memberIds)
      : plansForAudience(datedItems, scope.kind === "everyone" ? "everyone" : "mine", userId, memberIds)
  const hiddenCount = scope.kind === "mine" ? hiddenFromViewer(datedItems, userId, memberIds) : 0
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
  function choosePerson(nextUserId: string) {
    commit(chooseFace(scope, nextUserId, userId))
  }

  return (
    <>
      <TripWorkspace
        mode={storyMode}
        preserveScroll={preserveScroll}
        tripName={trip.name}
        meta={coverMeta}
        coverImageUrl={trip.coverImageUrl}
        onOpenTrips={() => setTripsOpen(true)}
        tripsOpen={tripsOpen}
        toolbar={(options) => (
                    <StoryChrome
                      compact={options?.compact}
                      mode={storyMode}
                      onModeChange={(next) => {
                        setPreserveScroll(false)
                        setLand(null)
                        setStoryMode(next)
                      }}
                      onInvite={() => setShareOpen(true)}
                      travelers={members}
                      currentUserId={userId}
                      onOpenMembers={() => setShareOpen(true)}
                      selectedUserId={selectedUser(scope, userId)}
                      onSelectPerson={choosePerson}
                      audience={scopeAudience(scope)}
                      onAudience={(next) => commit({ kind: next })}
                      tools={
                        <>
                          <IdeasLink ref={setIdeasLink} count={ideaList.length} onClick={() => setIdeasOpen(true)} />
                          <MustHaveLink left={packLeft(packingItems)} onClick={() => setPeek("must")} />
                        </>
                      }
                      menu={
                      <DropdownMenu>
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
                          <DropdownMenuItem
                            onSelect={() => {
                              setCalendarError("")
                              setCalendarOpen(true)
                              if (!trip) return
                              void ensureCalendar({ tripId: trip.id as Id<"trips"> })
                                .then((result) => setCalendarToken(result.token))
                                .catch((error: unknown) => {
                                  setCalendarError(publicError(error, "Couldn't make a calendar link."))
                                })
                            }}
                          >
                            <Calendar className="h-4 w-4" />
                            Add to calendar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              setAgentsError("")
                              setAgentsOpen(true)
                            }}
                          >
                            <Bot className="h-4 w-4" />
                            Agents
                          </DropdownMenuItem>
                          <ThemePackPickerMenuItems
                            tripId={trip.id as Id<"trips">}
                            themePack={trip.themePack}
                            onError={(message) => {
                              clearSaveRetry()
                              setErrorMessage(publicError(new Error(message), "Could not set the theme."))
                            }}
                          />
                          {currentMember?.role === "owner" ? (
                            <DropdownMenuItem onSelect={() => setIsEditingTripDetails(true)}>
                              <Pencil className="h-4 w-4" />
                              Edit trip
                            </DropdownMenuItem>
                          ) : null}
                          {currentMember?.role === "owner" ? (
                            <DropdownMenuItem onSelect={() => void handleRefreshCover()} disabled={isRefreshingCover}>
                              {isRefreshingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                              Refresh cover
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuSeparator />
                          <TemperatureMenuItems units={weather.units} onChange={weather.choose} />
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => void handleSignOut()}>
                            <LogOut className="h-4 w-4" />
                            Sign out
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      }
                    />
        )}
        banners={
          <>
            {writesLocked && cachedSnapshot ? <OfflineBanner savedAt={cachedSnapshot.savedAt} /> : null}
            {shareMessage ? <StatusBanner tone="success">{shareMessage}</StatusBanner> : null}
            {errorMessage && canRetrySave ? (
              <SaveErrorBanner onRetry={() => void retrySave()} pending={isMutating} />
            ) : errorMessage ? (
              <StatusBanner tone="error">{errorMessage}</StatusBanner>
            ) : null}
          </>
        }
        composer={<AddTripButton onAdd={() => openCapture()} disabled={writesLocked} />}
      >
        {confirmQueue}
        <OthersCount count={scope.kind === "mine" ? hiddenCount : 0} onShow={showEveryone} />
        {activePerson ? (
          <PersonFilter
            name={firstName(activePerson.displayName)}
            count={visibleItems.length}
            total={datedItems.length}
            onClear={showEveryone}
          />
        ) : null}
        {storyMode === "month" ? (
          <TripMonthView
            items={visibleItems}
            tripStart={trip.startDate}
            tripEnd={trip.endDate}
            today={today}
            onEditItem={openEditItem}
            onAddItem={(date) => openCapture(undefined, date)}
            selectedDate={daySheet?.date ?? monthDay}
            onSelectDate={(date, planId) => {
              if (window.matchMedia("(max-width: 767px)").matches) {
                setMonthDay(date)
                return
              }
              setDaySheet({ date, planId: planId ?? null })
            }}
            weather={weather}
            members={members}
            viewerId={userId}
            markOthers={scope.kind === "everyone"}
          />
        ) : (
          <TripListBody
            className="trip-list__story"
            land={land}
            forceAll={Boolean(proposalId)}
            nightItems={datedItems}
            proposals={tripProposals}
            highlightedProposalId={proposalId ?? null}
            onConfirmProposal={(id) => void handleConfirmProposal(id)}
            onDismissProposal={(id) => void handleRejectProposal(id)}
            markOthers={scope.kind === "everyone"}
            home={
              homeModel ? (
                <TripHome
                  className="trip-list__rail"
                  model={{
                    ...homeModel,
                    upcoming: noteOthers(
                      homeModel.upcoming.filter((item) => visibleItems.some((plan) => plan.id === item.id)),
                      datedItems,
                      members,
                      userId,
                      scope.kind === "everyone",
                    ),
                  }}
                  plans={datedItems}
                  members={members}
                  claims={homeClaims}
                  currentUserId={userId}
                  onClaim={(gapId, claimed) => {
                    if (writesLocked) return
                    void handleClaim(gapId, claimed)
                  }}
                  onAction={openGap}
                  onOpenItem={(id) => {
                    const item = items.find((entry) => entry.id === id)
                    if (item) openEditItem(item)
                  }}
                  weather={weather}
                />
              ) : null
            }
            items={visibleItems}
            filterName={activePerson ? firstName(activePerson.displayName) : undefined}
            today={today}
            tripStart={trip.startDate}
            tripEnd={trip.endDate}
            dayNumber={dayIndexInTrip(today, trip.startDate)}
            currentUserId={userId}
            members={members}
            emphasizeItemId={emphasizeItemId}
            mustHaves={packingItems}
            onEditItem={openEditItem}
            onStartFlight={() => openCapture("flight")}
            onStartStay={() => openCapture("stay")}
            onStartPlace={() => openCapture("place")}
            onInvite={() => setShareOpen(true)}
            weather={weather}
          />
        )}
      </TripWorkspace>

      <MustHaveSheet
        open={peek === "must"}
        onOpenChange={(open) => setPeek(open ? "must" : null)}
        items={packingItems}
        plans={datedItems.map((item) => ({
          id: item.id,
          title: item.title,
          startDate: item.startDate,
          endDate: item.endDate,
        }))}
        members={members}
        currentUserId={userId ?? ""}
        onAdd={(label) => void handleAddPackingItem(label)}
        onToggle={(item) => void handleTogglePackingItem(item, !item.isChecked)}
        onAssign={(item, userId) => void handleAssignPacking(item.id, userId)}
      />

      <IdeasSheet
        open={ideasOpen}
        onOpenChange={setIdeasOpen}
        ideas={ideaList}
        members={members}
        currentUserId={userId ?? ""}
        onAdd={(text, linkUrl) => void handleAddIdea(text, linkUrl)}
        onToggle={(idea) => void handleToggleIdea(idea)}
        onPlace={handlePlaceIdea}
        returnFocusRef={ideasLinkRef}
        skipReturnFocusRef={skipIdeasFocus}
      />

      <TripsSheet
        open={tripsOpen}
        onOpenChange={setTripsOpen}
        trips={allTrips}
        activeTripId={trip.id}
        onSelectTrip={handleSwitchTrip}
        onCreateTrip={() => {
          setCreateJoinMode("create")
          setShowCreateJoin(true)
        }}
        onJoinTrip={() => {
          setCreateJoinMode("join")
          setShowCreateJoin(true)
        }}
      />

      <DaySheet
        open={daySheet !== null}
        date={daySheet?.date ?? trip.startDate}
        planId={daySheet?.planId}
        items={visibleItems}
        tripStart={trip.startDate}
        tripEnd={trip.endDate}
        members={members}
        mustHaves={packingItems}
        weather={weather}
        viewerId={userId}
        markOthers={scope.kind === "everyone"}
        othersOnDay={
          daySheet && scope.kind === "mine"
            ? hiddenFromViewer(itemsOnDay(datedItems, daySheet.date), userId, memberIds)
            : 0
        }
        onShowEveryone={showEveryone}
        onOpenChange={(open) => {
          if (!open) setDaySheet(null)
        }}
        onSelectDate={(date) => setDaySheet({ date, planId: null })}
        onOpenPlan={openEditItem}
        onAdd={(date) => openCapture(undefined, date)}
      />

      <ItemDialog
        open={itemDialogOpen}
        onOpenChange={(open) => {
          setItemDialogOpen(open)
          if (!open) setPlacingIdea(null)
        }}
        defaultDate={defaultItemDate}
        editItem={editItem}
        initialInput={initialItemInput}
        initialType={initialType}
        initialView={planView}
        placeHint={tripPlaceHint(trip.name)}
        units={weather.units}
        currentUserName={currentMember?.displayName ?? guessDisplayName(me)}
        members={members}
        isSaving={isMutating}
        isDeleting={isMutating}
        readOnly={writesLocked}
        mustHaves={
          editItem
            ? packingItems
                .filter((item) => item.planId === editItem.id)
                .map((item) => ({ id: item.id, label: item.label }))
            : []
        }
        onSave={async (input, existing, mustHaves) => {
          const saved = await handleSaveItem(input, existing, mustHaves)
          if (!saved) return
          setItemDialogOpen(false)
        }}
        onDelete={async (itemId) => {
          await handleDeleteItem(itemId)
          setItemDialogOpen(false)
        }}
      />

      <AddToCalendarSheet
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        tripName={trip.name}
        token={calendarToken}
        error={calendarError}
        onReset={async () => {
          const result = await resetCalendar({ tripId: trip.id as Id<"trips"> })
          setCalendarToken(result.token)
        }}
      />

      <AgentsSheet
        open={agentsOpen}
        onOpenChange={(next) => {
          setAgentsOpen(next)
          if (!next) {
            setMintedGrant(null)
            setAgentsError("")
          }
        }}
        tripId={trip.id}
        tripName={trip.name}
        grants={(grantsQuery ?? []).map(
          (grant): AgentGrantView => ({
            id: grant.id,
            name: grant.name,
            keyPrefix: grant.keyPrefix,
            scopes: grant.scopes,
            confirmEnabled: grant.confirmEnabled,
            createdAt: grant.createdAt,
            ...(grant.revokedAt !== undefined ? { revokedAt: grant.revokedAt } : {}),
          }),
        )}
        minted={mintedGrant}
        canManage={currentMember?.role === "owner" || currentMember?.role === "partner"}
        busy={agentsBusy || grantsQuery === undefined}
        error={agentsError}
        onCreate={async (name) => {
          if (writesLocked) {
            setAgentsError("Add waits until you are back online.")
            return
          }
          setAgentsBusy(true)
          setAgentsError("")
          try {
            const created = await createGrant({ tripId: trip.id as Id<"trips">, name })
            setMintedGrant({
              id: created.id,
              name: created.name,
              keyPrefix: created.keyPrefix,
              scopes: created.scopes,
              confirmEnabled: created.confirmEnabled,
              createdAt: created.createdAt,
              token: created.token,
            })
          } catch (error: unknown) {
            setAgentsError(publicError(error, "Couldn't add that agent."))
          } finally {
            setAgentsBusy(false)
          }
        }}
        onSetConfirm={async (grantId, confirm) => {
          if (writesLocked) {
            setAgentsError("Add waits until you are back online.")
            return
          }
          setAgentsError("")
          try {
            await setGrantConfirm({
              tripId: trip.id as Id<"trips">,
              grantId: grantId as Id<"agentGrants">,
              confirm,
            })
          } catch (error: unknown) {
            setAgentsError(publicError(error, "Couldn't update confirm."))
          }
        }}
        onRevoke={async (grantId) => {
          if (writesLocked) {
            setAgentsError("Add waits until you are back online.")
            return
          }
          setAgentsError("")
          try {
            await revokeGrant({
              tripId: trip.id as Id<"trips">,
              grantId: grantId as Id<"agentGrants">,
            })
          } catch (error: unknown) {
            setAgentsError(publicError(error, "Couldn't revoke that agent."))
          }
        }}
      />

      <ShareTripDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        tripName={trip.name}
        inviteCode={trip.inviteCode}
        inviteUrl={typeof window !== "undefined" ? `${window.location.origin}/?join=${trip.inviteCode}` : `/?join=${trip.inviteCode}`}
        members={members}
        currentUserId={userId}
        canManageReadOnly={canManageReadOnly}
        readOnlyToken={shareLink?.token ?? null}
        readOnlyBusy={shareLinkBusy || writesLocked}
        onEnableReadOnly={async () => {
          if (!trip || writesLocked) return
          setShareLinkBusy(true)
          try {
            await enableShareLink({ tripId: trip.id as Id<"trips"> })
          } finally {
            setShareLinkBusy(false)
          }
        }}
        onRevokeReadOnly={async () => {
          if (!trip || writesLocked) return
          setShareLinkBusy(true)
          try {
            await revokeShareLink({ tripId: trip.id as Id<"trips"> })
          } finally {
            setShareLinkBusy(false)
          }
        }}
        onRotateReadOnly={async () => {
          if (!trip || writesLocked) return
          setShareLinkBusy(true)
          try {
            await rotateShareLink({ tripId: trip.id as Id<"trips"> })
          } finally {
            setShareLinkBusy(false)
          }
        }}
      />

      <EditTripDialog
        open={isEditingTripDetails}
        onOpenChange={setIsEditingTripDetails}
        tripName={tripName}
        onTripNameChange={setTripName}
        tripStart={tripStart}
        onTripStartChange={(value) => {
          setTripStart(value)
          if (!tripEnd || value > tripEnd) {
            setTripEnd(value)
          }
        }}
        tripEnd={tripEnd}
        onTripEndChange={setTripEnd}
        onCancel={() => {
          setTripName(trip.name)
          setTripStart(trip.startDate)
          setTripEnd(trip.endDate)
          setIsEditingTripDetails(false)
        }}
        onSave={() => void handleSaveTripDetails()}
        saveDisabled={
          !tripName.trim() ||
          !tripStart ||
          !tripEnd ||
          (tripName.trim() === trip.name && tripStart === trip.startDate && tripEnd === trip.endDate)
        }
        isSaving={isMutating}
      />
    </>
  )
}
