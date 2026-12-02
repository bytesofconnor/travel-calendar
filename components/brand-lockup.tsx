import { BRAND_NAME } from "@/shared/brand"

type BrandLockupProps = {
  tone?: "paper" | "ink"
  className?: string
}

export function DorasMark({ className }: { className?: string }) {
  return (
    <svg className={className ?? "brand-lockup__mark"} viewBox="0 0 100 100" aria-hidden="true">
      <path className="doras-ink" d="M18 92 V44 A32 32 0 0 1 82 44 V92" fill="none" stroke="currentColor" strokeWidth="7" />
      <path className="doras-ink" d="M8 92 H92" fill="none" stroke="currentColor" strokeWidth="7" />
      <g className="doras-sun">
        <path d="M36 88.5 A14 14 0 0 1 64 88.5 Z" fill="currentColor" />
        <path d="M33.55 79.00 L26.62 75.00" fill="none" stroke="currentColor" strokeWidth="4.5" />
        <path d="M40.50 72.05 L36.50 65.12" fill="none" stroke="currentColor" strokeWidth="4.5" />
        <path d="M50.00 69.50 L50.00 61.50" fill="none" stroke="currentColor" strokeWidth="4.5" />
        <path d="M59.50 72.05 L63.50 65.12" fill="none" stroke="currentColor" strokeWidth="4.5" />
        <path d="M66.45 79.00 L73.38 75.00" fill="none" stroke="currentColor" strokeWidth="4.5" />
      </g>
    </svg>
  )
}

export function BrandLockup({ tone = "paper", className }: BrandLockupProps) {
  const classes = ["brand-lockup", tone === "ink" ? "brand-lockup--ink" : "brand-lockup--paper"]
  if (className) classes.push(className)
  return (
    <span className={classes.join(" ")}>
      <DorasMark />
      <span className="brand-lockup__word">{BRAND_NAME}</span>
    </span>
  )
}
