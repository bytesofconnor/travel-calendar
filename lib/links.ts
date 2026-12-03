export type TextPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string }

const TRAILING = /[),.;:!?]+$/

export function httpUrl(value: string): URL | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    return url
  } catch {
    return null
  }
}

export function linkHost(url: URL): string {
  return url.hostname.replace(/^www\./i, "")
}

export function displayLink(url: string, label?: string): { href: string; text: string } | null {
  const parsed = httpUrl(url)
  if (!parsed) return null
  const given = label?.trim() ?? ""
  const generic =
    given.length === 0 ||
    /^(link|booking)$/i.test(given) ||
    given === url.trim() ||
    /^https?:\/\//i.test(given)
  return { href: parsed.toString(), text: generic ? linkHost(parsed) : given }
}

export function linkify(value: string): TextPart[] {
  const parts: TextPart[] = []
  const pattern = /https?:\/\/[^\s<>"']+/gi
  let last = 0
  for (const match of value.matchAll(pattern)) {
    const raw = match[0]
    const index = match.index ?? 0
    const trimmed = raw.replace(TRAILING, "")
    const parsed = httpUrl(trimmed)
    if (index > last) parts.push({ kind: "text", text: value.slice(last, index) })
    if (!parsed) {
      parts.push({ kind: "text", text: raw })
    } else {
      parts.push({ kind: "link", text: linkHost(parsed), href: parsed.toString() })
      const tail = raw.slice(trimmed.length)
      if (tail) parts.push({ kind: "text", text: tail })
    }
    last = index + raw.length
  }
  if (last < value.length) parts.push({ kind: "text", text: value.slice(last) })
  if (parts.length === 0) parts.push({ kind: "text", text: value })
  return parts
}
