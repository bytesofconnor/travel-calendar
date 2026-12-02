/**
 * Product name and the only production origin.
 * Set NEXT_PUBLIC_SITE_URL (Next) or SITE_URL (Convex) to override.
 * Change the default below when the public host changes.
 */
const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || ""

export const SITE_ORIGIN = (configuredOrigin || "https://www.travelcalendar.space").replace(/\/$/, "")

export const BRAND_NAME = "Fioru"

export const BRAND_TAGLINE = "One shared calendar for the trip"

export const BRAND_TITLE = `${BRAND_NAME} — ${BRAND_TAGLINE}`

export const BRAND_DESCRIPTION =
  "One shared calendar for the people on a trip. Plan every flight, stay, and day together, from one person to a group of ten."

export function siteHost(origin = SITE_ORIGIN): string {
  return new URL(origin).host
}

/**
 * Host used in calendar event UIDs.
 * A www canonical origin keeps the apex host so existing subscriptions do not duplicate events.
 */
export function calendarUidHost(origin = SITE_ORIGIN): string {
  return siteHost(origin).replace(/^www\./, "")
}
