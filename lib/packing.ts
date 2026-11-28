export type PackRecord = {
  id: string
  label: string
  isChecked: boolean
  planId?: string | null
  assigneeUserId?: string | null
  sortOrder: number
}

export type PackPlan = {
  id: string
  title: string
  startDate: string
  endDate: string
  notes?: string
}

export type PackSuggestion = {
  label: string
  reason: string
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function reasonDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  return `${MONTHS[Number(match[2]) - 1]} ${Number(match[3])}`
}

const RAIN = "Rain jacket"
const SHOULDERS = "Covered shoulders"
const SUNSCREEN = "Sunscreen"

export function packLeft(items: readonly PackRecord[]) {
  return items.filter((item) => !item.isChecked).length
}

export function bringToday(items: readonly PackRecord[], plans: readonly PackPlan[], date: string) {
  const onDay = new Set(
    plans.filter((plan) => plan.startDate <= date && date <= plan.endDate).map((plan) => plan.id),
  )
  return items
    .filter((item) => item.planId && onDay.has(item.planId))
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

export function packSuggestions({
  plans,
  readings,
  labels,
  dismissed,
}: {
  plans: readonly PackPlan[]
  readings: readonly { date: string; precip: number }[]
  labels: readonly string[]
  dismissed: readonly string[]
}): PackSuggestion[] {
  const have = new Set([...labels, ...dismissed].map((label) => label.trim().toLowerCase()))
  const found: PackSuggestion[] = []
  const rain = readings.find((reading) => reading.precip >= 30)
  if (rain && !have.has(RAIN.toLowerCase())) {
    found.push({ label: RAIN, reason: `${rain.precip}% rain · ${reasonDate(rain.date)}` })
  }
  const temple = plans.find((plan) => /temple/i.test(`${plan.title} ${plan.notes ?? ""}`))
  if (temple && !have.has(SHOULDERS.toLowerCase())) {
    found.push({ label: SHOULDERS, reason: temple.title })
  }
  const beach = plans.find((plan) => /beach/i.test(`${plan.title} ${plan.notes ?? ""}`))
  if (beach && !have.has(SUNSCREEN.toLowerCase())) {
    found.push({ label: SUNSCREEN, reason: beach.title })
  }
  return found.slice(0, 2)
}
