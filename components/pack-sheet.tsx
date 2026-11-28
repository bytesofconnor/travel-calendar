"use client"

import { forwardRef, useState, type FormEvent } from "react"

import { PeekSheet } from "@/components/peek-sheet"
import { faceInitials } from "@/lib/attendees"
import type { PackRecord } from "@/lib/packing"

type Member = { userId: string; displayName: string }

type Plan = { id: string; title: string; startDate: string; endDate: string }

function shortDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date)
}

export const MustHaveLink = forwardRef<HTMLButtonElement, { left: number; onClick: () => void }>(function MustHaveLink(
  { left, onClick },
  ref,
) {
  return (
    <button ref={ref} type="button" className="trip-tool-link" aria-label={`Must-haves, ${left} left`} onClick={onClick}>
      <span className="max-[480px]:hidden">Must-haves · {left}</span>
      <span className="hidden max-[480px]:inline">Must · {left}</span>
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
        aria-label={
          assignee
            ? `${faceInitials(assignee.displayName)}, ${assignee.displayName} is bringing ${item.label}`
            : `Everyone is bringing ${item.label}`
        }
        onClick={() => onAssign(item, assignee ? null : currentUserId || null)}
      >
        {assignee ? faceInitials(assignee.displayName) : "Everyone"}
      </button>
    </div>
  )
}

function daysFor(items: readonly PackRecord[], plans: readonly Plan[]) {
  const days = new Map<string, { date: string; plans: { id: string; title: string; items: PackRecord[] }[] }>()
  const ordered = plans.slice().sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title))
  for (const plan of ordered) {
    const rows = items.filter((item) => item.planId === plan.id)
    if (rows.length === 0) continue
    const day = days.get(plan.startDate) ?? { date: plan.startDate, plans: [] }
    day.plans.push({ id: plan.id, title: plan.title, items: rows })
    days.set(plan.startDate, day)
  }
  return [...days.values()]
}

export function MustHaveSheet({
  open,
  onOpenChange,
  items,
  plans,
  members,
  currentUserId,
  onAdd,
  onToggle,
  onAssign,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: readonly PackRecord[]
  plans: readonly Plan[]
  members: readonly Member[]
  currentUserId: string
  onAdd: (label: string) => void
  onToggle: (item: PackRecord) => void
  onAssign: (item: PackRecord, userId: string | null) => void
}) {
  const [label, setLabel] = useState("")
  const left = items.filter((item) => !item.isChecked).length
  const tripItems = items.filter((item) => !item.planId)
  const days = daysFor(items, plans)

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = label.trim()
    if (!next) return
    onAdd(next)
    setLabel("")
  }

  return (
    <PeekSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Must-haves"
      meta={`${left} left · shared, or tap a face for who's bringing it`}
    >
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-5 py-4">
        <form onSubmit={submit}>
          <label className="text-sm font-medium text-foreground" htmlFor="must-have-label">
            Add a trip must-have
            <input
              id="must-have-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className="mt-1 h-11 w-full border border-foreground bg-background px-3 text-base text-foreground"
              placeholder="Passport, cash, charger"
            />
          </label>
        </form>
        <section aria-label="Trip">
          <h3 className="text-sm font-semibold text-foreground">Trip</h3>
          {tripItems.length === 0 ? <p className="text-sm text-muted-foreground">Nothing for the whole trip yet.</p> : null}
          {tripItems.map((item) => (
            <CheckRow key={item.id} item={item} members={members} currentUserId={currentUserId} onToggle={onToggle} onAssign={onAssign} />
          ))}
        </section>
        <section aria-label="By day">
          <h3 className="text-sm font-semibold text-foreground">By day</h3>
          {days.length === 0 ? <p className="text-sm text-muted-foreground">Plans will list their must-haves here.</p> : null}
          {days.map((day) => (
            <div key={day.date} className="mt-3">
              <h4 className="text-sm font-semibold text-foreground">{shortDate(day.date)}</h4>
              {day.plans.map((plan) => (
                <div key={plan.id}>
                  <p className="text-sm text-muted-foreground">{plan.title}</p>
                  <ul>
                    {plan.items.map((item) => (
                      <li key={item.id}>
                        <CheckRow
                          item={item}
                          members={members}
                          currentUserId={currentUserId}
                          onToggle={onToggle}
                          onAssign={onAssign}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </section>
      </div>
    </PeekSheet>
  )
}
