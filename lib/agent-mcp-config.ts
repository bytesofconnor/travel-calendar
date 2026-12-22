export function convexHttpSiteUrl(input?: {
  siteUrl?: string | null
  convexUrl?: string | null
}): string {
  const explicit = (input?.siteUrl ?? process.env.NEXT_PUBLIC_CONVEX_SITE_URL ?? "").trim()
  if (explicit) {
    return explicit.replace(/\/$/, "")
  }
  const cloud = (input?.convexUrl ?? process.env.NEXT_PUBLIC_CONVEX_URL ?? "").trim().replace(/\/$/, "")
  return cloud.replace(/\.convex\.cloud\b/, ".convex.site")
}

export function agentMcpConfigSnippet(input: {
  token: string
  siteUrl: string
}): string {
  const config = {
    mcpServers: {
      "travel-calendar": {
        command: "node",
        args: ["/ABSOLUTE/PATH/travel-calendar/mcp/travel-calendar/server.mjs"],
        env: {
          TRAVEL_CALENDAR_SITE_URL: input.siteUrl,
          TRAVEL_CALENDAR_API_KEY: input.token,
        },
      },
    },
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

export function agentMcpTripContext(input: { tripName: string; tripId: string }): string {
  return `Trip: ${input.tripName}. Trip id: ${input.tripId}.`
}
