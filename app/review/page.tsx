import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { PairTripScreen } from "@/components/pair-trip-screen"
import { ReviewGallery } from "@/components/review-gallery"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Review",
  robots: { index: false, follow: false },
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    screen?: string | string[]
    theme?: string | string[]
    room?: string | string[]
    member?: string | string[]
    party?: string | string[]
    who?: string | string[]
    today?: string | string[]
    delay?: string | string[]
    name?: string | string[]
    role?: string | string[]
    proposal?: string | string[]
    confirm?: string | string[]
    viewer?: string | string[]
  }>
}) {
  if (process.env.UI_REVIEW !== "1") {
    notFound()
  }

  const params = await searchParams
  const screen = typeof params.screen === "string" ? params.screen : "trip"
  const theme = typeof params.theme === "string" ? params.theme : null
  const delayRaw = typeof params.delay === "string" ? Number(params.delay) : NaN
  const loaderDelay = Number.isFinite(delayRaw) && delayRaw >= 0 && delayRaw <= 10_000 ? delayRaw : null
  const partyRaw = typeof params.party === "string" ? Number(params.party) : NaN
  const party = Number.isInteger(partyRaw) && partyRaw >= 1 && partyRaw <= 10 ? partyRaw : null
  const who = typeof params.who === "string" ? params.who : null
  const today = typeof params.today === "string" ? params.today : null
  const nameRaw = typeof params.name === "string" ? params.name.trim() : ""
  const name = nameRaw.length > 0 && nameRaw.length <= 80 && !/[\u0000-\u001f]/.test(nameRaw) ? nameRaw : null
  const role = params.role === "viewer" ? "viewer" : null
  const proposalId =
    typeof params.proposal === "string" && params.proposal.trim()
      ? params.proposal.trim()
      : typeof params.confirm === "string" && params.confirm.trim()
        ? params.confirm.trim()
        : null
  const viewer = params.viewer === "1" || role === "viewer"
  if (screen === "pair") {
    const room = typeof params.room === "string" ? params.room : ""
    const member = params.member === "partner" ? "partner" : params.member === "owner" ? "owner" : ""
    if (!room || !member) notFound()
    return <PairTripScreen roomId={room} member={member} />
  }

  return (
    <ReviewGallery
      screen={screen}
      theme={theme}
      party={party}
      who={who}
      today={today}
      name={name}
      role={role}
      actorSwitch
      loaderDelay={loaderDelay}
      proposalId={proposalId}
      viewer={viewer}
    />
  )
}
