import { ConvexTripCalendarApp } from "@/components/convex-trip-calendar-app"

interface PageProps {
  searchParams?: Promise<{
    join?: string
  }>
}

export default async function NewTripPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams
  return <ConvexTripCalendarApp joinCode={resolvedSearchParams?.join} start="create" />
}
