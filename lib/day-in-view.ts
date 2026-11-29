const ISO = /^\d{4}-\d{2}-\d{2}$/

export function readDayInView(root?: ParentNode): string | null {
  const scope = root ?? (typeof document === "undefined" ? null : document)
  if (!scope) return null
  const scroller = scope.querySelector("[data-trip-scroll]")
  if (!(scroller instanceof HTMLElement)) return null
  const view = scroller.getBoundingClientRect()
  const toolbar = scroller.querySelector("[data-trip-toolbar]")
  const line =
    toolbar instanceof HTMLElement && getComputedStyle(toolbar).position === "sticky"
      ? toolbar.getBoundingClientRect().bottom
      : view.top
  const monthBody = scroller.querySelector(".month-body")
  const monthOpen =
    monthBody instanceof HTMLElement &&
    getComputedStyle(monthBody).display !== "none" &&
    monthBody.getClientRects().length > 0
  const nodes = monthOpen
    ? [...scroller.querySelectorAll<HTMLElement>('.month-day[data-outside="false"]')]
    : [...scroller.querySelectorAll<HTMLElement>("[data-day-header]")]
  let best: { iso: string; top: number; left: number } | null = null
  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1 || rect.bottom <= line || rect.top >= view.bottom) continue
    const iso = monthOpen ? node.id.replace(/^month-day-/, "") : (node.getAttribute("data-day-header") ?? "")
    if (!ISO.test(iso)) continue
    const higher = best !== null && rect.top < best.top - 0.5
    const sameRow = best !== null && Math.abs(rect.top - best.top) <= 0.5 && rect.left < best.left
    if (!best || higher || sameRow) best = { iso, top: rect.top, left: rect.left }
  }
  return best?.iso ?? null
}
