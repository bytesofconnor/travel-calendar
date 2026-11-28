"use client"

import { forwardRef, useState, type FormEvent } from "react"

import { PeekSheet } from "@/components/peek-sheet"
import { faceInitials } from "@/lib/attendees"
import type { PackPlan, PackRecord, PackSuggestion } from "@/lib/packing"

type Member = { userId: string; displayName: string }

function shortDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date)
}

export const PackLink = forwardRef<HTMLButtonElement, { left: number; onClick: () => void }>(function PackLink(
  { left, onClick },
  ref,
) {
  return (
    <button ref={ref} type="button" className="trip-tool-link" aria-label={`Pack, ${left} left`} onClick={onClick}>
      <span className="max-[380px]:hidden">Pack · {left} left</span>
      <span className="hidden max-[380px]:inline">Pack · {left}</span>
    </button>
  )
})

function CheckRow({
  item,
  members,
  currentUserId,
  onToggle,
  onAssign,
}: {
  item: PackRecord
  members: readonly Member[]
  currentUserId: string
  onToggle: (item: PackRecord) => void
  onAssign: (item: PackRecord, userId: string | null) => void
}) {
  const assignee = members.find((member) => member.userId === item.assigneeUserId)
  return (
    <div className="flex min-h-11 items-center gap-2">
      <button
        type="button"
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left text-base text-foreground"
        aria-pressed={item.isChecked}
        onClick={() => onToggle(item)}
      >
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center border border-foreground text-sm"
        >
          {item.isChecked ? "✓" : ""}
        </span>
        <span className={item.isChecked ? "line-through" : undefined}>{item.label}</span>
      </button>
      <button
        type="button"
        className="inline-flex h-11 min-w-11 items-center justify-center px-1 text-sm font-semibold text-foreground"
        aria-label={assignee ? `Assigned to ${assignee.displayName}` : "Everyone, tap to assign"}
        onClick={() => onAssign(item, assignee ? null : currentUserId || null)}
      >
        {assignee ? faceInitials(assignee.displayName) : "Everyone"}
      </button>
    </div>
  )
}

export function PackSheet({
  open,
  onOpenChange,
  items,
  plans,
  members,
  currentUserId,
  suggestions,
  onAdd,
  onToggle,
  onAssign,
  onAcceptSuggestion,
  onDismissSuggestion,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: readonly PackRecord[]
  plans: readonly PackPlan[]
  members: readonly Member[]
  currentUserId: string
  suggestions: readonly PackSuggestion[]
  onAdd: (label: string, planId?: string) => void
  onToggle: (item: PackRecord) => void
  onAssign: (item: PackRecord, userId: string | null) => void
  onAcceptSuggestion: (suggestion: PackSuggestion) => void
  onDismissSuggestion: (suggestion: PackSuggestion) => void
}) {
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState("")
  const [planId, setPlanId] = useState("")
  const left = items.filter((item) => !item.isChecked).length
  const packed = items.length - left
  const tripItems = items.filter((item) => !item.planId)
  const groups = plans
    .map((plan) => ({ plan, items: items.filter((item) => item.planId === plan.id) }))
    .filter((group) => group.items.length > 0)

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = label.trim()
    if (!next) return
    onAdd(next, planId || undefined)
    setLabel("")
    setPlanId("")
    setAdding(false)
  }

  return (
    <PeekSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Pack"
      meta={`${left} left · shared, or tap a face to assign`}
    >
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-foreground">
            {packed} of {items.length} packed
          </p>
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background"
            onClick={() => setAdding((open) => !open)}
          >
            Add item
          </button>
        </div>
        {adding ? (
          <form className="flex flex-col gap-2" onSubmit={submit}>
            <label className="text-sm font-medium text-foreground" htmlFor="pack-label">
              Item
              <input
                id="pack-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                className="mt-1 h-11 w-full border border-foreground bg-background px-3 text-base text-foreground"
                placeholder="Add an item..."
              />
            </label>
            <label className="text-sm font-medium text-foreground" htmlFor="pack-plan">
              For a plan
              <select
                id="pack-plan"
                aria-label="For a plan"
                value={planId}
                onChange={(event) => setPlanId(event.target.value)}
                className="mt-1 h-11 w-full border border-foreground bg-background px-2 text-base text-foreground"
              >
                <option value="">Trip</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {shortDate(plan.startDate)} · {plan.title}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="h-11 rounded-full bg-foreground text-sm font-semibold text-background">
              Add
            </button>
          </form>
        ) : null}
        <section aria-label="Trip">
          <h3 className="text-sm font-semibold text-foreground">Trip</h3>
          {tripItems.map((item) => (
            <CheckRow key={item.id} item={item} members={members} currentUserId={currentUserId} onToggle={onToggle} onAssign={onAssign} />
          ))}
        </section>
        {groups.map((group) => (
          <section key={group.plan.id} aria-label={group.plan.title}>
            <h3 className="text-sm font-semibold text-foreground">
              {shortDate(group.plan.startDate)} · {group.plan.title}
            </h3>
            {group.items.map((item) => (
              <CheckRow key={item.id} item={item} members={members} currentUserId={currentUserId} onToggle={onToggle} onAssign={onAssign} />
            ))}
          </section>
        ))}
        {suggestions.length > 0 ? (
          <section aria-label="Suggested">
            <h3 className="text-sm font-semibold text-foreground">Suggested</h3>
            {suggestions.map((suggestion) => (
              <div key={suggestion.label} className="flex min-h-11 items-center gap-2">
                <button
                  type="button"
                  className="flex min-h-11 flex-1 items-center gap-3 text-left text-base font-semibold text-foreground"
                  onClick={() => onAcceptSuggestion(suggestion)}
                >
                  + {suggestion.label}
                  <span className="text-sm font-normal text-muted-foreground">{suggestion.reason}</span>
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 min-w-11 items-center justify-center text-sm"
                  aria-label={`Dismiss ${suggestion.label}`}
                  onClick={() => onDismissSuggestion(suggestion)}
                >
                  ×
                </button>
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </PeekSheet>
  )
}

export function BringToday({
  items,
  onToggle,
}: {
  items: readonly PackRecord[]
  onToggle: (item: PackRecord) => void
}) {
  if (items.length === 0) return null
  return (
    <section className="mt-3" aria-label="Bring today">
      <h3 className="text-sm font-semibold text-foreground">Bring today</h3>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-3 text-left text-base text-foreground"
              aria-pressed={item.isChecked}
              onClick={() => onToggle(item)}
            >
              <span aria-hidden="true" className="flex size-5 items-center justify-center border border-foreground">
                {item.isChecked ? "✓" : ""}
              </span>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
