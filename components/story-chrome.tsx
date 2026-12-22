"use client"

import { useEffect, type ReactNode } from "react"
import { UserPlus } from "lucide-react"

import { AudienceToggle } from "@/components/audience-toggle"
import { SegmentedControl } from "@/components/ds"
import { TravelerStack } from "@/components/traveler-stack"
import type { Audience } from "@/lib/audience"
import type { TravelerName } from "@/lib/travelers"

export function StoryChrome({
  mode,
  onModeChange,
  onInvite,
  travelers,
  currentUserId,
  onOpenMembers,
  selectedUserId,
  onSelectPerson,
  menu,
  tools,
  audience,
  onAudience,
  compact = false,
}: {
  mode: "list" | "month"
  onModeChange: (mode: "list" | "month") => void
  onInvite?: () => void
  travelers: readonly TravelerName[]
  currentUserId?: string
  onOpenMembers?: () => void
  selectedUserId?: string | null
  onSelectPerson?: (userId: string) => void
  menu?: ReactNode
  tools?: ReactNode
  audience?: Audience | null
  onAudience?: (audience: Audience) => void
  compact?: boolean
}) {
  useEffect(() => {
    document.documentElement.dataset.uiReady = "true"
  }, [])

  return (
    <div className="story-chrome">
      <div className="story-chrome__controls">
        <div className="story-chrome__segments">
          <SegmentedControl
            label="Calendar view"
            value={mode}
            onChange={onModeChange}
            options={[
              { value: "list", label: "List" },
              { value: "month", label: "Month" },
            ]}
          />
          {onAudience ? (
            <div className="story-chrome__audience">
              <AudienceToggle value={audience ?? null} onChange={onAudience} />
            </div>
          ) : null}
        </div>
        <div className="story-chrome__chips">
          {compact ? null : tools}
          {onInvite || menu ? (
            <div className="story-chrome__cluster flex shrink-0 items-center">
              {onInvite ? (
                <button
                  type="button"
                  className="story-chrome__invite btn-together inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold tracking-tight min-[375px]:px-2.5 min-[431px]:min-w-[4.75rem] min-[431px]:px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--together)]"
                  onClick={onInvite}
                  aria-label="Invite"
                >
                  <UserPlus className="hidden size-4 max-[430px]:block" aria-hidden="true" />
                  <span className="max-[430px]:sr-only">Invite</span>
                </button>
              ) : null}
              {menu}
            </div>
          ) : null}
        </div>
      </div>
      {compact ? null : (
        <TravelerStack
          travelers={travelers}
          currentUserId={currentUserId}
          onOpen={onOpenMembers}
          selectedUserId={selectedUserId}
          onSelectPerson={onSelectPerson}
          className="story-chrome__travelers"
        />
      )}
    </div>
  )
}
