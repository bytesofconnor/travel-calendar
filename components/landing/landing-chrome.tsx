"use client"

import { Loader2 } from "lucide-react"

import { brand } from "@/lib/brand"

export function GoogleMark() {
  return (
    <svg className="landing-g" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.28-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function LandingWordmark() {
  return (
    <p className="landing-bar__brand">
      <svg className="landing-bar__mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#121110" />
        <path d="M16 6.5c3.4 0 6.2 2.8 6.2 6.2 0 4.6-6.2 12.1-6.2 12.1S9.8 17.3 9.8 12.7c0-3.4 2.8-6.2 6.2-6.2Z" fill="#F5F2EC" />
        <circle cx="16" cy="12.8" r="2.2" fill="#121110" />
      </svg>
      <span>{brand.name}</span>
    </p>
  )
}

export function LandingGoogleButton({
  onClick,
  busy,
}: {
  onClick: () => void
  busy: boolean
}) {
  return (
    <button type="button" className="landing-primary" onClick={onClick} disabled={busy}>
      {busy ? <Loader2 className="landing-primary__spin animate-spin" aria-hidden="true" /> : <GoogleMark />}
      <span>{busy ? "Redirecting…" : "Sign in with Google"}</span>
    </button>
  )
}
