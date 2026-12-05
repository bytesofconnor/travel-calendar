"use client"

import { useCallback, useEffect, useState } from "react"

import { SegmentedControl } from "@/components/ds"
import { faceInitials } from "@/lib/attendees"
import { othersLabel, othersShowName, readAudience, writeAudience, type Audience } from "@/lib/audience"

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
  value: Audience | null
  onChange: (value: Audience) => void
}) {
  return (
    <SegmentedControl
      label="Whose plans"
      value={value}
      onChange={onChange}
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
    <p className="audience-more">
      <span>{othersLabel(count)}</span>
      <span className="audience-more__sep" aria-hidden="true">
        {" · "}
      </span>
      <button type="button" className="audience-more__show" onClick={onShow} aria-label={othersShowName(count)}>
        Show
      </button>
    </p>
  )
}

export type FaceMark = {
  name: string
  hue?: number
}

export function OtherFaces({ people }: { people: readonly FaceMark[] }) {
  if (people.length === 0) return null
  const shown = people.slice(0, 3)
  const extra = people.length - shown.length
  return (
    <span className="audience-faces" aria-hidden="true">
      {shown.map((person, index) => (
        <span
          key={`${person.name}-${index}`}
          className="audience-face"
          data-hue={person.hue === undefined ? undefined : person.hue}
        >
          {faceInitials(person.name)}
        </span>
      ))}
      {extra > 0 ? <span className="audience-extra">+{extra}</span> : null}
    </span>
  )
}
