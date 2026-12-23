import { NextResponse } from "next/server"

import { geocodePlaceName } from "@/lib/photon-geocode"
import { cachedJson } from "@/lib/server-cache"
import { privacySafeGeocodeQuery } from "@/lib/trip-location-map"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const q = privacySafeGeocodeQuery(url.searchParams.get("q") ?? "")
  if (!q) {
    return NextResponse.json({ point: null })
  }
  const key = `geocode|${q.toLowerCase()}`
  try {
    const point = await cachedJson(key, () => geocodePlaceName(q))
    return NextResponse.json({ point })
  } catch {
    return NextResponse.json({ point: null })
  }
}
