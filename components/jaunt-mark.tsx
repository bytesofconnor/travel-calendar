import Link from "next/link"

import { jauntMarkPath, jauntMarkViewBox, jauntPaper, jauntTile } from "@/lib/jaunt-mark"

export function JauntMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={jauntMarkViewBox} aria-hidden="true">
      <path fill="currentColor" d={jauntMarkPath} />
    </svg>
  )
}

export function JauntTile({ className }: { className?: string }) {
  return (
    <svg className={className ?? "jaunt-tile"} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill={jauntTile} />
      <svg x="4.25" y="4.515" width="23.5" height="22.97" viewBox={jauntMarkViewBox}>
        <path className="jaunt-tile__mark" fill={jauntPaper} d={jauntMarkPath} />
      </svg>
    </svg>
  )
}

export function JauntHomeMark({
  tone = "theme",
  compact = false,
}: {
  tone?: "theme" | "on-dark"
  compact?: boolean
}) {
  const toneClass = tone === "on-dark" ? " jaunt-home--on-dark" : ""
  const sizeClass = compact ? " jaunt-home--compact" : ""
  return (
    <Link href="/" className={`jaunt-home${toneClass}${sizeClass}`} aria-label="Jaunt">
      <JauntMark className="jaunt-home__mark" />
    </Link>
  )
}
