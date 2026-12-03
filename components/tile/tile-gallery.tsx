"use client"

import { useEffect } from "react"

import { PageInset, PageShell } from "@/components/page-shell"
import { Tile } from "@/components/tile/tile"
import { useTripThemePack } from "@/components/use-trip-theme-pack"
import { brand } from "@/lib/brand"
import { THEME_PACKS, parseThemePack, type ThemePackId } from "@/lib/theme-packs"

import "./tile-gallery.css"

const packs: Array<{ id: ThemePackId | null; label: string }> = [
  { id: null, label: "Default" },
  ...THEME_PACKS.map((pack) => ({ id: pack.id, label: pack.label })),
]

function themeHref(id: ThemePackId | null): string {
  return id ? `/design?theme=${id}` : "/design"
}

export function TileGallery({ theme }: { theme: string | null }) {
  const pack = parseThemePack(theme)
  useTripThemePack(pack)

  useEffect(() => {
    document.documentElement.dataset.uiReady = "true"
    return () => {
      delete document.documentElement.dataset.uiReady
    }
  }, [])

  return (
    <PageShell className="tile-gallery">
      <PageInset>
        <header className="tile-gallery__header">
          <p className="tile-gallery__brand">{brand.name}</p>
          <h1>Tiles</h1>
          <nav className="tile-gallery__themes" aria-label="Theme pack">
            {packs.map((item) => (
              <a
                key={item.label}
                href={themeHref(item.id)}
                aria-current={item.id === pack ? "true" : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </header>

        <section className="tile-gallery__section" aria-labelledby="tile-sizes">
          <h2 id="tile-sizes">Sizes</h2>
          <div className="bento">
            <Tile size="1x1" motion="dither" label="One by one" kicker="1x1" title="Day" body="One day, centered." />
            <Tile size="1x2" label="One by two" kicker="1x2" title="Stay" body="A night that runs long." rail="stay" />
            <Tile
              size="2x1"
              label="Alex is handling this"
              kicker="Who's handling it"
              title="Alex is handling this"
              body={<span className="tile-claim"><span className="tile-claim__dot" aria-hidden="true" />On the trip</span>}
            />
            <Tile size="2x2" label="Vietnam 27" kicker="List" title="Vietnam '27" body={<PlanRows />} footer={<button type="button">Open</button>} />
            <Tile size="4x1" label="June 2027" kicker="Month" title="June 2027" body="The wide row. One tile, the full grid." />
          </div>
        </section>

        <section className="tile-gallery__section" aria-labelledby="tile-variants">
          <h2 id="tile-variants">Variants</h2>
          <div className="bento">
            <Tile size="2x1" variant="light" label="Light tile" kicker="Light" title="Paper tile" body="The default face." />
            <Tile size="2x1" variant="dark" label="Dark tile" kicker="Dark" title="Closing band" body="Quiet contrast. One film stays in the hero." />
            <Tile
              size="2x2"
              variant="hills"
              label="The same hills"
              kicker="Hills"
              title="The same hills."
              media={<span className="tile__still" aria-hidden="true" />}
            />
          </div>
        </section>

        <section className="tile-gallery__section" aria-labelledby="tile-states">
          <h2 id="tile-states">States</h2>
          <div className="bento">
            <Tile size="2x1" state="rest" label="Rest" kicker="Rest" title="Street food" rail="ink" />
            <Tile size="2x1" state="hover" label="Hover" kicker="Hover" title="Street food" rail="flight" />
            <Tile size="2x1" state="focus" label="Focus" kicker="Focus" title="Street food" footer={<button type="button">Open</button>} />
            <Tile size="2x1" state="selected" label="Selected" kicker="Selected" title="Street food" rail="stay" />
            <Tile size="2x1" state="empty" label="Empty" kicker="Empty" body="No stay booked." />
            <Tile size="2x1" state="loading" label="Loading" kicker="Loading" title="Loading" />
          </div>
        </section>
      </PageInset>
    </PageShell>
  )
}

function PlanRows() {
  const rows = [
    { day: "Fri 11", name: "SFO to DAD", meta: "10:40", rail: "flight" },
    { day: "Sat 12", name: "Hoi An house", meta: "Stay", rail: "stay" },
    { day: "Sun 13", name: "Beach", meta: "Day", rail: "ink" },
  ]
  return (
    <ul className="tile-rows">
      {rows.map((row) => (
        <li key={row.name} data-rail={row.rail}>
          <span>{row.day}</span>
          <span>{row.name}</span>
          <span>{row.meta}</span>
        </li>
      ))}
    </ul>
  )
}
