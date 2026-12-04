import Link from "next/link"

import { JauntHomeMark } from "@/components/jaunt-mark"
import { brand } from "@/lib/brand"

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center text-foreground">
      <JauntHomeMark />
      <div className="space-y-2">
        <h1 className="text-2xl font-medium tracking-tight">That page is not here.</h1>
        <p className="max-w-sm text-base leading-6 text-muted-foreground">
          The link does not match a page on {brand.name}.
        </p>
      </div>
      <Link href="/" className="jaunt-home min-w-0 px-4 text-sm font-semibold">
        Back to {brand.name}
      </Link>
    </main>
  )
}
