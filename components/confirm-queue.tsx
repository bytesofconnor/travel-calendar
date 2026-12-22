"use client"

import { ProposalCard, proposalAnchorId, type ProposalCardModel } from "@/components/proposal-card"

export type ConfirmQueueRow = ProposalCardModel

interface ConfirmQueueProps {
  rows: ConfirmQueueRow[]
  highlightedId?: string | null
  inlineIds?: readonly string[]
  onConfirm: (proposalId: string) => void
  onDismiss: (proposalId: string) => void
}

export function ConfirmQueue({ rows, highlightedId, inlineIds = [], onConfirm, onDismiss }: ConfirmQueueProps) {
  if (rows.length === 0) {
    return null
  }

  const inline = new Set(inlineIds)

  return (
    <section aria-label="Waiting for confirm" className="proposal-queue">
      <ul className="proposal-queue__list">
        {rows.map((row) => {
          const highlighted = highlightedId === row.proposalId && !inline.has(row.proposalId)
          return (
            <li key={row.proposalId}>
              <ProposalCard
                row={row}
                highlighted={highlighted}
                anchorId={proposalAnchorId(row.proposalId, "queue", inline.has(row.proposalId))}
                onConfirm={onConfirm}
                onDismiss={onDismiss}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
