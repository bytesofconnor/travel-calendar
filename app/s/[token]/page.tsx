import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ConvexHttpClient } from "convex/browser"

import { PublicTripScreen } from "@/components/public-trip-screen"
import { api } from "@/convex/_generated/api"
import type { PublicTripShare } from "@/lib/share-link/public"
import { reviewPublicTrip } from "@/lib/share-link/review"
import { isShareToken } from "@/lib/share-link/token"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "View-only trip",
  robots: { index: false, follow: false },
}

async function loadPublicTrip(token: string, theme: string | null): Promise<PublicTripShare | null> {
  if (!isShareToken(token)) return null
  if (process.env.UI_REVIEW === "1") {
    const fixture = reviewPublicTrip(token, theme)
    if (fixture) return fixture
    if (token.startsWith("LisbonShare")) return null
  }
  const url = process.env.NEXT_PUBLIC_CONVEX_URL
  if (!url) return null
  try {
    const convex = new ConvexHttpClient(url)
    return (await convex.query(api.tripShareLinks.getByShareToken, { token })) as PublicTripShare | null
  } catch {
    return null
  }
}

export default async function ShareTripPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ theme?: string | string[]; today?: string | string[] }>
}) {
  const { token } = await params
  const query = await searchParams
  const theme = typeof query.theme === "string" ? query.theme : null
  const today = typeof query.today === "string" ? query.today : null
  const trip = await loadPublicTrip(token, theme)
  if (!trip) notFound()
  return <PublicTripScreen trip={trip} today={process.env.UI_REVIEW === "1" ? today : null} />
}
