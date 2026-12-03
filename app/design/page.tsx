import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { TileGallery } from "@/components/tile/tile-gallery"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Tiles",
  robots: { index: false, follow: false },
}

export default async function DesignPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string | string[] }>
}) {
  if (process.env.UI_REVIEW !== "1") notFound()
  const params = await searchParams
  const theme = typeof params.theme === "string" ? params.theme : null
  return <TileGallery theme={theme} />
}
