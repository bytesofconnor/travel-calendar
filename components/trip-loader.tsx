"use client"

import { useEffect, useState } from "react"

import { JauntTile } from "@/components/jaunt-mark"

import { PageShell } from "./page-shell"

const REVEAL_MS = 300

export function TripLoader({
  label = "Loading your trip",
  detail,
  revealAfterMs = REVEAL_MS,
}: {
  label?: string
  detail?: string
  revealAfterMs?: number
}) {
  const [shown, setShown] = useState(revealAfterMs <= 0)
  useEffect(() => {
    if (revealAfterMs <= 0) return
    const id = window.setTimeout(() => setShown(true), revealAfterMs)
    return () => window.clearTimeout(id)
  }, [revealAfterMs])

  const spoken = detail ? `${label}. ${detail}` : label

  return (
    <PageShell className="flex h-dvh items-center justify-center overflow-hidden bg-background">
      {shown ? (
        <div role="status" aria-live="polite" aria-label={spoken} className="page-inset page-inset--read flex flex-col items-center text-center">
          <JauntTile className="jaunt-splash" />
          <p aria-hidden="true" className="mt-6 text-base font-medium tracking-tight text-foreground">
            {label}
          </p>
          {detail ? <p aria-hidden="true" className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p> : null}
        </div>
      ) : null}
    </PageShell>
  )
}
