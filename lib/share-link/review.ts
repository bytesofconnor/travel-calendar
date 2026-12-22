import type { PublicTripShare } from "./public.ts"

export const REVIEW_SHARE_TOKEN = "LisbonShareViewPlaywrightToken0000000000000"
export const REVIEW_SHARE_TOKEN_REVOKED = "LisbonShareRevokedPlaywrightTok000000000000"
export const REVIEW_SHARE_TOKEN_ROTATED = "LisbonShareRotatedPlaywrightTok000000000000"

export const REVIEW_PUBLIC_TRIP: PublicTripShare = {
  name: "Lisbon '26",
  startDate: "2026-11-18",
  endDate: "2026-11-24",
  themePack: null,
  members: [
    { displayName: "Blake Noodleman", initials: "BN" },
    { displayName: "Marcus Pringle", initials: "MP" },
    { displayName: "Gus Butterfield", initials: "GB" },
    { displayName: "Tilly Fizz", initials: "TF" },
  ],
  items: [
    {
      id: "item_flight",
      title: "TAP to Lisbon",
      startDate: "2026-11-18",
      endDate: "2026-11-18",
      location: "SFO",
      locationTo: "LIS",
      planType: "flight",
      travelMode: "flight",
      startTime: "16:40",
      endTime: "10:55",
      startTimeZone: "America/Los_Angeles",
      endTimeZone: "Europe/Lisbon",
      going: ["Blake Noodleman", "Marcus Pringle", "Gus Butterfield", "Tilly Fizz"],
    },
    {
      id: "item_stay",
      title: "Alfama apartment",
      startDate: "2026-11-18",
      endDate: "2026-11-24",
      location: "Alfama, Lisbon",
      planType: "stay",
      linkLabel: "Stay",
      linkUrl: "https://www.airbnb.com/h/alfama-apartment",
      place: {
        name: "Alfama, Lisbon",
        lat: 38.712,
        lng: -9.13,
        country: "PT",
        timeZone: "Europe/Lisbon",
      },
      going: ["Blake Noodleman", "Marcus Pringle", "Gus Butterfield", "Tilly Fizz"],
    },
    {
      id: "item_place",
      title: "Time Out Market",
      startDate: "2026-11-19",
      endDate: "2026-11-19",
      location: "Cais do Sodré",
      planType: "place",
      going: ["Blake Noodleman", "Marcus Pringle"],
    },
    {
      id: "item_tiles",
      title: "Tile museum",
      startDate: "2026-11-20",
      endDate: "2026-11-20",
      location: "Azulejo",
      planType: "place",
      going: ["Marcus Pringle"],
    },
    {
      id: "item_fado",
      title: "Fado night",
      startDate: "2026-11-21",
      endDate: "2026-11-21",
      location: "Alfama",
      planType: "place",
      going: ["Marcus Pringle", "Gus Butterfield"],
    },
  ],
}

export function reviewPublicTrip(token: string, themePack: string | null): PublicTripShare | null {
  if (token === REVIEW_SHARE_TOKEN_REVOKED || token === REVIEW_SHARE_TOKEN_ROTATED) return null
  if (token !== REVIEW_SHARE_TOKEN) return null
  if (themePack === "golden-hour" || themePack === "dusk-rose" || themePack === "coastal-infra" || themePack === "sage-coast") {
    return { ...REVIEW_PUBLIC_TRIP, themePack }
  }
  return REVIEW_PUBLIC_TRIP
}
