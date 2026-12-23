export const PHONE_MAP_CAP = 3
export const DESKTOP_MAP_CAP = 4
export const PHONE_MAP_WIDTH = 768

export type MapPoolSlot = {
  id: string
  visible: boolean
  lastUsed: number
  evict: () => string | null
}

export function mapPoolCap(width: number): number {
  return width < PHONE_MAP_WIDTH ? PHONE_MAP_CAP : DESKTOP_MAP_CAP
}

export function createMapPool(options: { cap?: number; now?: () => number } = {}) {
  const now = options.now ?? Date.now
  let cap = options.cap ?? DESKTOP_MAP_CAP
  const live = new Map<string, MapPoolSlot>()

  function oldestEvictable(exceptId?: string): MapPoolSlot | null {
    let chosen: MapPoolSlot | null = null
    for (const slot of live.values()) {
      if (slot.id === exceptId) continue
      if (!chosen) {
        chosen = slot
        continue
      }
      if (slot.visible !== chosen.visible) {
        if (!slot.visible && chosen.visible) chosen = slot
        continue
      }
      if (slot.lastUsed < chosen.lastUsed) chosen = slot
    }
    return chosen
  }

  function evictSlot(slot: MapPoolSlot) {
    live.delete(slot.id)
    slot.evict()
  }

  return {
    cap() {
      return cap
    },
    setCap(next: number) {
      cap = Math.max(1, next)
      while (live.size > cap) {
        const victim = oldestEvictable()
        if (!victim) break
        evictSlot(victim)
      }
    },
    size() {
      return live.size
    },
    ids() {
      return [...live.keys()]
    },
    has(id: string) {
      return live.has(id)
    },
    acquire(id: string, evict: () => string | null, visible = true): boolean {
      const existing = live.get(id)
      if (existing) {
        existing.lastUsed = now()
        existing.visible = visible
        existing.evict = evict
        return true
      }
      while (live.size >= cap) {
        const victim = oldestEvictable(id)
        if (!victim) return false
        evictSlot(victim)
      }
      live.set(id, { id, visible, lastUsed: now(), evict })
      return true
    },
    mark(id: string, visible: boolean) {
      const slot = live.get(id)
      if (!slot) return
      slot.visible = visible
      slot.lastUsed = now()
    },
    release(id: string) {
      live.delete(id)
    },
  }
}

export const sharedMapPool = createMapPool({ cap: DESKTOP_MAP_CAP })
