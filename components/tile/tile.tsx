import type { ReactNode } from "react"

import {
  tileStates,
  tileVariants,
  type TileSize,
} from "@/lib/design-tokens"

import "./tile.css"

export type TileVariant = (typeof tileVariants)[number]
export type TileState = (typeof tileStates)[number]
export type TileRail = "none" | "flight" | "stay" | "ink"

export function Tile({
  size,
  variant = "light",
  state = "rest",
  rail = "none",
  motion,
  label,
  kicker,
  title,
  body,
  media,
  footer,
}: {
  size: TileSize
  variant?: TileVariant
  state?: TileState
  rail?: TileRail
  motion?: "dither"
  label: string
  kicker?: ReactNode
  title?: ReactNode
  body?: ReactNode
  media?: ReactNode
  footer?: ReactNode
}) {
  const quiet = state === "empty" || state === "loading"
  return (
    <article
      className="tile"
      data-size={size}
      data-variant={variant}
      data-state={state}
      data-rail={rail}
      data-motion={motion}
      aria-label={label}
      aria-busy={state === "loading" ? true : undefined}
    >
      {media && !quiet ? <div className="tile__media">{media}</div> : null}
      <div className="tile__copy">
        {kicker ? <p className="tile__kicker">{kicker}</p> : null}
        {title ? <p className="tile__title">{title}</p> : null}
        {state === "loading" ? (
          <div className="tile__bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        ) : null}
        {state === "empty" ? <p className="tile__prompt">{body ?? "Nothing here."}</p> : null}
        {state !== "empty" && state !== "loading" && body ? <div className="tile__body">{body}</div> : null}
      </div>
      {footer && !quiet ? <div className="tile__footer">{footer}</div> : null}
    </article>
  )
}
