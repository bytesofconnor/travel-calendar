export type PackRecord = {
  id: string
  label: string
  isChecked: boolean
  planId?: string | null
  assigneeUserId?: string | null
  sortOrder: number
}

export type MustDraft = {
  id?: string
  label: string
}

const FLIGHT = ["Passport", "Charger"]
const BEACH = ["Swimsuit", "Sunscreen"]

export function packLeft(items: readonly PackRecord[]) {
  return items.filter((item) => !item.isChecked).length
}

export function bringLine(labels: readonly string[]) {
  const clean = labels.map((label) => label.trim()).filter(Boolean)
  if (clean.length === 0) return null
  const shown = clean.slice(0, 2).join(", ")
  const extra = clean.length - 2
  return extra > 0 ? `${shown} +${extra}` : shown
}

export function bringLineForPlan(items: readonly PackRecord[], planId: string) {
  return bringLine(items.filter((item) => item.planId === planId && !item.isChecked).map((item) => item.label))
}

export function mustHaveCount(items: readonly PackRecord[], planId: string) {
  return items.filter((item) => item.planId === planId && !item.isChecked && item.label.trim()).length
}

export function suggestMustHaves({
  type,
  title,
  labels,
}: {
  type: string
  title: string
  labels: readonly string[]
}) {
  const have = new Set(labels.map((label) => label.trim().toLowerCase()))
  const found: string[] = []
  const add = (label: string) => {
    if (have.has(label.toLowerCase()) || found.some((item) => item.toLowerCase() === label.toLowerCase())) return
    found.push(label)
  }
  if (type === "flight") {
    for (const label of FLIGHT) add(label)
  }
  if (/beach/i.test(title)) {
    for (const label of BEACH) add(label)
  }
  return found
}
