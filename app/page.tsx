import { ConvexTripCalendarApp } from "@/components/convex-trip-calendar-app"
import { proposalIdFromSearch } from "@/shared/confirmCopy"

interface PageProps {
  searchParams?: Promise<{
    join?: string
    confirm?: string
    proposal?: string
    trip?: string
    plan?: string
    who?: string
  }>
}

export default async function Page({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams
  const joinCode = resolvedSearchParams?.join
  const proposalId = proposalIdFromSearch(resolvedSearchParams)
  const tripId = resolvedSearchParams?.trip
  const planId = resolvedSearchParams?.plan
  const who = resolvedSearchParams?.who

  return (
    <ConvexTripCalendarApp
      joinCode={joinCode}
      proposalId={proposalId}
      tripId={tripId}
      planId={planId}
      who={who}
    />
  )
}
