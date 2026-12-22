"use client"

import { Check, Copy, Users } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { TripMember } from "@/lib/kanban-store"
import { shareUrl } from "@/lib/share-link/token"
import { inviteCopy } from "@/lib/travelers"

interface ShareTripDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripName: string
  inviteCode: string
  inviteUrl: string
  members: TripMember[]
  currentUserId?: string
  canManageReadOnly?: boolean
  readOnlyToken?: string | null
  readOnlyBusy?: boolean
  onEnableReadOnly?: () => Promise<void> | void
  onRevokeReadOnly?: () => Promise<void> | void
  onRotateReadOnly?: () => Promise<void> | void
}

export function ShareTripDialog({
  open,
  onOpenChange,
  tripName,
  inviteCode,
  inviteUrl,
  members,
  currentUserId,
  canManageReadOnly = false,
  readOnlyToken = null,
  readOnlyBusy = false,
  onEnableReadOnly,
  onRevokeReadOnly,
  onRotateReadOnly,
}: ShareTripDialogProps) {
  const [copied, setCopied] = useState<"link" | "code" | "read" | null>(null)
  const copyText = inviteCopy(tripName, members, currentUserId)
  const readOnlyHref =
    readOnlyToken && typeof window !== "undefined" ? shareUrl(readOnlyToken, window.location.origin) : null

  async function copy(value: string, kind: "link" | "code" | "read") {
    await navigator.clipboard.writeText(value)
    setCopied(kind)
    window.setTimeout(() => setCopied(null), 1800)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-1.5rem)] w-[min(28rem,calc(100vw-1rem))] min-w-0 flex-col gap-0 overflow-hidden border-border bg-card p-0 text-foreground">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <DialogHeader className="space-y-2 border-b border-border px-6 py-5 pr-16 text-left">
            <DialogTitle className="trip-title text-2xl font-normal leading-tight tracking-tight text-foreground">
              {copyText.title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-foreground">
              {copyText.description}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="invite-link">Invite link</Label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <p
                  id="invite-link"
                  className="min-w-0 flex-1 break-all rounded-xl bg-secondary px-3 py-3 text-sm leading-5 text-foreground"
                >
                  {inviteUrl}
                </p>
                <Button
                  type="button"
                  size="lg"
                  className="btn-together h-11 shrink-0 rounded-xl px-3.5 shadow-none"
                  onClick={() => void copy(inviteUrl, "link")}
                  aria-label={copied === "link" ? "Invite link copied" : "Copy invite link"}
                >
                  {copied === "link" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span className="ml-1.5">{copied === "link" ? "Copied" : "Copy"}</span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="invite-code">Invite code</Label>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary px-4 py-2">
                <code id="invite-code" className="min-w-0 break-all font-mono text-lg tracking-[0.12em] text-foreground uppercase">
                  {inviteCode}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  className="h-11 rounded-lg px-3"
                  onClick={() => void copy(inviteCode, "code")}
                  aria-label={copied === "code" ? "Invite code copied" : "Copy invite code"}
                >
                  {copied === "code" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === "code" ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>

            {canManageReadOnly ? (
              <div className="space-y-3" data-read-only-share="">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Label htmlFor="read-only-link">Read-only link</Label>
                    <p className="mt-1 text-sm leading-6 text-foreground">
                      Anyone with the link can view confirmed plans without signing in.
                    </p>
                  </div>
                  <Switch
                    id="read-only-link"
                    checked={Boolean(readOnlyToken)}
                    disabled={readOnlyBusy}
                    onCheckedChange={(checked) => {
                      if (checked) void onEnableReadOnly?.()
                      else void onRevokeReadOnly?.()
                    }}
                    aria-label="Read-only link"
                  />
                </div>
                {readOnlyHref ? (
                  <div className="space-y-2">
                    <p
                      id="read-only-url"
                      className="min-w-0 break-all rounded-xl bg-secondary px-3 py-3 text-sm leading-5 text-foreground"
                    >
                      {readOnlyHref}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        size="lg"
                        className="btn-together h-11 shrink-0 rounded-xl px-3.5 shadow-none"
                        onClick={() => void copy(readOnlyHref, "read")}
                        aria-label={copied === "read" ? "Read-only link copied" : "Copy link"}
                      >
                        {copied === "read" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        <span className="ml-1.5">{copied === "read" ? "Copied" : "Copy link"}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-11 rounded-xl px-3.5 shadow-none"
                        disabled={readOnlyBusy}
                        onClick={() => void onRotateReadOnly?.()}
                      >
                        Rotate link
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {members.length > 1 ? "Already on this trip" : "On this trip"} ({members.length})
              </div>
              <ul className="space-y-2" aria-label="Trip travelers">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-sm font-semibold ${
                          member.userId === currentUserId ? "bg-foreground text-background" : "bg-background text-foreground"
                        }`}
                        aria-hidden="true"
                      >
                        {member.displayName.trim().charAt(0).toUpperCase() || "?"}
                      </span>
                      <div className="min-w-0 truncate text-sm font-medium text-foreground">
                        {member.displayName}
                        {member.userId === currentUserId ? " (you)" : ""}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
