"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react"
import { BedDouble, ExternalLink, Lightbulb, Link as LinkIcon, MapPin, Trash2 } from "lucide-react"

import { Avatar } from "@/components/avatar"
import { AttendeeToggles, type AttendeeMember } from "@/components/attendee-faces"
import { PlaceField, PlacePopoverProvider } from "@/components/place-field"
import { DraftWeather, useWeatherUnits } from "@/components/weather-chip"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { resolveAttendance } from "@/lib/attendees"
import { formatPlanSpan } from "@/lib/format-dates"
import { displayLink, linkify } from "@/lib/links"
import { formatClock } from "@/lib/plan-when"
import { inferPlanKind, shownLabel, shownMode } from "@/lib/trip-kind"
import { TIME_ZONE_CHOICES, airportTimeZone, timeZoneLabel } from "@/lib/calendar/airports"
import {
  buildPlan,
  draftErrors,
  draftTitle,
  fieldsFromItem,
  fieldsFromNew,
  flightWhen,
  guessPlanType,
  headingFor,
  seedPlanType,
  saveLabel,
  stayPlaceholder,
  type PlanDraft,
} from "@/lib/plan-form"
import type { MustDraft } from "@/lib/packing"
import { suggestMustHaves } from "@/lib/packing"
import { draftFromPaste, parsePastePlan, type ParsedPastePlan } from "@/lib/paste-plan"
import type { GeoPlace, PlanType, TravelMode } from "@/lib/plan-types"
import { modeKeepsArriveDay, TRAVEL_MODES } from "@/lib/travel-mode"
import { TravelMark, travelIcon } from "@/components/travel-mark"
import { TravelRouteArc } from "@/components/travel-route-arc"
import { TripMiniMap } from "@/components/trip-mini-map"
import type { TripItem, TripItemInput } from "@/lib/kanban-store"
import type { WeatherUnits } from "@/lib/weather"

const SAVE_ARM_MS = 400

const TYPES: { id: PlanType; label: string }[] = [
  { id: "stay", label: "Stay" },
  { id: "flight", label: "Travel" },
  { id: "place", label: "Activity" },
]

interface ItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultDate: string | null
  editItem: TripItem | null
  initialInput?: Partial<TripItemInput> | null
  initialType?: PlanType | null
  placeHint?: string
  units?: WeatherUnits
  currentUserName?: string
  members?: AttendeeMember[]
  isSaving?: boolean
  isDeleting?: boolean
  mustHaves?: readonly MustDraft[]
  initialView?: "detail" | "edit"
  readOnly?: boolean
  onSave: (input: TripItemInput, existingItem?: TripItem, mustHaves?: MustDraft[]) => Promise<void> | void
  onDelete: (itemId: string) => Promise<void> | void
}

