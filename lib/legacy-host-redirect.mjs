/** Production origin. Legacy hosts 308 here and keep the path and query. */
export const CANONICAL_ORIGIN = "https://jauntcal.app"

/**
 * Hosts that 308 to the canonical origin. Localhost and Vercel preview
 * hosts are absent on purpose: a request on those hosts is the app.
 */
export const LEGACY_HOSTS = ["travelcalendar.space", "www.travelcalendar.space"]

/** Host-keyed permanent redirects for `next.config` `redirects()`. */
export function legacyHostRedirects() {
  return LEGACY_HOSTS.flatMap((host) => [
    {
      source: "/",
      has: [{ type: "host", value: host }],
      destination: `${CANONICAL_ORIGIN}/`,
      permanent: true,
    },
    {
      source: "/:path*",
      has: [{ type: "host", value: host }],
      destination: `${CANONICAL_ORIGIN}/:path*`,
      permanent: true,
    },
  ])
}
