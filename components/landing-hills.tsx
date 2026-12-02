"use client"

import { useEffect, useRef, useState } from "react"

export function LandingHills() {
  const ref = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    let seen = false
    let visible = document.visibilityState !== "hidden"
    const sync = () => setLive(seen && visible)
    const observer = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? false
      sync()
    })
    observer.observe(node)
    const onVisibility = () => {
      visible = document.visibilityState !== "hidden"
      sync()
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])

  return (
    <div ref={ref} className={live ? "landing-hills is-live" : "landing-hills"} aria-hidden="true">
      <svg className="landing-hills__svg" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMax slice">
        <rect width="1200" height="640" fill="#062818" />
        <path fill="#08321F" d="M0 280 C180 180 320 340 520 230 C740 110 920 280 1200 160 L1200 640 L0 640 Z" />
        <path fill="#0B4528" d="M0 360 C160 250 380 430 620 320 C860 210 1020 380 1200 290 L1200 640 L0 640 Z" />
        <path fill="#0E5C32" d="M0 450 C220 340 420 520 700 410 C920 320 1060 470 1200 390 L1200 640 L0 640 Z" />
        <path fill="#146B38" d="M0 530 C200 460 460 600 740 510 C960 440 1080 560 1200 500 L1200 640 L0 640 Z" />
        <g className="mist mist-1">
          <ellipse cx="240" cy="390" rx="210" ry="26" fill="#F4EDDC" opacity="0.22" />
          <ellipse cx="780" cy="340" rx="260" ry="22" fill="#F4EDDC" opacity="0.16" />
          <ellipse cx="1040" cy="430" rx="180" ry="18" fill="#F4EDDC" opacity="0.14" />
        </g>
        <g className="mist mist-2">
          <ellipse cx="480" cy="470" rx="240" ry="20" fill="#F4EDDC" opacity="0.2" />
          <ellipse cx="920" cy="500" rx="200" ry="16" fill="#F4EDDC" opacity="0.14" />
        </g>
      </svg>
    </div>
  )
}
