"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { agentMcpConfigSnippet, agentMcpTripContext, convexHttpSiteUrl } from "@/lib/agent-mcp-config"
import { cn } from "@/lib/utils"

export type AgentGrantView = {
  id: string
  name: string
  keyPrefix: string
  scopes: Array<"read" | "propose" | "confirm">
  confirmEnabled: boolean
  createdAt: number
  revokedAt?: number
}

export type MintedGrant = AgentGrantView & { token: string }

type AgentsSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripId: string
  tripName: string
  grants: AgentGrantView[]
  minted: MintedGrant | null
  canManage: boolean
  busy?: boolean
  error?: string
  siteUrl?: string
  onCreate: (name: string) => Promise<void> | void
  onSetConfirm: (grantId: string, confirm: boolean) => Promise<void> | void
  onRevoke: (grantId: string) => Promise<void> | void
}

async function writeClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // The browser blocked the clipboard. Fall through to a selection copy.
  }
  try {
    const area = document.createElement("textarea")
    area.value = value
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.append(area)
    area.select()
    const copied = document.execCommand("copy")
    area.remove()
    return copied
  } catch {
    return false
  }
}

function formatCreated(createdAt: number) {
  return new Date(createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function scopeLine(grant: AgentGrantView) {
  return grant.scopes.join(" · ")
}

const invertButton =
  "min-h-11 min-w-11 rounded-none border border-foreground bg-foreground px-4 text-base text-background shadow-none hover:bg-background hover:text-foreground"
const outlineButton =
  "min-h-11 min-w-11 rounded-none border border-foreground bg-background px-4 text-base text-foreground shadow-none hover:bg-foreground hover:text-background dark:border-foreground dark:bg-background dark:hover:bg-foreground dark:hover:text-background"

export function AgentsSheet({
  open,
  onOpenChange,
  tripId,
  tripName,
  grants,
  minted,
  canManage,
  busy = false,
  error = "",
  siteUrl,
  onCreate,
  onSetConfirm,
  onRevoke,
}: AgentsSheetProps) {
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)
  const [mcpOpen, setMcpOpen] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [showSnippet, setShowSnippet] = useState(false)
  const httpSite = convexHttpSiteUrl({ siteUrl })
  const mintedLive =
    minted && grants.find((grant) => grant.id === minted.id)?.revokedAt === undefined ? minted : null
  const snippet = mintedLive
    ? agentMcpConfigSnippet({
        token: mintedLive.token,
        siteUrl: httpSite,
      })
    : ""

  function handleOpenChange(next: boolean) {
    if (!next) {
      setName("")
      setMcpOpen(false)
      setShowToken(false)
      setShowSnippet(false)
    }
    onOpenChange(next)
  }

  async function copyValue(value: string, fallback: "token" | "snippet") {
    const copied = await writeClipboard(value)
    if (copied) {
      toast("Copied")
      return
    }
    if (fallback === "token") setShowToken(true)
    else setShowSnippet(true)
    toast(fallback === "token" ? "Select the token and copy it" : "Select the snippet and copy it")
  }

  async function createGrant() {
    const trimmed = name.trim()
    if (!trimmed || creating) return
    setCreating(true)
    try {
      await onCreate(trimmed)
      setName("")
      setMcpOpen(false)
    } finally {
      setCreating(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[min(92dvh,44rem)] w-full gap-0 overflow-hidden rounded-t-3xl border-border bg-background px-0 pb-[max(1rem,env(safe-area-inset-bottom))] motion-reduce:animate-none motion-reduce:transition-none sm:max-w-md"
        aria-busy={busy}
      >
        <div className="mx-auto flex max-h-[min(92dvh,44rem)] w-full max-w-md min-w-0 flex-col overflow-hidden">
          <div className="shrink-0 bg-background px-5 pt-3 pb-3">
            <div className="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-border" aria-hidden="true" />
            <SheetHeader className="space-y-2 p-0 pr-12 text-left">
              <SheetTitle className="type-display text-2xl tracking-tight text-foreground">
                Agents
              </SheetTitle>
              <SheetDescription className="text-base leading-6 text-muted-foreground">
                Agents on this trip can read the plan and propose changes. Confirm stays off until you turn it on.
              </SheetDescription>
            </SheetHeader>
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 pb-2">

          {canManage ? null : (
            <p className="mt-4 text-base leading-6 text-foreground">
              You can see the agents on this trip. You cannot add, change, or revoke them.
            </p>
          )}

          {error ? (
            <p className="mt-4 text-base leading-6 text-foreground" role="alert">
              {error}
            </p>
          ) : null}

          {mintedLive ? (
            <div className="mt-5 grid min-w-0 gap-2 border border-foreground px-3 py-3">
              <p className="text-base leading-6 text-foreground">
                Copy this token now. It is shown only once.
              </p>
              <p className="break-all text-base leading-6 text-foreground" aria-label="Agent token">
                {mintedLive.token}
              </p>
              {showToken ? (
                <p className="break-all text-base leading-6 text-muted-foreground">
                  Select the token and copy it.
                </p>
              ) : null}
              <Button
                type="button"
                className={cn(invertButton, "w-full")}
                onClick={() => void copyValue(mintedLive.token, "token")}
              >
                Copy token
              </Button>
              <Collapsible open={mcpOpen} onOpenChange={setMcpOpen}>
                <CollapsibleTrigger asChild>
                  <Button type="button" className={cn(outlineButton, "w-full")}>
                    MCP config
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2 grid min-w-0 gap-2">
                  <p className="break-words text-base leading-6 text-foreground">
                    {agentMcpTripContext({ tripName, tripId })}
                  </p>
                  <p className="text-base leading-6 text-muted-foreground">
                    Replace the server path with the absolute path on this computer.
                  </p>
                  <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words border border-foreground px-3 py-3 text-sm leading-6 text-foreground">
                    {snippet}
                  </pre>
                  {showSnippet ? (
                    <p className="text-base leading-6 text-muted-foreground">
                      Select the snippet and copy it.
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    className={cn(outlineButton, "w-full")}
                    onClick={() => void copyValue(snippet, "snippet")}
                  >
                    Copy snippet
                  </Button>
                </CollapsibleContent>
              </Collapsible>
            </div>
          ) : null}

          <ul className="mt-5 grid min-w-0 gap-3" aria-label="Trip agents">
            {grants.length === 0 ? (
              <li className="text-base leading-6 text-muted-foreground">No agents on this trip yet.</li>
            ) : (
              grants.map((grant) => {
                const revoked = grant.revokedAt !== undefined
                return (
                  <li
                    key={grant.id}
                    className="min-w-0 border border-foreground px-3 py-3"
                    data-grant={grant.id}
                  >
                    <p className="break-words text-base font-medium text-foreground">{grant.name}</p>
                    <p className="mt-1 break-words text-base leading-6 text-muted-foreground">
                      {scopeLine(grant)}
                    </p>
                    <p className="mt-1 text-base leading-6 text-muted-foreground">
                      Created {formatCreated(grant.createdAt)}
                      {revoked ? " · Revoked" : ""}
                    </p>
                    {canManage && !revoked ? (
                      <div className="mt-3 grid min-w-0 gap-2">
                        <label className="flex min-h-11 min-w-0 items-center justify-between gap-3">
                          <span className="min-w-0 text-base leading-6 text-foreground">
                            Confirm {grant.confirmEnabled ? "on" : "off"}
                          </span>
                          <Switch
                            checked={grant.confirmEnabled}
                            onCheckedChange={(checked) => void onSetConfirm(grant.id, checked)}
                            aria-label={`Confirm for ${grant.name}`}
                            className="h-11 w-14 rounded-none border border-foreground data-[state=checked]:bg-foreground data-[state=unchecked]:bg-background dark:border-foreground dark:data-[state=unchecked]:bg-background dark:data-[state=checked]:bg-foreground [&>span]:size-5 [&>span]:rounded-none [&>span]:bg-foreground data-[state=checked]:[&>span]:translate-x-7 data-[state=checked]:[&>span]:bg-background"
                          />
                        </label>
                        <p className="text-base leading-6 text-muted-foreground">
                          Turn confirm on to let this agent accept shared-plan changes without waiting on a person.
                        </p>
                        <Button
                          type="button"
                          className={cn(outlineButton, "w-full")}
                          onClick={() => void onRevoke(grant.id)}
                        >
                          Revoke
                        </Button>
                      </div>
                    ) : null}
                  </li>
                )
              })
            )}
          </ul>

          {canManage ? (
            <form
              className="mt-5 grid min-w-0 gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void createGrant()
              }}
            >
              <label className="text-base leading-6 text-foreground" htmlFor="agent-grant-name">
                Agent name
              </label>
              <Input
                id="agent-grant-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Grok Bot or Claude"
                autoComplete="off"
                className="h-11 min-h-11 rounded-none border-foreground text-base shadow-none"
              />
              <Button
                type="submit"
                className={cn(invertButton, "w-full")}
                disabled={!name.trim() || creating || busy}
              >
                Add agent
              </Button>
            </form>
          ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
