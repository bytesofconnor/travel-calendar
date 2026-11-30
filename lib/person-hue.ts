export const PERSON_HUE_COUNT = 8

export type HueMember = {
  userId: string
  joinedAt?: number
}

export function hueIndex(joinIndex: number): number {
  if (!Number.isFinite(joinIndex) || joinIndex < 0) return 0
  return Math.floor(joinIndex) % PERSON_HUE_COUNT
}

export function hueFor(userId: string, members: readonly HueMember[]): number {
  const ranked = members.map((member, index) => ({ member, index }))
  ranked.sort((left, right) => {
    const a = left.member.joinedAt
    const b = right.member.joinedAt
    if (typeof a === "number" && typeof b === "number") {
      if (a !== b) return a - b
      if (left.member.userId !== right.member.userId) return left.member.userId < right.member.userId ? -1 : 1
    }
    return left.index - right.index
  })
  const at = ranked.findIndex((entry) => entry.member.userId === userId)
  return hueIndex(at >= 0 ? at : 0)
}
