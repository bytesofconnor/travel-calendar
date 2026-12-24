import { travelRouteArc, type TravelRouteArc, type TravelRouteSource } from "@/lib/travel-route-arc"

const MODE_MARK: Record<TravelRouteArc["mode"], string> = {
  flight: "M12 3.2 13.4 9l6.4 2.1v1.6L13.4 11l-.5 5.2 2.2 1.5v1.3L12 17.8 8.9 19v-1.3l2.2-1.5L10.6 11 4.2 12.7V11.1L10.6 9 12 3.2Z",
  train:
    "M8 4.5h8c1.4 0 2.5 1.1 2.5 2.5v8.2c0 1-.6 1.9-1.5 2.3L18.2 20h-1.7l-.8-1.6H8.3L7.5 20H5.8l1.2-2.5c-.9-.4-1.5-1.3-1.5-2.3V7c0-1.4 1.1-2.5 2.5-2.5Zm.4 2.2v3.1h7.2V6.7H8.4Zm.7 8.1a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Zm5.8 0a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Z",
  transit:
    "M7.2 5h9.6c1.2 0 2.2 1 2.2 2.2v8.1c0 .9-.5 1.7-1.3 2.1L18.6 20h-1.6l-.7-1.5H7.7L7 20H5.4l.9-2.6A2.3 2.3 0 0 1 5 15.3V7.2C5 6 6 5 7.2 5Zm.5 2.1v3.4h8.6V7.1H7.7Zm.8 8.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm7 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  ferry:
    "M4.2 14.2 6 8.8h12l1.8 5.4H4.2Zm1.3 1.6h13c-.4 1.8-2 3.2-4 3.2h-5c-2 0-3.6-1.4-4-3.2ZM11 4.8h2V8h3.2L12 4.2 7.8 8H11V4.8Z",
  drive:
    "M6.2 11.2 7.6 7.4c.2-.6.8-1 1.4-1h6c.6 0 1.2.4 1.4 1l1.4 3.8H19v4.3h-1.2v1.3h-1.7v-1.3H7.9v1.3H6.2v-1.3H5v-4.3h1.2Zm1.7.2h8.2l-.9-2.6H8.8l-.9 2.6Zm.4 3.3a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm7.4 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
}

function RouteMark({ mode }: { mode: TravelRouteArc["mode"] }) {
  return (
    <g className="travel-route-arc__mark" transform="translate(148 12)">
      <circle cx="12" cy="12" r="11" />
      <path d={MODE_MARK[mode]} />
    </g>
  )
}

export function TravelRouteArc({
  item,
  size = "card",
}: {
  item: TravelRouteSource
  size?: "card" | "detail"
}) {
  const route = travelRouteArc(item)
  if (!route) return null
  const meta = [route.duration, route.timezoneShift].filter(Boolean).join("  ·  ")
  const visibleName = [route.origin, route.destination, meta].filter(Boolean).join(" ")
  const dashed = route.mode !== "flight"
  return (
    <span className={`travel-route-arc travel-route-arc--${size}`} data-travel-route-arc={route.mode}>
      <span className="travel-route-arc__ends">
        <span className="travel-route-arc__code travel-route-arc__code--from" title={route.originLabel ?? route.origin}>
          {route.origin}
          {"\u200B"}
        </span>
        <svg
          className="travel-route-arc__svg"
          viewBox="0 0 320 64"
          role="img"
          aria-label={visibleName}
          focusable="false"
        >
          <path
            className={dashed ? "travel-route-arc__path travel-route-arc__path--dash" : "travel-route-arc__path"}
            d="M22 40 C 82 12, 238 12, 298 40"
            fill="none"
          />
          <circle className="travel-route-arc__dot" cx="22" cy="40" r="3.25" />
          <circle className="travel-route-arc__dot" cx="298" cy="40" r="3.25" />
          <path className="travel-route-arc__arrow" d="M292 34.5 302 40 292 45.5" fill="none" />
          <RouteMark mode={route.mode} />
        </svg>
        <span className="travel-route-arc__code travel-route-arc__code--to" title={route.destinationLabel ?? route.destination}>
          {route.destination}
          {"\u200B"}
        </span>
      </span>
      {meta ? (
        <span className="travel-route-arc__meta">
          {meta}
          {"\u200B"}
        </span>
      ) : null}
    </span>
  )
}
