"use client"

import { useCallback, useEffect, useState } from "react"

import { SegmentedControl } from "@/components/ds"
import { faceInitials } from "@/lib/attendees"
import { othersLabel, readAudience, writeAudience, type Audience } from "@/lib/audience"

export function useAudience(tripId: string | null | undefined) {
  const [audience, setAudience] = useState<Audience>("mine")
  useEffect(() => {
    if (!tripId) return
    // The stored choice is per trip and only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read localStorage after mount
    setAudience(readAudience(tripId))
  }, [tripId])
  const choose = useCallback(
    (next: Audience) => {
      setAudience(next)
      if (tripId) writeAudience(tripId, next)
    },
    [tripId],
  )
  return { audience, choose }
}

export function AudienceToggle({
  value,
  onChange,
}: {
  value: Audience
  onChange: (value: Audience) => void
}) {
  return (
    <SegmentedControl
      label="Whose plans"
      value={value}
      onChange={onChange}
      className="audience-segment"
      options={[
        { value: "mine", label: "Mine" },
        { value: "everyone", label: "Everyone" },
      ]}
    />
  )
}

export function OthersCount({ count, onShow }: { count: number; onShow: () => void }) {
  if (count < 1) return null
  return (
    <button type="button" className="audience-more" onClick={onShow}>
      {othersLabel(count)}
    </button>
  )
}

export function OtherFaces({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null
  const shown = names.slice(0, 3)
  const extra = names.length - shown.length
  return (
    <span className="audience-faces" aria-hidden="true">
      {shown.map((name, index) => (
        <span key={`${name}-${index}`} className="audience-face">
          {faceInitials(name)}
        </span>
      ))}
      {extra > 0 ? <span className="audience-extra">+{extra}</span> : null}
    </span>
  )
}
