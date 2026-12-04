const PRODUCTION_ORIGINS = new Set([
  "https://jauntcal.app",
  "https://www.jauntcal.app",
  "https://travelcalendar.space",
  "https://www.travelcalendar.space",
])

/**
 * Hosts that sign in against the current SITE_URL (`https://www.jauntcal.app`).
 * A path is what that callback already accepts. `www` 308s to the apex and keeps the query.
 */
const SITE_ORIGINS = new Set([
  "https://jauntcal.app",
  "https://www.jauntcal.app",
])

export const LOCAL_AUTH_ORIGIN = "http://localhost:59316"

/**
 * Path Convex Auth should return to after Google.
 * jauntcal.app stays a path so the live SITE_URL callback still accepts it.
 * The old travelcalendar.space hosts are absolute so a sign-in that still
 * starts there returns to that host. Those hosts also redirect to jauntcal.app.
 */
export function oauthRedirectTo(href: string): string {
  const url = new URL(href)
  url.searchParams.delete("code")
  url.hash = ""
  const path = `${url.pathname}${url.search}`
  if (SITE_ORIGINS.has(url.origin) || url.origin === LOCAL_AUTH_ORIGIN) {
    return path
  }
  if (PRODUCTION_ORIGINS.has(url.origin)) {
    return `${url.origin}${path}`
  }
  return path
}

/** Convex Auth `callbacks.redirect`. Always returns an absolute URL. */
export function resolveAuthRedirect(redirectTo: string, siteUrl: string | undefined): string {
  const base = (siteUrl ?? "").replace(/\/$/, "")
  if (redirectTo.startsWith("?") || redirectTo.startsWith("/")) {
    if (!base) throw new Error("SITE_URL is not set")
    return `${base}${redirectTo}`
  }
  let url: URL
  try {
    url = new URL(redirectTo)
  } catch {
    throw new Error(`Invalid \`redirectTo\` ${redirectTo} for configured SITE_URL: ${base}`)
  }
  if (url.username || url.password) {
    throw new Error(`Invalid \`redirectTo\` ${redirectTo} for configured SITE_URL: ${base}`)
  }
  const localOk = url.origin === LOCAL_AUTH_ORIGIN && base === LOCAL_AUTH_ORIGIN
  if (!PRODUCTION_ORIGINS.has(url.origin) && !localOk) {
    throw new Error(`Invalid \`redirectTo\` ${redirectTo} for configured SITE_URL: ${base}`)
  }
  url.hash = ""
  url.searchParams.delete("code")
  return `${url.origin}${url.pathname}${url.search}`
}
