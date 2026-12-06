"use client"

import { ExternalLink } from "lucide-react"

import { linkify } from "@/lib/links"

export function LinkedNote({ text, className }: { text: string; className?: string }) {
  const parts = linkify(text)
  return (
    <p className={className}>
      {parts.map((part, index) =>
        part.kind === "link" ? (
          <a
            key={`${part.href}-${index}`}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="plan-detail__link"
            onClick={(event) => event.stopPropagation()}
          >
            {part.text}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <span key={`${index}-${part.text.slice(0, 16)}`}>{part.text}</span>
        ),
      )}
    </p>
  )
}
