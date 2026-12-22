"use client"

import { useEffect } from "react"

import type { ProposalDiffField, ProposalKind } from "@/lib/proposal-diff"
import { cn } from "@/lib/utils"

export type ProposalCardModel = {
  proposalId: string
  tripId?: string | null
  itemId?: string | null
  kind: ProposalKind
  summary: string
  glanceUrl: string
  proposedByName: string
  pendingForName: string | null
  canConfirm: boolean
  canDismiss: boolean
  viewer: boolean
  diffs: ProposalDiffField[]
  host?: string
  listDate?: string | null
}

export function proposalAnchorId(
  proposalId: string,
  slot: "inline" | "queue",
  listDate?: string | null,
) {
  if (slot === "inline") return `proposal-${proposalId}`
  return listDate ? `proposal-queue-${proposalId}` : `proposal-${proposalId}`
}

function phoneSafeTop() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--safe-top")
  const value = Number.parseFloat(raw)
  return Number.isFinite(value) ? value : 0
}

function headerBottom(node: HTMLElement) {
  if (window.matchMedia("(max-width: 767px)").matches) {
    const compact = document.querySelector("[data-trip-compact]")
    if (compact instanceof HTMLElement) {
      const bottom = compact.getBoundingClientRect().bottom
      if (bottom > 8) return bottom
    }
    return 96 + phoneSafeTop()
  }
  const scroller = node.closest("[data-trip-scroll]")
  if (scroller instanceof HTMLElement) {
    const toolbar = scroller.querySelector("[data-trip-toolbar]")
    if (toolbar instanceof HTMLElement) {
      const position = getComputedStyle(toolbar).position
      if (position === "sticky" || position === "fixed") {
        return toolbar.getBoundingClientRect().bottom
      }
    }
    return scroller.getBoundingClientRect().top
  }
  return 0
}

export function revealProposalNotice() {
  const scroller = document.querySelector("[data-trip-scroll]")
  if (scroller instanceof HTMLElement) {
    scroller.scrollTo({ top: 0, behavior: "auto" })
  }
  const notice = document.querySelector(".proposal-notice, .trip-toolbar [role='status']")
  if (notice instanceof HTMLElement) {
    notice.scrollIntoView({ block: "nearest" })
  }
}

function landOnProposal(proposalId: string, settle: boolean) {
  const node =
    document.getElementById(`proposal-${proposalId}`) ??
    document.getElementById(`proposal-queue-${proposalId}`)
  if (!(node instanceof HTMLElement)) return false
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const scroller = node.closest("[data-trip-scroll]")
  const gap = 12
  const behavior = reduce || settle ? "auto" : "smooth"
  if (scroller instanceof HTMLElement) {
    const delta = node.getBoundingClientRect().top - headerBottom(node) - gap
    scroller.scrollTo({
      top: Math.max(0, scroller.scrollTop + delta),
      behavior,
    })
  } else {
    node.scrollIntoView({ block: "center", behavior })
  }
  node.focus({ preventScroll: true })
  return true
}

export function useProposalLand(proposalId: string | null | undefined, ready: boolean) {
  useEffect(() => {
    if (!proposalId || !ready) return
    let cancelled = false
    let tries = 0
    const tick = () => {
      if (cancelled) return
      if (landOnProposal(proposalId, tries > 0)) {
        tries += 1
        if (tries < 12) window.setTimeout(tick, 50)
        return
      }
      if (tries >= 20) return
      tries += 1
      window.setTimeout(tick, 50)
    }
    tick()
    return () => {
      cancelled = true
    }
  }, [proposalId, ready])
}

function proposedByLine(row: ProposalCardModel) {
  const host = row.host?.trim() ?? ""
  if (host && host !== "website") {
    return `Proposed by ${row.proposedByName} · ${host}`
  }
  return `Proposed by ${row.proposedByName}`
}

function pendingLine(row: ProposalCardModel) {
  if (row.pendingForName?.trim()) {
    return `${row.pendingForName.trim()} still needs to confirm`
  }
  return "Someone else still needs to confirm"
}

function headingFor(kind: ProposalKind, summary: string) {
  if (kind === "plan_update") return "Plan change"
  if (kind === "plan_remove") return "Remove plan"
  if (kind === "plan_add") return "New plan"
  if (kind === "trip_archive") return "Archive trip"
  if (kind === "trip_update") return "Trip change"
  if (kind === "trip_add") return "New trip"
  return summary
}

export function ProposalCard({
  row,
  highlighted = false,
  anchorId,
  onConfirm,
  onDismiss,
}: {
  row: ProposalCardModel
  highlighted?: boolean
  anchorId: string
  onConfirm: (proposalId: string) => void
  onDismiss: (proposalId: string) => void
}) {
  const update = row.kind === "plan_update"
  return (
    <article
      id={anchorId}
      tabIndex={highlighted ? -1 : undefined}
      data-proposal-card={row.proposalId}
      data-highlighted={highlighted ? "true" : undefined}
      className={cn("proposal-card", highlighted && "proposal-card--landed")}
      aria-label={`${proposedByLine(row)}. ${row.summary}`}
    >
      <p className="proposal-card__pill">{proposedByLine(row)}</p>
      <h3 className="proposal-card__title">{headingFor(row.kind, row.summary)}</h3>
      <p className="proposal-card__summary">{row.summary}</p>
      <p className="proposal-card__pending">{pendingLine(row)}</p>
      {row.diffs.length > 0 ? (
        <dl className="proposal-card__diffs">
          {row.diffs.map((diff) => (
            <div key={diff.key} className="proposal-card__diff">
              <dt>{diff.label}</dt>
              {update ? (
                <>
                  <dd className="proposal-card__before">{diff.before || "Empty"}</dd>
                  <dd className="proposal-card__after">{diff.after || "Empty"}</dd>
                </>
              ) : (
                <dd className="proposal-card__after">{diff.after}</dd>
              )}
            </div>
          ))}
        </dl>
      ) : null}
      {row.viewer ? (
        <p className="proposal-card__status" role="status">
          Waiting for a writer to confirm
        </p>
      ) : row.canConfirm || row.canDismiss ? (
        <div className="proposal-card__actions">
          {row.canConfirm ? (
            <button type="button" className="proposal-card__confirm" onClick={() => onConfirm(row.proposalId)}>
              Confirm
            </button>
          ) : null}
          {row.canDismiss ? (
            <button type="button" className="proposal-card__dismiss" onClick={() => onDismiss(row.proposalId)}>
              Dismiss
            </button>
          ) : null}
        </div>
      ) : (
        <p className="proposal-card__status" role="status">
          {row.canConfirm ? "Waiting for confirm" : "Waiting on someone else"}
        </p>
      )}
    </article>
  )
}
