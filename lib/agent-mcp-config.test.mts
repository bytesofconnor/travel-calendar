import assert from "node:assert/strict"
import test from "node:test"

import { agentMcpConfigSnippet, agentMcpTripContext, convexHttpSiteUrl } from "./agent-mcp-config.ts"

const TOKEN = "tg_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
const TRIP_NAME = "Lisbon '26"
const TRIP_ID = "trip_lisbon"
const SITE = "https://bright-mouse-917.convex.site"

test("the MCP snippet names the token, trip, and Convex HTTP site", () => {
  const snippet = agentMcpConfigSnippet({
    token: TOKEN,
    siteUrl: SITE,
  })
  assert.equal(snippet.includes(TOKEN), true)
  assert.equal(snippet.includes(SITE), true)
  assert.equal(snippet.includes("TRAVEL_CALENDAR_API_KEY"), true)
  assert.equal(snippet.includes("TRAVEL_CALENDAR_SITE_URL"), true)
  assert.equal(snippet.includes("/ABSOLUTE/PATH/travel-calendar/mcp/travel-calendar/server.mjs"), true)
  const parsed = JSON.parse(snippet) as {
    mcpServers: {
      "travel-calendar": { env: { TRAVEL_CALENDAR_API_KEY: string; TRAVEL_CALENDAR_SITE_URL: string } }
    }
  }
  assert.equal(parsed.mcpServers["travel-calendar"].env.TRAVEL_CALENDAR_API_KEY, TOKEN)
  assert.equal(parsed.mcpServers["travel-calendar"].env.TRAVEL_CALENDAR_SITE_URL, SITE)
  assert.equal(agentMcpTripContext({ tripName: TRIP_NAME, tripId: TRIP_ID }), "Trip: Lisbon '26. Trip id: trip_lisbon.")
})

test("the Convex HTTP site prefers SITE_URL and otherwise rewrites the cloud host", () => {
  assert.equal(
    convexHttpSiteUrl({
      siteUrl: "https://bright-mouse-917.convex.site/",
      convexUrl: "https://bright-mouse-917.convex.cloud",
    }),
    SITE,
  )
  assert.equal(
    convexHttpSiteUrl({
      siteUrl: "",
      convexUrl: "https://bright-mouse-917.convex.cloud",
    }),
    SITE,
  )
})
