"use client"

import { useEffect } from "react"

import { cn } from "@/lib/utils"

function hideFocusInsideAriaHidden() {
  const hidden = new Set(document.querySelectorAll<HTMLElement>("[aria-hidden='true']"))
  for (const element of hidden) {
    if (element === document.body || element === document.documentElement) continue
    if (element.closest("[data-menu-inert]")) continue
    if (!element.hasAttribute("data-menu-inert")) {
      element.inert = true
      element.setAttribute("data-menu-inert", "")
    }
  }
  for (const element of document.querySelectorAll<HTMLElement>("[data-menu-inert]")) {
    if (!hidden.has(element)) {
      element.inert = false
      element.removeAttribute("data-menu-inert")
    }
  }
}

export function SkipLink({
  href = "#main-content",
  className,
}: {
  href?: string
  className?: string
}) {
  useEffect(() => {
    hideFocusInsideAriaHidden()
    const observer = new MutationObserver(hideFocusInsideAriaHidden)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-hidden"],
    })
    return () => {
      observer.disconnect()
      for (const element of document.querySelectorAll<HTMLElement>("[data-menu-inert]")) {
        element.inert = false
        element.removeAttribute("data-menu-inert")
      }
    }
  }, [])

  return (
    <a
      href={href}
      className={cn(
        "sr-only focus:not-sr-only focus-visible:not-sr-only focus:absolute focus-visible:absolute focus:left-4 focus-visible:left-4 focus:top-4 focus-visible:top-4 focus:z-[100] focus-visible:z-[100] focus:rounded-full focus-visible:rounded-full focus:bg-primary focus-visible:bg-primary focus:px-4 focus-visible:px-4 focus:py-3 focus-visible:py-3 focus:text-base focus-visible:text-base focus:font-medium focus-visible:font-medium focus:text-primary-foreground focus-visible:text-primary-foreground focus:shadow-lg focus-visible:shadow-lg focus:outline-none focus-visible:outline-none focus:ring-2 focus-visible:ring-2 focus:ring-ring focus-visible:ring-ring focus:ring-offset-2 focus-visible:ring-offset-2",
        className,
      )}
    >
      Skip to main content
    </a>
  )
}
