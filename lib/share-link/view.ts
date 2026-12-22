import type { TripItem, TripMember } from "../kanban-store.ts"
import type { PublicTripShare } from "./public.ts"

const TRIP_ID = "share-trip"

export function shareMembers(trip: PublicTripShare): TripMember[] {
  return trip.members.map((member, index) => ({
    tripId: TRIP_ID,
    userId: `share-${index}`,
    role: "viewer",
    displayName: member.displayName,
  }))
}

export function shareItems(trip: PublicTripShare): TripItem[] {
  const members = shareMembers(trip)
  const idByName = new Map(members.map((member) => [member.displayName, member.userId]))
  return trip.items.map((item) => {
    const attendeeIds = item.going.flatMap((name) => {
      const id = idByName.get(name)
      return id ? [id] : []
    })
    const everyone = attendeeIds.length === 0 || attendeeIds.length === members.length
    return {
      id: item.id,
      tripId: TRIP_ID,
      title: item.title,
      startDate: item.startDate,
      endDate: item.endDate,
      location: item.location,
      createdBy: members[0]?.userId ?? "share-0",
      createdAt: "2026-11-01T12:00:00.000Z",
      updatedAt: "2026-11-01T12:00:00.000Z",
      ...(item.locationTo ? { locationTo: item.locationTo } : {}),
      ...(item.planType ? { planType: item.planType } : {}),
      ...(item.travelMode ? { travelMode: item.travelMode } : {}),
      ...(item.place ? { place: item.place } : {}),
      ...(item.placeTo ? { placeTo: item.placeTo } : {}),
      ...(item.linkUrl ? { link: { label: item.linkLabel ?? "Link", url: item.linkUrl } } : {}),
      ...(item.startTime ? { startTime: item.startTime } : {}),
      ...(item.endTime ? { endTime: item.endTime } : {}),
      ...(item.startTimeZone ? { startTimeZone: item.startTimeZone } : {}),
      ...(item.endTimeZone ? { endTimeZone: item.endTimeZone } : {}),
      ...(item.flightCode ? { flightCode: item.flightCode } : {}),
      ...(item.address ? { address: item.address } : {}),
      ...(!everyone ? { attendeeIds } : {}),
    }
  })
}