export function ItemDialog({
  open,
  onOpenChange,
  defaultDate,
  editItem,
  initialInput,
  initialType = null,
  placeHint = "",
  units,
  currentUserName,
  members = [],
  isSaving = false,
  isDeleting = false,
  mustHaves = [],
  initialView = "edit",
  readOnly = false,
  onSave,
  onDelete,
}: ItemDialogProps) {
  const fallbackDate = defaultDate || new Date().toISOString().slice(0, 10)
  const [draft, setDraft] = useState<PlanDraft>(() => fieldsFromNew("place", null, fallbackDate))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showLink, setShowLink] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [showZones, setShowZones] = useState(false)
  const [attendeeIds, setAttendeeIds] = useState<string[] | undefined>(undefined)
  const errorSummary = useId()
  const returnFocus = useRef<HTMLElement | null>(null)
  const captureRef = useRef<HTMLInputElement>(null)
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const [capture, setCapture] = useState("")
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState("")
  const [typeLocked, setTypeLocked] = useState(false)
  const [haves, setHaves] = useState<MustDraft[]>([])
  const [haveText, setHaveText] = useState("")
  const [view, setView] = useState<"detail" | "edit" | "delete">(initialView)
  const [saveReady, setSaveReady] = useState(() => !editItem || initialView !== "edit")
  const phaseKey = `${open ? "open" : "closed"}:${editItem?.id ?? ""}:${initialView}`
  const [phase, setPhase] = useState(phaseKey)
  if (phase !== phaseKey) {
    setPhase(phaseKey)
    setView(editItem && initialView === "detail" ? "detail" : "edit")
  }
  const editId = editItem?.id
  const armKey = `${open ? "open" : "closed"}:${editId ?? ""}:${view}`
  const [armed, setArmed] = useState(armKey)
  if (armed !== armKey) {
    setArmed(armKey)
    setSaveReady(!(open && view === "edit" && editId))
  }
  useEffect(() => {
    if (saveReady || !open || view !== "edit" || !editId) return
    const timer = window.setTimeout(() => setSaveReady(true), SAVE_ARM_MS)
    return () => window.clearTimeout(timer)
  }, [saveReady, open, view, editId])

  const mustSeed = mustHaves.map((item) => `${item.id ?? ""}\t${item.label}`).join("\n")
  const { units: weatherUnits } = useWeatherUnits(units)
  const hint = stayPlaceholder(placeHint)

  useLayoutEffect(() => {
    if (!open) return
    const current = document.activeElement
    if (current instanceof HTMLElement && !current.closest("[data-plan-dialog]")) {
      returnFocus.current = current
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const next = editItem
      ? fieldsFromItem(editItem)
      : fieldsFromNew(initialType ?? seedPlanType(initialInput), initialInput ?? null, fallbackDate)
    setDraft(next)
    setCapture(editItem ? "" : (initialInput?.title ?? ""))
    setPasteOpen(false)
    setPasteText("")
    setTypeLocked(Boolean(editItem) || initialType != null)
    setErrors({})
    setShowLink(Boolean(next.linkUrl))
    setShowDetails(Boolean(next.notes || next.address || next.confirmation || next.linkUrl))
    setShowZones(false)
    setAttendeeIds(editItem?.attendeeIds ?? initialInput?.attendeeIds)
    setHaves(
      mustSeed
        ? mustSeed.split("\n").map((row) => {
            const tab = row.indexOf("\t")
            const id = row.slice(0, tab)
            const label = row.slice(tab + 1)
            return id ? { id, label } : { label }
          })
        : [],
    )
    setHaveText("")
  }, [editItem, fallbackDate, initialInput, initialType, mustSeed, open])

  function patch(partial: Partial<PlanDraft>) {
    setDraft((current) => ({ ...current, ...partial }))
  }

  function applyCapture(text: string, type: PlanType, current: PlanDraft): PlanDraft {
    const next = fieldsFromNew(
      type,
      {
        title: text,
        startDate: current.startDate,
        endDate: current.endDate,
        planType: type,
      },
      current.startDate || fallbackDate,
    )
    return { ...next, startDate: current.startDate, endDate: current.endDate }
  }

  function onCaptureChange(text: string) {
    setCapture(text)
    setDraft((current) => {
      const type = typeLocked ? current.type : guessPlanType(text)
      if (!text.trim()) return applyCapture("", typeLocked ? current.type : "place", current)
      return applyCapture(text, type, current)
    })
  }

  function chooseType(type: PlanType) {
    setTypeLocked(true)
    setDraft((current) => (capture.trim() ? applyCapture(capture, type, current) : { ...current, type }))
  }

  function openPaste() {
    setPasteOpen(true)
    window.requestAnimationFrame(() => pasteRef.current?.focus())
  }

  function closePaste() {
    setPasteOpen(false)
    window.requestAnimationFrame(() => captureRef.current?.focus())
  }

  function fillFromPaste() {
    const parsed = parsePastePlan(pasteText)
    if (parsed.confidence === "none") return
    const next = draftFromPaste(parsed, draft)
    setDraft(next)
    setTypeLocked(true)
    setCapture("")
    setShowLink(Boolean(next.linkUrl))
    setShowDetails(Boolean(next.confirmation || next.notes || next.address || next.linkUrl))
    setShowZones(false)
    setPasteOpen(false)
    setErrors({})
  }

  function dismiss() {
    if (view === "delete") {
      setView("edit")
      return
    }
    if (editItem) {
      setView("detail")
      return
    }
    onOpenChange(false)
  }

  function onTypeKey(event: KeyboardEvent<HTMLButtonElement>) {
    const current = event.currentTarget.id.replace("plan-type-", "")
    const index = TYPES.findIndex((type) => type.id === current)
    let next = index
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % TYPES.length
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + TYPES.length) % TYPES.length
    else return
    event.preventDefault()
    const type = TYPES[next]?.id
    if (!type) return
    chooseType(type)
    document.getElementById(`plan-type-${type}`)?.focus()
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (pasteOpen || isSaving || (editItem && !saveReady)) return
    const found = draftErrors(draft)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      if (found.address || found.linkUrl) setShowDetails(true)
      window.requestAnimationFrame(() => document.getElementById(controlId(first))?.focus())
      return
    }
    const input = buildPlan(draft, fallbackDate)
    if (!input) return
    const memberIds = members.map((member) => member.userId)
    const attendance = resolveAttendance(attendeeIds, memberIds)
    try {
      await onSave(
        {
          ...input,
          ...(members.length > 0 ? { attendeeIds: attendance.everyone ? [] : attendance.includedIds } : {}),
        },
        editItem ?? undefined,
        haves,
      )
      onOpenChange(false)
    } catch {
      setErrors({ form: "Couldn't save that plan. Try again." })
    }
  }

  const titlePreview = draftTitle(draft)
  const described = (key: string, id: string) => (errors[key] ? `${id}-error` : undefined)
  const editing = Boolean(editItem)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-plan-dialog=""
        className="plan-sheet top-auto right-0 bottom-0 left-0 flex min-h-0 w-full min-w-0 max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-xl border-border bg-card p-0 sm:rounded-xl"
        onCloseAutoFocus={(event) => {
          const target = returnFocus.current
          if (!target) return
          event.preventDefault()
          target.focus()
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (editItem) {
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
            return
          }
          captureRef.current?.focus()
        }}
      >
        {(view === "detail" || readOnly) && editItem ? (
          <PlanDetail item={editItem} members={members} readOnly={readOnly} onEdit={() => setView("edit")} />
        ) : readOnly ? null : (
        <PlacePopoverProvider>
        <form onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <DialogHeader className="plan-sheet__head shrink-0 justify-center gap-0 border-b border-border px-3 py-2">
            <DialogTitle className="text-base font-semibold leading-none tracking-tight text-foreground">
              {pasteOpen ? "Paste confirmation" : headingFor(draft.type, editing, draft.mode)}
            </DialogTitle>
            {editing && editItem?.authorName ? (
              <p className="mt-1 text-sm leading-tight text-foreground">Added by {editItem.authorName}</p>
            ) : null}
          </DialogHeader>
          <div data-plan-body="" className="plan-sheet__body flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2">
            {pasteOpen ? (
              <PastePane
                pasteRef={pasteRef}
                text={pasteText}
                parsed={parsePastePlan(pasteText)}
                onText={setPasteText}
              />
            ) : (
            <>
            {editing ? null : (
              <input
                ref={captureRef}
                id="plan-capture"
                className="h-11 min-h-11 w-full min-w-0 shrink-0 rounded-md border border-foreground bg-background px-3 text-base font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Add to the trip…"
                placeholder="Add to the trip…"
                value={capture}
                autoComplete="off"
                onChange={(event) => onCaptureChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault()
                }}
              />
            )}
            {editing ? null : (
            <div role="radiogroup" aria-label="Plan type" className="flex shrink-0 flex-wrap gap-1.5">
              {TYPES.map((type) => {
                const selected = draft.type === type.id
                return (
                  <button
                    key={type.id}
                    id={`plan-type-${type.id}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => chooseType(type.id)}
                    onKeyDown={onTypeKey}
                    className={`h-auto min-h-11 min-w-0 max-w-full flex-1 basis-0 rounded-md border border-foreground px-2 text-sm font-semibold leading-tight whitespace-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected ? "bg-foreground text-background" : "bg-background text-foreground"
                    }`}
                  >
                    {type.label}
                  </button>
                )
              })}
            </div>
            )}
            {editing ? null : (
              <button
                type="button"
                onClick={openPaste}
                className="inline-flex h-11 min-h-11 w-full min-w-0 items-center justify-center rounded-md border border-foreground bg-background px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Paste confirmation
              </button>
            )}
            <div
              id={errorSummary}
              aria-live="polite"
              className={Object.keys(errors).length > 0 ? "text-sm font-medium text-destructive" : "sr-only"}
            >
              {Object.values(errors).join(" ")}
            </div>

            {draft.type === "flight" ? (
              <ModePicker
                mode={draft.mode}
                onChange={(mode) => {
                  setShowZones(false)
                  patch({
                    mode,
                    ...(modeKeepsArriveDay(mode) ? {} : { endDate: draft.startDate || draft.endDate }),
                  })
                }}
              />
            ) : null}

            <SmoothFields watch={`${draft.type}:${draft.mode}`}>
            {draft.type === "stay" ? (
              <>
                <PlaceField
                  id="plan-location"
                  label="Where are you staying?"
                  value={draft.where}
                  placeholder={hint}
                  invalid={Boolean(errors.where)}
                  describedBy={described("where", "plan-location")}
                  bias={placeHint}
                  selected={draft.wherePlace}
                  onText={(where) => patch({ where, wherePlace: placeStillMatches(where, draft.wherePlace) })}
                  onPlace={(place) => patch({ where: place.label || place.name, wherePlace: place })}
                />
                <FieldError id="plan-location-error" message={errors.where} />
                <TitleField
                  value={draft.customTitle}
                  placeholder={titlePreview || "Title"}
                  onChange={(customTitle) => patch({ customTitle, titleEdited: true })}
                />
              </>
            ) : null}

            {draft.type === "flight" ? (
              <>
                <div className="plan-pair grid min-w-0 grid-cols-1 gap-2">
                  <PlaceField
                    id="plan-location"
                    label="From"
                    value={draft.from}
                    placeholder={draft.mode === "flight" ? "City or airport" : modeKeepsArriveDay(draft.mode) ? "Station or city" : "Place or address"}
                    flight={draft.mode === "flight"}
                    invalid={Boolean(errors.from)}
                    describedBy={described("from", "plan-location")}
                    bias={placeHint}
                    selected={draft.fromPlace}
                    onText={(from) => patch({ from, fromPlace: placeStillMatches(from, draft.fromPlace) })}
                    onPlace={(place) =>
                      patch({
                        from: place.label || place.name,
                        fromPlace: place,
                        ...(place.timeZone ? { startZone: place.timeZone } : {}),
                      })
                    }
                  />
                  <PlaceField
                    id="plan-location-to"
                    label="To"
                    value={draft.to}
                    placeholder={
                      draft.mode === "flight"
                        ? placeHint || "City or airport"
                        : modeKeepsArriveDay(draft.mode)
                          ? "Station or city"
                          : "Place or address"
                    }
                    flight={draft.mode === "flight"}
                    invalid={Boolean(errors.to)}
                    describedBy={described("to", "plan-location-to")}
                    bias={placeHint}
                    selected={draft.toPlace}
                    onText={(to) => patch({ to, toPlace: placeStillMatches(to, draft.toPlace) })}
                    onPlace={(place) =>
                      patch({
                        to: place.label || place.name,
                        toPlace: place,
                        ...(place.timeZone ? { endZone: place.timeZone } : {}),
                      })
                    }
                  />
                </div>
                <FieldError id="plan-location-error" message={errors.from} />
                <FieldError id="plan-location-to-error" message={errors.to} />
                <TitleField
                  value={draft.customTitle}
                  placeholder={titlePreview || (draft.mode === "flight" ? "Fly from one place to another" : "Title fills in from the places")}
                  describedBy={described("customTitle", "plan-title")}
                  invalid={Boolean(errors.customTitle)}
                  onChange={(customTitle) => patch({ customTitle, titleEdited: true })}
                />
                <FieldError id="plan-title-error" message={errors.customTitle} />
              </>
            ) : null}

            {draft.type === "place" ? (
              <>
                <TextField
                  id="plan-title"
                  label="What are you doing?"
                  value={draft.name}
                  placeholder="Coffee, museum, dinner"
                  invalid={Boolean(errors.name)}
                  describedBy={described("name", "plan-title")}
                  onChange={(name) => patch({ name })}
                />
                <FieldError id="plan-title-error" message={errors.name} />
                <PlaceField
                  id="plan-where"
                  label="Where"
                  value={draft.where}
                  placeholder={placeHint || "Neighborhood or address"}
                  bias={placeHint}
                  selected={draft.wherePlace}
                  onText={(where) => patch({ where, wherePlace: placeStillMatches(where, draft.wherePlace) })}
                  onPlace={(place) => patch({ where: place.label || place.name, wherePlace: place })}
                />
              </>
            ) : null}

            {draft.type === "note" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-title">Note</Label>
                  <Textarea
                    id="plan-title"
                    value={draft.name}
                    placeholder="What should everyone remember?"
                    aria-invalid={Boolean(errors.name) || undefined}
                    aria-describedby={described("name", "plan-title")}
                    onChange={(event) => patch({ name: event.target.value })}
                    className="min-h-24 resize-none border-border bg-background text-base"
                  />
                  <FieldError id="plan-title-error" message={errors.name} />
                </div>
              </>
            ) : null}

            {draft.type === "stay" ? (
              <DatePair
                startLabel="Check-in"
                endLabel="Check-out"
                start={draft.startDate}
                end={draft.endDate}
                startError={errors.startDate}
                endError={errors.endDate}
                onStart={(startDate) => patch({ startDate, endDate: !draft.endDate || startDate > draft.endDate ? startDate : draft.endDate })}
                onEnd={(endDate) => patch({ endDate })}
              />
            ) : null}

            {draft.type === "flight" && modeKeepsArriveDay(draft.mode) ? (
              <>
                <div className="plan-legs">
                  <LegWhen
                    name="Depart"
                    dateId="plan-start"
                    timeId="plan-depart"
                    timeLabel="Depart time"
                    date={draft.startDate}
                    time={draft.startTime}
                    dateError={errors.startDate}
                    onDate={(startDate) => patch({ startDate, endDate: !draft.endDate || startDate > draft.endDate ? startDate : draft.endDate })}
                    onTime={(startTime) => patch({ startTime })}
                  />
                  <LegWhen
                    name="Arrive"
                    dateId="plan-end"
                    timeId="plan-arrive"
                    timeLabel="Arrive time"
                    date={draft.endDate}
                    time={draft.endTime}
                    dateError={errors.endDate}
                    onDate={(endDate) => patch({ endDate })}
                    onTime={(endTime) => patch({ endTime })}
                  />
                </div>
                {draft.mode === "flight" ? (
                  <FlightClock
                    draft={draft}
                    showZones={showZones}
                    onShowZones={() => setShowZones(true)}
                    onDepartZone={(startZone) => patch({ startZone })}
                    onArriveZone={(endZone) => patch({ endZone })}
                  />
                ) : null}
              </>
            ) : null}

            {draft.type === "flight" && !modeKeepsArriveDay(draft.mode) ? (
              <>
                <TextField
                  id="plan-start"
                  label="Date"
                  type="date"
                  value={draft.startDate}
                  invalid={Boolean(errors.startDate)}
                  describedBy={described("startDate", "plan-start")}
                  onChange={(startDate) => patch({ startDate, endDate: startDate })}
                />
                <FieldError id="plan-start-error" message={errors.startDate} />
                <div className="plan-pair grid min-w-0 grid-cols-1 gap-2">
                  <TextField id="plan-depart" label="Time" type="time" value={draft.startTime} onChange={(startTime) => patch({ startTime })} />
                  <TextField id="plan-arrive" label="End time" type="time" value={draft.endTime} onChange={(endTime) => patch({ endTime })} />
                </div>
              </>
            ) : null}

            {draft.type === "place" ? (
              <div className="plan-pair grid min-w-0 grid-cols-1 gap-2">
                <TextField
                  id="plan-start"
                  label="Date"
                  type="date"
                  value={draft.startDate}
                  invalid={Boolean(errors.startDate)}
                  describedBy={described("startDate", "plan-start")}
                  onChange={(startDate) => patch({ startDate, endDate: startDate })}
                />
                <TextField id="plan-time" label="Time" type="time" value={draft.startTime} onChange={(startTime) => patch({ startTime })} />
                <FieldError id="plan-start-error" message={errors.startDate} />
              </div>
            ) : null}

            {draft.type === "note" ? (
              <TextField
                id="plan-start"
                label="Date"
                type="date"
                value={draft.startDate}
                onChange={(startDate) => patch({ startDate, endDate: startDate || fallbackDate })}
              />
            ) : null}

            <DraftWeather
              place={draft.type === "flight" ? draft.toPlace : draft.wherePlace}
              date={draft.type === "flight" ? draft.endDate || draft.startDate : draft.startDate}
              units={weatherUnits}
            />
            </SmoothFields>

            <AttendeeToggles members={members} attendeeIds={attendeeIds} onChange={setAttendeeIds} />

            {draft.type !== "note" ? (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={showDetails}
                  aria-controls="plan-details"
                  onClick={() => setShowDetails((open) => !open)}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showDetails ? "Hide details" : "Details"}
                </button>
                {showDetails ? (
                  <div id="plan-details" className="space-y-3">
                    {!editing && currentUserName ? (
                      <p className="text-sm text-foreground">Visible to everyone on this trip</p>
                    ) : null}
                    {draft.type === "flight" && draft.mode !== "walk" ? (
                      <TextField
                        id="plan-flight-code"
                        label={draft.mode === "flight" ? "Airline or flight number" : draft.mode === "train" || draft.mode === "bus" ? "Carrier or number" : "Carrier"}
                        value={draft.flightCode}
                        placeholder={draft.mode === "flight" ? "VN 123" : draft.mode === "taxi" || draft.mode === "shuttle" ? "Grab" : "Optional"}
                        onChange={(flightCode) => patch({ flightCode })}
                      />
                    ) : null}
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-notes">Notes</Label>
                      <Textarea
                        id="plan-notes"
                        value={draft.notes}
                        placeholder="Optional details"
                        onChange={(event) => patch({ notes: event.target.value })}
                        className="min-h-24 resize-none border-border bg-background text-base"
                      />
                    </div>
                    {draft.type === "stay" ? (
                      <>
                        <TextField
                          id="plan-address"
                          label="Address or link"
                          value={draft.address}
                          placeholder="Street address or booking link"
                          invalid={Boolean(errors.address)}
                          describedBy={described("address", "plan-address")}
                          onChange={(address) => patch({ address })}
                        />
                        <FieldError id="plan-address-error" message={errors.address} />
                        <LinkReadout value={draft.address} />
                        <TextField
                          id="plan-confirmation"
                          label="Confirmation number"
                          value={draft.confirmation}
                          placeholder="Optional"
                          onChange={(confirmation) => patch({ confirmation })}
                        />
                      </>
                    ) : null}
                    {showLink || draft.linkUrl ? (
                        <>
                          <div className="plan-pair grid min-w-0 grid-cols-1 gap-2">
                            <TextField id="plan-link-label" label="Link label" value={draft.linkLabel} placeholder="Map" onChange={(linkLabel) => patch({ linkLabel })} />
                            <TextField
                              id="plan-link-url"
                              label="URL"
                              type="url"
                              value={draft.linkUrl}
                              placeholder="https://"
                              invalid={Boolean(errors.linkUrl)}
                              describedBy={described("linkUrl", "plan-link-url")}
                              onChange={(linkUrl) => patch({ linkUrl })}
                            />
                            <FieldError id="plan-link-url-error" message={errors.linkUrl} />
                          </div>
                          <LinkReadout value={draft.linkUrl} label={draft.linkLabel} />
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowLink(true)}
                          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <LinkIcon className="h-4 w-4" aria-hidden="true" />
                          Add a link
                        </button>
                      )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {draft.type !== "note" && (showDetails || haves.length > 0) ? (
              <MustHaveEditor
                type={draft.type}
                title={titlePreview}
                haves={haves}
                text={haveText}
                onText={setHaveText}
                onHaves={setHaves}
              />
            ) : null}
            </>
            )}
          </div>

          {pasteOpen ? (
            <div data-dialog-footer="" className="sticky bottom-0 z-10 flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 py-2">
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal px-3"
                onClick={closePaste}
              >
                Back
              </Button>
              <Button
                type="button"
                size="lg"
                className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal rounded-md px-4"
                onClick={fillFromPaste}
              >
                Fill plan
              </Button>
            </div>
          ) : editing && view !== "delete" ? (
            <div data-dialog-footer="edit" className="sticky bottom-0 z-10 flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-start gap-2 border-t border-border bg-card px-3 py-2">
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="h-auto min-h-11 px-3 font-medium text-foreground"
                onClick={() => {
                  if (isDeleting || isSaving) return
                  setView("delete")
                }}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
              <Button
                type="submit"
                size="lg"
                className="h-auto min-h-11 min-w-11 max-w-full whitespace-normal rounded-full px-4"
                aria-busy={isSaving}
                disabled={!saveReady || isSaving}
              >
                {isSaving ? "Saving…" : saveLabel(draft.type, editing, draft.mode)}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="h-auto min-h-11 min-w-11 max-w-full whitespace-normal px-3"
                onClick={dismiss}
              >
                Cancel
              </Button>
            </div>
          ) : (
          <div data-dialog-footer="" className="sticky bottom-0 z-10 flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-3 py-2">
            {editItem && view === "delete" ? (
              <div className="flex min-w-0 flex-wrap items-center gap-1">
                <span className="px-1 text-sm font-medium text-foreground">Delete this plan?</span>
                <Button type="button" size="lg" variant="ghost" className="h-auto min-h-11 px-3 font-medium text-foreground" onClick={() => setView("edit")}>
                  Keep
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="ghost"
                  className="h-auto min-h-11 px-3 font-medium text-foreground"
                  onClick={() => {
                    if (isDeleting || isSaving) return
                    void Promise.resolve(onDelete(editItem.id)).then(() => onOpenChange(false))
                  }}
                >
                  Delete
                </Button>
              </div>
            ) : (
              <span />
            )}
            <div className="flex min-w-0 max-w-full flex-1 flex-wrap justify-end gap-2">
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal px-3"
                onClick={dismiss}
              >
                Cancel
              </Button>
              <Button type="submit" size="lg" className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal rounded-full px-4" aria-busy={isSaving}>
                {isSaving ? "Saving…" : saveLabel(draft.type, editing, draft.mode)}
              </Button>
            </div>
          </div>
          )}
        </form>
        </PlacePopoverProvider>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PastePane({
  pasteRef,
  text,
  parsed,
  onText,
}: {
  pasteRef: RefObject<HTMLTextAreaElement | null>
  text: string
  parsed: ParsedPastePlan
  onText: (value: string) => void
}) {
  const kindLabel = parsed.kind === "stay" ? "Stay" : parsed.kind === "travel" ? "Travel" : parsed.kind === "place" ? "Activity" : ""
  const place = parsed.where || [parsed.from, parsed.to].filter(Boolean).join(" → ") || parsed.address
  const when = [parsed.startDate, parsed.startTime, parsed.endDate && parsed.endDate !== parsed.startDate ? parsed.endDate : "", parsed.endTime]
    .filter(Boolean)
    .join(" · ")
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="space-y-1.5">
        <Label htmlFor="plan-paste">Confirmation text</Label>
        <Textarea
          ref={pasteRef}
          id="plan-paste"
          value={text}
          onChange={(event) => onText(event.target.value)}
          placeholder="Paste the confirmation"
          className="min-h-32 min-w-0 resize-none border-foreground bg-background text-base"
        />
      </div>
      <div aria-live="polite" className="min-w-0 rounded-md border border-foreground px-3 py-2">
        <p className="text-sm font-semibold text-foreground">Parsed preview</p>
        {parsed.confidence === "none" ? (
          <p className="mt-1 text-sm text-foreground">Paste a confirmation to see the plan.</p>
        ) : (
          <dl className="mt-1 space-y-1 text-sm text-foreground">
            {kindLabel ? (
              <div>
                <dt className="font-semibold">Kind</dt>
                <dd>{kindLabel}</dd>
              </div>
            ) : null}
            {parsed.title ? (
              <div>
                <dt className="font-semibold">Title</dt>
                <dd className="break-words">{parsed.title}</dd>
              </div>
            ) : null}
            {when ? (
              <div>
                <dt className="font-semibold">When</dt>
                <dd>{when}</dd>
              </div>
            ) : null}
            {place ? (
              <div>
                <dt className="font-semibold">Place</dt>
                <dd className="break-words">{place}</dd>
              </div>
            ) : null}
            {parsed.confirmation ? (
              <div>
                <dt className="font-semibold">Confirmation</dt>
                <dd>{parsed.confirmation}</dd>
              </div>
            ) : null}
            {parsed.linkUrl ? (
              <div>
                <dt className="font-semibold">Link</dt>
                <dd className="break-all">{parsed.linkUrl}</dd>
              </div>
            ) : null}
          </dl>
        )}
      </div>
    </div>
  )
}

function KindMark({ item }: { item: TripItem }) {
  const label = shownLabel(item)
  const mode = shownMode(item)
  if (mode) {
    return (
      <p className="plan-detail__kind">
        <TravelMark mode={mode} label={label} />
      </p>
    )
  }
  const kind = inferPlanKind(item)
  return (
    <p className="plan-detail__kind">
      {kind === "stay" ? <BedDouble className="size-4 shrink-0" aria-hidden="true" /> : null}
      {kind === "note" ? <Lightbulb className="size-4 shrink-0" aria-hidden="true" /> : null}
      {kind !== "stay" && kind !== "note" ? <MapPin className="size-4 shrink-0" aria-hidden="true" /> : null}
      <span>{label}</span>
    </p>
  )
}

function detailClock(item: TripItem): string {
  const start = formatClock(item.startTime)
  const end = formatClock(item.endTime)
  if (start && end) return `${start} – ${end}`
  return start ?? end ?? ""
}

function ExternalAnchor({ href, text }: { href: string; text: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="plan-detail__link">
      {text}
      <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function LinkedCopy({ text }: { text: string }) {
  const parts = linkify(text)
  return (
    <p className="plan-detail__notes">
      {parts.map((part, index) =>
        part.kind === "link" ? (
          <ExternalAnchor key={`${part.href}-${index}`} href={part.href} text={part.text} />
        ) : (
          <span key={`${part.text}-${index}`}>{part.text}</span>
        ),
      )}
    </p>
  )
}

function LinkReadout({ value, label }: { value: string; label?: string }) {
  const shown = displayLink(value, label)
  if (!shown) return null
  return <p className="plan-detail__hint">Shows as {shown.text}</p>
}

function PlanDetail({
  item,
  members,
  onEdit,
  readOnly = false,
}: {
  item: TripItem
  members: readonly AttendeeMember[]
  onEdit: () => void
  readOnly?: boolean
}) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [])
  const memberIds = members.map((member) => member.userId)
  const attendance = resolveAttendance(item.attendeeIds, memberIds)
  const people = attendance.includedIds.flatMap((id) => {
    const member = members.find((entry) => entry.userId === id)
    return member ? [member] : []
  })
  const place = [item.location, item.locationTo].filter(Boolean).join(" → ")
  const clock = detailClock(item)
  const singleDay = !item.endDate || item.endDate === item.startDate
  const link = displayLink(item.link?.url ?? "", item.link?.label)
  const whoLabel = attendance.everyone ? "Everyone" : "Who's going"

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <DialogHeader className="plan-sheet__head shrink-0 justify-center gap-0 border-b border-border px-3 py-2">
        <DialogTitle className="text-base font-semibold leading-none tracking-tight text-foreground">{item.title}</DialogTitle>
      </DialogHeader>
      <div ref={scroller} className="plan-sheet__body plan-detail flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 py-3">
        <KindMark item={item} />
        <p className="plan-detail__when">{formatPlanSpan(item.startDate, item.endDate)}</p>
        {clock ? <p className="plan-detail__clock">{clock}</p> : singleDay ? <p className="plan-detail__clock">All day</p> : null}
        <TravelRouteArc item={item} size="detail" />
        {place ? <p className="plan-detail__place">{place}</p> : null}
        {item.location.trim() || item.place ? <TripMiniMap className="my-2" item={item} /> : null}
        {people.length > 0 ? (
          <div>
            <p className="plan-detail__who">{whoLabel}</p>
            <ul className="plan-detail__people">
              {people.map((member) => (
                <li key={member.userId} className="plan-detail__person">
                  <Avatar person={member} roster={members} size="detail" />
                  <span>{member.displayName}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {item.notes ? <LinkedCopy text={item.notes} /> : null}
        {item.address ? <LinkedCopy text={item.address} /> : null}
        {link ? <ExternalAnchor href={link.href} text={link.text} /> : null}
        {item.authorName ? <p className="plan-detail__by">Added by {item.authorName}</p> : null}
      </div>
      {readOnly ? null : (
        <div className="flex shrink-0 justify-end border-t border-border px-3 py-2">
          <Button type="button" size="lg" className="h-auto min-h-11 rounded-full px-4" onClick={onEdit}>
            Edit
          </Button>
        </div>
      )}
    </div>
  )
}

function controlId(key: string): string {
  if (key === "where" || key === "from") return "plan-location"
  if (key === "to") return "plan-location-to"
  if (key === "name" || key === "customTitle") return "plan-title"
  if (key === "startDate") return "plan-start"
  if (key === "endDate") return "plan-end"
  if (key === "address") return "plan-address"
  if (key === "linkUrl") return "plan-link-url"
  return "plan-title"
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm font-medium text-destructive">
      {message}
    </p>
  )
}

function TitleField({
  value,
  placeholder,
  invalid,
  describedBy,
  onChange,
}: {
  value: string
  placeholder: string
  invalid?: boolean
  describedBy?: string
  onChange: (value: string) => void
}) {
  return (
    <TextField
      id="plan-title"
      label="Title"
      value={value}
      placeholder={placeholder}
      invalid={invalid}
      describedBy={describedBy}
      onChange={onChange}
    />
  )
}

function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  invalid,
  describedBy,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  invalid?: boolean
  describedBy?: string
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 min-h-11 w-full min-w-0 border-border bg-background text-base"
      />
    </div>
  )
}

function LegWhen({
  name,
  dateId,
  timeId,
  timeLabel,
  date,
  time,
  dateError,
  onDate,
  onTime,
}: {
  name: string
  dateId: string
  timeId: string
  timeLabel: string
  date: string
  time: string
  dateError?: string
  onDate: (value: string) => void
  onTime: (value: string) => void
}) {
  return (
    <div className="plan-leg">
      <Label htmlFor={dateId} className="whitespace-nowrap">{name}</Label>
      <Input
        id={dateId}
        type="date"
        value={date}
        aria-invalid={dateError ? true : undefined}
        aria-describedby={dateError ? `${dateId}-error` : undefined}
        onChange={(event) => onDate(event.target.value)}
        className="h-11 min-h-11 w-full min-w-0 border-border bg-background text-base"
      />
      <Input
        id={timeId}
        type="time"
        value={time}
        aria-label={timeLabel}
        onChange={(event) => onTime(event.target.value)}
        className="h-11 min-h-11 w-full min-w-0 border-border bg-background text-base"
      />
      {dateError ? (
        <p id={`${dateId}-error`} className="plan-leg__error text-sm font-medium text-destructive">
          {dateError}
        </p>
      ) : null}
    </div>
  )
}

function DatePair({
  startLabel,
  endLabel,
  start,
  end,
  startError,
  endError,
  onStart,
  onEnd,
}: {
  startLabel: string
  endLabel: string
  start: string
  end: string
  startError?: string
  endError?: string
  onStart: (value: string) => void
  onEnd: (value: string) => void
}) {
  return (
    <div className="plan-pair grid min-w-0 grid-cols-1 gap-2">
      <TextField
        id="plan-start"
        label={startLabel}
        type="date"
        value={start}
        invalid={Boolean(startError)}
        describedBy={startError ? "plan-start-error" : undefined}
        onChange={onStart}
      />
      <TextField
        id="plan-end"
        label={endLabel}
        type="date"
        value={end}
        invalid={Boolean(endError)}
        describedBy={endError ? "plan-end-error" : undefined}
        onChange={onEnd}
      />
      <FieldError id="plan-start-error" message={startError} />
      <FieldError id="plan-end-error" message={endError} />
    </div>
  )
}

function TimeZoneField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 min-h-11 w-full min-w-0 rounded-md border border-foreground bg-background px-3 text-base text-foreground"
      >
        <option value="">Choose a time zone</option>
        {value && !TIME_ZONE_CHOICES.some(([zone]) => zone === value) ? <option value={value}>{timeZoneLabel(value)}</option> : null}
        {TIME_ZONE_CHOICES.map(([zone, name]) => (
          <option key={zone} value={zone}>
            {name}
          </option>
        ))}
      </select>
    </div>
  )
}

function FlightClock({
  draft,
  showZones,
  onShowZones,
  onDepartZone,
  onArriveZone,
}: {
  draft: PlanDraft
  showZones: boolean
  onShowZones: () => void
  onDepartZone: (value: string) => void
  onArriveZone: (value: string) => void
}) {
  const idle = !draft.startTime && !draft.endTime
  const summary = flightWhen({
    departTime: draft.startTime,
    arriveTime: draft.endTime,
    departDate: draft.startDate,
    arriveDate: draft.endDate,
    departZone: draft.startZone || draft.fromPlace?.timeZone || airportTimeZone(draft.from) || "",
    arriveZone: draft.endZone || draft.toPlace?.timeZone || airportTimeZone(draft.to) || "",
    departCity: placeCity(draft.fromPlace, draft.from),
    arriveCity: placeCity(draft.toPlace, draft.to),
  })
  return (
    <div className="space-y-1">
      {idle && draft.endDate <= draft.startDate ? (
        <p className="sr-only" data-testid="flight-when">
          Times are optional.
        </p>
      ) : (
        <p className="text-sm text-foreground" data-testid="flight-when">
          {idle ? "For an overnight flight, set Arrive to the day you land." : summary}
        </p>
      )}
      {idle || showZones ? null : (
        <button
          type="button"
          onClick={onShowZones}
          className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Change
        </button>
      )}
      {showZones ? (
        <>
          <TimeZoneField id="plan-depart-zone" label="Departing time zone" value={draft.startZone} onChange={onDepartZone} />
          <TimeZoneField id="plan-arrive-zone" label="Arriving time zone" value={draft.endZone} onChange={onArriveZone} />
        </>
      ) : null}
    </div>
  )
}

function placeCity(place: GeoPlace | null | undefined, text: string): string {
  if (place?.city?.trim()) return place.city.trim()
  const trimmed = text.trim()
  if (trimmed && trimmed.length <= 22 && !trimmed.includes("·")) return trimmed
  return ""
}

function placeStillMatches(text: string, place: GeoPlace | null | undefined): GeoPlace | null {
  if (!place) return null
  const value = text.trim()
  if (value === place.name.trim() || (place.label && value === place.label.trim())) return place
  return null
}

function ModePicker({ mode, onChange }: { mode: TravelMode; onChange: (mode: TravelMode) => void }) {
  function onKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TRAVEL_MODES.findIndex((entry) => entry.id === mode)
    let next = index
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % TRAVEL_MODES.length
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + TRAVEL_MODES.length) % TRAVEL_MODES.length
    else return
    event.preventDefault()
    const picked = TRAVEL_MODES[next]
    if (!picked) return
    onChange(picked.id)
    document.getElementById(`plan-mode-${picked.id}`)?.focus()
  }

  return (
    <div role="radiogroup" aria-label="Travel mode" className="travel-modes flex min-w-0 flex-wrap gap-1">
      {TRAVEL_MODES.map((entry) => {
        const selected = mode === entry.id
        const Icon = travelIcon(entry.id)
        return (
          <button
            key={entry.id}
            id={`plan-mode-${entry.id}`}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={entry.picker}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(entry.id)}
            onKeyDown={onKey}
            className={`inline-flex h-11 min-h-11 min-w-0 max-w-full flex-1 basis-[30%] items-center justify-center gap-1 rounded-md border border-foreground px-1.5 text-center text-sm font-semibold leading-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              selected ? "bg-foreground text-background" : "bg-background text-foreground"
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{entry.id === "taxi" ? "Taxi" : entry.picker}</span>
          </button>
        )
      })}
    </div>
  )
}

function MustHaveEditor({
  type,
  title,
  haves,
  text,
  onText,
  onHaves,
}: {
  type: string
  title: string
  haves: MustDraft[]
  text: string
  onText: (value: string) => void
  onHaves: (next: MustDraft[]) => void
}) {
  function add(label: string) {
    const next = label.trim()
    if (!next) return
    if (haves.some((item) => item.label.toLowerCase() === next.toLowerCase())) {
      onText("")
      return
    }
    onHaves([...haves, { label: next }])
    onText("")
  }

  const suggestions = suggestMustHaves({ type, title, labels: haves.map((item) => item.label) })

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">Must-haves</p>
      {haves.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {haves.map((item) => (
            <li key={item.id ?? item.label}>
              <span className="inline-flex min-h-11 items-center gap-1 rounded-full border border-foreground pl-3 text-sm text-foreground">
                {item.label}
                <button
                  type="button"
                  aria-label={`Remove ${item.label}`}
                  className="inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => onHaves(haves.filter((have) => have !== item))}
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        aria-label="Add must-have"
        value={text}
        placeholder="Add must-have"
        onChange={(event) => onText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return
          event.preventDefault()
          add(text)
        }}
        className="h-11 w-full rounded-md border border-foreground bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((label) => (
            <button
              key={label}
              type="button"
              className="inline-flex min-h-11 items-center rounded-full border border-foreground px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => add(label)}
            >
              + {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function SmoothFields({ watch, children }: { watch: string; children: ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  const [motion, setMotion] = useState(true)
  const [clip, setClip] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setMotion(!media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useLayoutEffect(() => {
    const node = innerRef.current
    if (!node) return
    const measure = () => {
      const next = node.scrollHeight
      setHeight((current) => (current === next ? current : next))
    }
    const frame = window.requestAnimationFrame(measure)
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [watch])

  useEffect(() => {
    if (!motion) return
    setClip(true)
    const timer = window.setTimeout(() => setClip(false), 160)
    return () => window.clearTimeout(timer)
  }, [motion, watch])

  return (
    <div
      className="min-w-0"
      style={
        motion && height != null
          ? {
              height,
              minHeight: height,
              flexShrink: 0,
              transition: "height 150ms ease-out",
              overflow: clip ? "hidden" : "visible",
            }
          : { flexShrink: 0 }
      }
    >
      <div ref={innerRef} className="flex flex-col gap-2 py-0.5">
        {children}
      </div>
    </div>
  )
}
