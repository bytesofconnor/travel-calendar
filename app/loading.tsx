import { JauntTile } from "@/components/jaunt-mark"
import { brand } from "@/lib/brand"

export default function Loading() {
  return (
    <main className="flex h-dvh items-center justify-center bg-background">
      <div role="status" aria-live="polite" aria-label={`Loading ${brand.name}`} className="flex flex-col items-center">
        <JauntTile className="jaunt-splash" />
      </div>
    </main>
  )
}
