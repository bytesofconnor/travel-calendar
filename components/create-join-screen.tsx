"use client"

import type { ReactNode } from "react"
import { ArrowLeft, Loader2 } from "lucide-react"

import { PageShell } from "@/components/page-shell"
import { SegmentedControl } from "@/components/ds"
import { Input } from "@/components/ui/input"
import { JauntHomeMark } from "@/components/jaunt-mark"

type CreateJoinMode = "create" | "join"

interface CreateJoinScreenProps {
  mode: CreateJoinMode
  onModeChange: (mode: CreateJoinMode) => void
  displayName: string
  onDisplayNameChange: (value: string) => void
  tripName: string
  onTripNameChange: (value: string) => void
  tripStart: string
  onTripStartChange: (value: string) => void
  tripEnd: string
  onTripEndChange: (value: string) => void
  joinInput: string
  onJoinInputChange: (value: string) => void
  isMutating: boolean
  errorMessage: string
  hasTrips: boolean
  onCreate: () => void
  onJoin: () => void
  onBackToTrips?: () => void
  onSignOut: () => void
  notice?: ReactNode
}

export function CreateJoinScreen({
  mode,
  onModeChange,
  displayName,
  onDisplayNameChange,
  tripName,
  onTripNameChange,
  tripStart,
  onTripStartChange,
  tripEnd,
  onTripEndChange,
  joinInput,
  onJoinInputChange,
  isMutating,
  errorMessage,
  hasTrips,
  onCreate,
  onJoin,
  onBackToTrips,
  onSignOut,
  notice,
}: CreateJoinScreenProps) {
  const canCreate = Boolean(displayName.trim() && tripName.trim() && tripStart && tripEnd)
  const canJoin = Boolean(displayName.trim() && joinInput.trim())

  return (
    <PageShell className="create-join">
      {notice}
      <header className="create-join__mast-bar">
        <JauntHomeMark />
        {hasTrips && onBackToTrips ? (
          <button type="button" onClick={onBackToTrips} className="create-join__nav">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Trips
          </button>
        ) : null}
        <button type="button" onClick={onSignOut} className="create-join__nav create-join__nav--quiet">
          Sign out
        </button>
      </header>

      <div className="create-join__body">
        <h1 className="create-join__title">{mode === "join" ? "Join a trip" : "Start a trip"}</h1>
        <SegmentedControl
          value={mode}
          onChange={onModeChange}
          label="Create or join"
          options={[
            { value: "create", label: "Create" },
            { value: "join", label: "Join" },
          ]}
        />

        <form
          className="create-join__form"
          onSubmit={(event) => {
            event.preventDefault()
            if (mode === "create") {
              if (canCreate) onCreate()
              return
            }
            if (canJoin) onJoin()
          }}
        >
          <label className="create-join__control">
            <span className="create-join__label">Your name</span>
            <Input
              value={displayName}
              onChange={(event) => onDisplayNameChange(event.target.value)}
              autoComplete="name"
              placeholder="What everyone on the trip sees"
              className="create-join__field h-11 min-h-11 border-0 bg-secondary/50 text-base shadow-none md:text-base"
            />
          </label>

          {mode === "create" ? (
            <>
              <label className="create-join__control">
                <span className="create-join__label">Trip name</span>
                <Input
                  value={tripName}
                  onChange={(event) => onTripNameChange(event.target.value)}
                  placeholder="Our trip"
                  className="create-join__field h-11 min-h-11 border-0 bg-secondary/50 text-base shadow-none md:text-base"
                />
              </label>
              <div className="create-join__dates">
                <label className="create-join__control">
                  <span className="create-join__label">Start</span>
                  <Input
                    type="date"
                    value={tripStart}
                    onChange={(event) => onTripStartChange(event.target.value)}
                    className="create-join__field h-11 min-h-11 border-0 bg-secondary/50 text-base shadow-none md:text-base"
                  />
                </label>
                <label className="create-join__control">
                  <span className="create-join__label">End</span>
                  <Input
                    type="date"
                    value={tripEnd}
                    min={tripStart}
                    onChange={(event) => onTripEndChange(event.target.value)}
                    className="create-join__field h-11 min-h-11 border-0 bg-secondary/50 text-base shadow-none md:text-base"
                  />
                </label>
              </div>
            </>
          ) : (
            <label className="create-join__control">
              <span className="create-join__label">Invite code</span>
              <Input
                value={joinInput}
                onChange={(event) => onJoinInputChange(event.target.value.toLowerCase())}
                placeholder="Paste code"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className="create-join__field create-join__field--code h-11 min-h-11 border-0 bg-secondary/50 text-base shadow-none md:text-base"
                aria-describedby="join-code-hint"
              />
              <span id="join-code-hint" className="create-join__hint">
                From their Invite link or invite sheet.
              </span>
            </label>
          )}

          {errorMessage ? (
            <p className="create-join__error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            className="create-join__submit"
            disabled={isMutating || (mode === "create" ? !canCreate : !canJoin)}
          >
            {isMutating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {isMutating ? (mode === "create" ? "Creating…" : "Joining…") : mode === "create" ? "Create trip" : "Join trip"}
          </button>
        </form>
      </div>
    </PageShell>
  )
}
