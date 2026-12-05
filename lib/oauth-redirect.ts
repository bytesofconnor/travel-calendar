const PRODUCTION_ORIGINS = new Set([
  "https://jauntcal.app",
  "https://www.jauntcal.app",
])

export const LOCAL_AUTH_ORIGIN = "http://localhost:59316"

/**
 * Path Convex Auth should return to after Google.
 * jauntcal.app and www.jauntcal.app stay a path so the live SITE_URL callback
 * accepts the return. A legacy host, a preview host, and localhost stay a
 * path too, so the return is SITE_URL. travelcalendar.space 308s to
 * https://jauntcal.app before sign-in.
 */
export function oauthRedirectTo(href: string): string {
  const url = new URL(href)
  url.searchParams.delete("code")
  url.hash = ""
  return `${url.pathname}${url.search}`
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
