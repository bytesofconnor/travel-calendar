# Agent API

HTTP surface for agents and MCP. Auth is a personal API key (`tc_…`) or a trip grant (`tg_…`).

Every `/agent/v1` route except `OPTIONS` requires `X-Travel-Calendar-Host`. Trim, lowercase, 1 to 64 characters, matching `/^[a-z0-9][a-z0-9._-]{0,63}$/`. Missing or illegal is `400` `{ "error": "host_required" }`. The header is not a JSON field. `POST /agent/v1/trips`, `PUT /agent/v1/trips/:tripId`, `POST /agent/v1/join`, and `POST /agent/v1/theme` keep their locked bodies.

`Access-Control-Allow-Methods` is `GET, POST, PUT, OPTIONS`. `Access-Control-Allow-Headers` includes `Authorization`, `Content-Type`, and `X-Travel-Calendar-Host`.

**Lifetime access ($9.99 once)** is required only when Convex env `PAYWALL_ENABLED` is exactly `true`. When that flag is unset or any other value, propose, confirm, reject, trip reads, and join treat the user as granted. `PUT /agent/v1/trips/:tripId` does not check lifetime access. `POST /agent/v1/theme` does not check it either. Join checks access once, inside the writer. The HTTP handler does not check access a second time. The key or grant user must own the trip when a name, date, or archive proposal is applied. A writer can set the theme pack. A viewer cannot. Reads and paywalled writes return `402` with a Stripe `paymentUrl` when the user has not paid.

Public roles are `owner`, `partner`, and `viewer`. A stored `editor` reads as `partner`. A new join inserts `partner`. An owner keeps trip dates, cover, and archive propose. A partner can read and mutate plans, notes, ideas, packing, theme, gaps, and calendar feeds, and can propose. A viewer can read. A viewer cannot mutate the shared plan, propose, confirm, invite, remove, or change roles.

A personal key acts as that user on every trip they belong to. Scopes are always `read` and `propose`. `confirm` is on only when `confirmEnabled` is true. A new personal key has `confirmEnabled: false`. A trip grant is bound to one trip. Default grant scopes are `read` and `propose`. An owner or partner turns confirm on with `POST /agent/v1/agents/confirm`. `POST /agent/v1/confirm` without `confirm` returns `403` `{ "error": "propose_scope" }`. The website confirm buttons do not use the key or grant.

Every successful `/agent/v1` JSON body includes `scope_used`: `read`, `propose`, or `confirm`.

Trip and item writes insert a pending proposal. They do not insert or patch the trip or item. A second propose inserts a second pending row. The shared plan changes when a different person confirms. Confirm and reject of a row that is already confirmed or rejected return that row and do not apply it again.

`POST /agent/v1/join` and `POST /agent/v1/theme` write the membership or the theme pack immediately. They do not insert a proposal. Join success is `tripId`, `joined`, `role`, and `displayName`. Theme success is `tripId` and `themePack`.

Base URL: `https://<deployment>.convex.site`

## Auth

```http
Authorization: Bearer tc_…
X-Travel-Calendar-Host: grok
```

A grant uses `Authorization: Bearer tg_…`. A missing, unknown, or revoked token is `401`. A grant that names another trip gets the same not-found response as a non-member.

Create a key (CLI bootstrap; allowed before payment so agents can discover checkout):

```bash
npx convex run agentKeys:createForUser '{"userId":"<users._id>","name":"mcp"}'
```

## Access and payment

### `GET /agent/v1/access`

Requires the host header. Does not check lifetime access. Needs `read`. Returns `scope_used: "read"` with:

```json
{
  "required": true,
  "granted": false,
  "paymentUrl": "https://buy.stripe.com/…?client_reference_id=<userId>",
  "price": { "amount": 9.99, "currency": "usd", "interval": "once" },
  "scope_used": "read"
}
```

Agent flow:

1. Call `check_access` or `GET /agent/v1/access`
2. If `granted: false`, open or complete `paymentUrl` (Payment Link; `client_reference_id` is the Convex user id)
3. Stripe webhook `POST /stripe/webhook` grants access on `checkout.session.completed`
4. Retry trip reads, propose calls, and join

### Paywalled routes return 402 when unpaid

```json
{
  "error": "payment_required",
  "message": "Lifetime access required ($9.99 once).",
  "paymentUrl": "https://buy.stripe.com/…?client_reference_id=…"
}
```

`PUT /agent/v1/trips/:tripId` and `POST /agent/v1/theme` do not return this body when the user has not paid. `POST /agent/v1/join` does.

## Write response

Propose, confirm, and reject return this object. Join and theme do not use this envelope. `glance_url` is set only while `status` is `pending`. It is `https://www.travelcalendar.space/?proposal=<proposalId>`. Old `?confirm=` links still open the same row. `pending_for` is the other writer who can confirm, never a viewer, or `null` when nobody else is named yet. The gate prefers another owner, else the earliest other writer. `confirmed_by` is `null` until the row is confirmed. `scope_used` is `propose` on propose, `confirm` on an agent confirm, and `member` on a website confirm or reject.

```json
{
  "proposalId": "<proposals._id>",
  "status": "pending",
  "target": "trip",
  "op": "add",
  "host": "grok",
  "scope_used": "propose",
  "tripId": null,
  "itemId": null,
  "glance_url": "https://www.travelcalendar.space/?proposal=<proposals._id>",
  "summary": "Add Lisbon · 2026-05-01 to 2026-05-08",
  "proposed_by": { "userId": "<users._id>", "displayName": "Ada" },
  "confirmed_by": null,
  "pending_for": null
}
```

`host` on this object is the host stored on the proposal.

## Endpoints

### `GET /agent/v1/trips`

Returns `{ trips: Trip[], scope_used: "read" }` for the key owner (requires access). A grant returns only its trip. Archived trips are omitted. A trip includes `proposedBy` and `confirmedBy` when a confirmed proposal set them.

### `GET /agent/v1/trips/:tripId`

Returns the trip **bundle** if the caller is a member, including an archived trip; otherwise `404` `{ "error": "Trip not found" }`. Member roles are public roles. The trip and each item include `proposedBy` and `confirmedBy` when present. The body includes `scope_used: "read"`.

### `GET /agent/v1/trip/:tripId`

Returns one trip for a member, including an archived trip. Same `404` when the trip is missing or the caller is not a member. The body includes `scope_used: "read"`.

### `GET /agent/v1/memory/search`

Query `tripId` is required. Optional filters: `q`, `startDate`, `endDate`, `kind`, `status`, and `person`. `kind` is `stay`, `travel`, `activity`, `note`, `idea`, or `trip_note`. `flight` reads as `travel`. `place` reads as `activity`. `status` is idea `open` or `placed`. `person` is a member user id or display name. Dates are `YYYY-MM-DD`. Several filters AND. An empty filter set returns the trip memory. A bad date, kind, or status is `400` `{ "error": "Invalid search." }`. Needs `read`. A viewer can call it. A grant searches only its trip. A revoked grant is `401`. Success is `{ tripId, matches, scope_used: "read" }`. Each match includes `kind`, `title`, dates, times, place, links, `proposedBy`, `confirmedBy`, attendees, and `glance_url`.

### `GET /agent/v1/memory/export`

Query `tripId` is required. Optional `format` is `json`, `text`, or `ical`. Omitted `format` means `json`. The body always includes structured `memory`, readable `text`, and iCal `ical`. This route reads the shared trip. It does not write to Google Calendar, Apple Calendar, or Outlook. Needs `read`. A viewer can call it. A grant exports only its trip. A revoked grant is `401`. Success includes `scope_used: "read"`.

### `GET /agent/v1/search/trips`

Query `date`, `place`, and `status`. Requires access. `date` is `YYYY-MM-DD` and matches a trip or an item whose range includes that day. `place` matches `location` or `locationTo`, case-insensitive. `status` is `active` or `archived`. Omitted `status` means `active`. No `date`, `place`, or `status` returns `{ "trips": [] }`. Several filters AND. `status=pending` is `400` `{ "error": "status_is_trip_status" }`. A bad date is `400` `{ "error": "Invalid search." }`. Pending proposals are not in the results. A grant searches only its trip. Success includes `scope_used: "read"`.

### `POST /agent/v1/trips`

Proposes a new trip for the API key's user. Requires lifetime access. Does not insert the trip.

The body is exactly these strings:

```json
{
  "name": "Lisbon",
  "startDate": "2026-05-01",
  "endDate": "2026-05-08",
  "displayName": "Ada"
}
```

`displayName` is stored for the owner membership and is required again when a different person confirms. Dates are stored as given. The website date field sends `YYYY-MM-DD`. The API does not reject an end date before the start date.

Success is `200` and the write response. A second call inserts a second pending row.

Errors:

- Missing or illegal host is `400` `{ "error": "host_required" }`.
- Invalid JSON is `400` `{ "error": "Invalid JSON." }`.
- An extra key, including `userId` or `host`, a missing field, or a non-string value is `400` `{ "error": "Invalid trip fields." }`.
- An empty trimmed name or display name is `400` `{ "error": "Trip name and display name are required." }`.
- An unpaid user gets the `402` body above.

### `PUT /agent/v1/trips/:tripId`

Proposes replacing the trip name, start date, and end date. Send all three. The API key's user must be an owner when the proposal is applied. This route does not check lifetime access. The trip stays unchanged until a different person confirms.

The trip id is the last segment of the path. The body is exactly these strings:

```json
{
  "name": "Porto",
  "startDate": "2026-06-01",
  "endDate": "2026-06-04"
}
```

Success is `200` and the write response. A second call inserts a second pending row.

Errors:

- Missing or illegal host is `400` `{ "error": "host_required" }`.
- A missing id in the path is `400` `{ "error": "tripId required" }`.
- Invalid JSON is `400` `{ "error": "Invalid JSON." }`.
- An extra key, including `tripId`, `userId`, or `host`, a missing field, or a non-string value is `400` `{ "error": "Invalid trip fields." }`.
- An empty trimmed name is `400` `{ "error": "Trip name is required." }`.
- A partner or viewer, at propose or at apply, is `403` `{ "error": "Owner access required" }`. Apply leaves the proposal pending.
- A missing trip or a non-member is `404` `{ "error": "Trip not found" }`.

### `POST /agent/v1/join`

Joins the API key's user to a trip. Writes the membership immediately. Requires lifetime access. The check runs once in the writer.

The body is exactly these strings.

```json
{
  "inviteCode": "abc",
  "displayName": "Ada"
}
```

The server trims the display name. It trims the invite code and lowercases it before lookup. A new member is a `partner`. A user who already belongs to the trip keeps the stored role and display name. The response role is the public role, so a stored `editor` returns `partner`. An owner who submits their own code stays owner. Public roles are `owner`, `partner`, and `viewer`. Needs `propose`.

Success is `200` and this object.

```json
{
  "tripId": "<trips._id>",
  "joined": "inserted",
  "role": "partner",
  "displayName": "Ada",
  "scope_used": "propose"
}
```

`joined` is `inserted` or `already_member`. On `already_member`, `role` and `displayName` are the public role and stored display name.

Errors:

- Missing or illegal host is `400` `{ "error": "host_required" }`.
- Invalid JSON is `400` `{ "error": "Invalid JSON." }`.
- An extra key, including `userId` or `host`, a missing field, or a non-string value is `400` `{ "error": "Invalid join fields." }`.
- An empty trimmed invite code or display name is `400` `{ "error": "Invite code and display name are required." }`.
- An unknown invite code is `404` `{ "error": "Invite code not found." }`.
- An unpaid user gets the `402` body above.

### `POST /agent/v1/theme`

Sets `themePack` on a trip, or clears it. A writer can call it. A viewer cannot. Lifetime access is not required. Needs `propose`. The trip id is a body field, not a path segment.

The body is exactly `tripId` (string) and `themePack` (string or null).

```json
{
  "tripId": "<trips._id>",
  "themePack": "dusk-rose"
}
```

`themePack` null clears the field. Known pack ids are `golden-hour`, `dusk-rose`, `coastal-infra`, and `sage-coast`. The server accepts or rejects the id with `parseThemePack`.

Success is `200` and this object. `themePack` is `null` when the field was cleared.

```json
{
  "tripId": "<trips._id>",
  "themePack": "dusk-rose",
  "scope_used": "propose"
}
```

Errors:

- Missing or illegal host is `400` `{ "error": "host_required" }`.
- Invalid JSON is `400` `{ "error": "Invalid JSON." }`.
- An extra key, a missing field, a non-string `tripId`, or a `themePack` that is neither a string nor null is `400` `{ "error": "Invalid theme fields." }`.
- A string that is not a known pack id is `400` `{ "error": "Invalid theme fields." }`.
- A missing trip or a non-member is `404` `{ "error": "Trip not found" }`.
- A viewer is `403` `{ "error": "Writer access required" }`.

### `POST /agent/v1/archive`

Proposes archiving a trip. Requires access. Body is exactly `{ "tripId": "<trips._id>" }`. Success is the write response. The trip stays active until a different person confirms.

Errors include `400` `{ "error": "Invalid trip fields." }` for a bad body, `403` `{ "error": "Owner access required" }`, and `404` `{ "error": "Trip not found" }`.

### `POST /agent/v1/items`

Proposes an item add, update, or remove. Requires access. `op` is required.

Add:

```json
{
  "op": "add",
  "tripId": "<trips._id>",
  "title": "Dinner",
  "startDate": "2026-05-02",
  "endDate": "2026-05-02",
  "location": "Lisbon"
}
```

Optional strings on add and update: `notes`, `linkLabel`, `linkUrl`, `locationTo`. Update requires `op`, `itemId`, and the same content fields, and does not take `tripId`. Remove is exactly `{ "op": "remove", "tripId": "<trips._id>", "itemId": "<tripItems._id>" }`.

An extra key, including `itinerary`, is `400` `{ "error": "Invalid item fields." }`. Success is the write response. A second call inserts a second pending row.

### `GET /agent/v1/items?tripId=`

Returns `{ items: Item[], scope_used: "read" }` for a member. `400` `{ "error": "tripId required" }` when `tripId` is missing. `404` `{ "error": "Trip not found" }` otherwise.

### `GET /agent/v1/item/:itemId`

Returns one item when the caller is a member of its trip. `404` `{ "error": "Item not found" }` otherwise. The body includes `scope_used: "read"`.

### `GET /agent/v1/confirm/pending`

Returns pending proposals this user can see: rows on trips they belong to, rows they proposed, and pending trip adds that have no trip yet. A grant sees only rows on its trip. Each row has `proposalId`, `row_text`, `glance_url`, `proposed_by`, `confirmed_by` (`null`), and `pending_for`. The body includes `scope_used: "read"`.

```json
{
  "proposals": [
    {
      "proposalId": "<proposals._id>",
      "row_text": "Ada proposed Add Lisbon · 2026-05-01 to 2026-05-08. Someone else still owes confirm.",
      "glance_url": "https://www.travelcalendar.space/?proposal=<proposals._id>",
      "proposed_by": { "userId": "<users._id>", "displayName": "Ada" },
      "confirmed_by": null,
      "pending_for": null
    }
  ]
}
```

### `POST /agent/v1/confirm`

Body is `{ "proposalId": "<proposals._id>", "target": "trip" }` or `"item"`, plus optional `displayName`. Trip add requires `displayName`. Requires access and the `confirm` scope. A viewer cannot confirm.

Success is the write response. Confirming an already confirmed row returns that row and does not insert again.

Errors:

- Propose-only key: `403` `{ "error": "propose_scope" }`.
- The caller proposed the row: `409` `{ "error": "self_confirm" }`. The row stays pending.
- No other member, except trip add: `409` `{ "error": "no_partner" }`.
- The caller is not the person who owes confirm: `409` `{ "error": "not_pending_for" }`.
- `target` does not match the row: `409` `{ "error": "wrong_tool" }`.
- The item or trip is gone: `409` `{ "error": "target_missing" }`. The row stays pending.
- Trip add without `displayName`: `400` `{ "error": "display_name_required" }`.
- Unknown id: `404` `{ "error": "Proposal not found" }`.
- A bad body is `400` `{ "error": "Invalid confirm fields." }`.

### `POST /agent/v1/reject`

Body is exactly `{ "proposalId": "<proposals._id>" }`. Requires access. A propose-only key can reject. A viewer cannot reject. The proposer can withdraw a pending row. The person who owes confirm can reject it. Any different person can reject a pending trip add.

Success is the write response. Rejecting a confirmed row returns the confirmed row and does not undo the shared plan. A bad body is `400` `{ "error": "Invalid reject fields." }`.

### `GET /agent/v1/members?tripId=`

Lists members. Any member, including a viewer, can call it. Needs `read`. Each role is a public role. Success includes `scope_used: "read"`.

### `POST /agent/v1/members/invite`

Body is `{ "tripId": "<trips._id>" }`. Owner or partner. Needs `propose`. Returns the trip `inviteCode`, `joinPath` `/?join=<code>`, and `inviteUrl` when `SITE_URL` is set. Success includes `scope_used: "propose"`.

### `POST /agent/v1/members/remove`

Body is `{ "tripId": "<trips._id>", "userId": "<users._id>" }`. Owner only. Needs `propose`. Cannot remove the last owner (`409` `{ "error": "last_owner" }`). Removing a member deletes that membership and that member's calendar feed and gap claims. Success includes `scope_used: "propose"`.

### `POST /agent/v1/members/role`

Body is `{ "tripId": "<trips._id>", "userId": "<users._id>", "role": "owner" | "partner" | "viewer" }`. Owner only. Needs `propose`. Cannot demote the last owner. Idempotent when the public role is already set. Success includes `scope_used: "propose"`.

### `GET /agent/v1/workspace?tripId=`

Returns trip context, the caller public role, active scopes, `confirmEnabled`, and `kind` (`personal` or `grant`). A grant also returns `grantId`. Needs `read`. Success includes `scope_used: "read"`.

### `GET /agent/v1/agents/grants?tripId=`

Owner or partner lists trip grant metadata: `id`, `name`, `keyPrefix`, `scopes`, `confirmEnabled`, `createdAt`, `revokedAt`. Needs `propose`. Success includes `scope_used: "propose"`.

### `POST /agent/v1/agents/grants`

Body is `{ "tripId": "<trips._id>", "name": "<grant name>" }`. Owner or partner. Needs `propose`. Creates a trip grant and returns the plaintext `tg_` token once. Default scopes are `read` and `propose`. Success includes `scope_used: "propose"`.

### `POST /agent/v1/agents/revoke`

Body is `{ "tripId": "<trips._id>", "grantId": "<agentGrants._id>" }`. Owner or partner. Needs `propose`. Sets `revokedAt`. Idempotent. A revoked grant cannot read or write. Success includes `scope_used: "propose"`.

### `POST /agent/v1/agents/confirm`

Body is `{ "tripId": "<trips._id>", "grantId": "<agentGrants._id>", "confirm": true }`. Owner or partner. Needs `propose`. Enabling adds `confirm` to scopes. Disabling removes it. Success includes `scope_used: "propose"`.

## Enable paywall (Convex)

The wall is off unless `PAYWALL_ENABLED` is exactly `true`. `STRIPE_PAYMENT_LINK` alone does not turn it on. The website reads `hasAccess` from Convex and does not use a public payment-link env var.

`GET /agent/v1/access` omits `price` while the wall is off. When the wall is on and the user has not paid, the body includes `price`.

```bash
npx convex env set PAYWALL_ENABLED "true"
npx convex env set STRIPE_PAYMENT_LINK "https://buy.stripe.com/…"
npx convex env set STRIPE_WEBHOOK_SECRET "whsec_…"
# optional invite codes
npx convex env set BYPASS_CODES "FRIENDS,BETA"
```

Stripe Dashboard webhook endpoint:

`https://<deployment>.convex.site/stripe/webhook`  
Event: `checkout.session.completed`

To turn the wall off again, run `npx convex env set PAYWALL_ENABLED "false"` or unset it.

## MCP

See [mcp/travel-calendar/README.md](../mcp/travel-calendar/README.md). One registry drives list and call. Every tool requires `host` and sends it as `X-Travel-Calendar-Host`.

Tools: `check_access`, `list_trips`, `trips_get`, `trips_search`, `trips_join`, `trips_set_theme_pack`, `create_trip`, `update_trip`, `trips_archive`, `trips_propose`, `trips_confirm`, `trips_reject`, `items_list`, `items_get`, `items_add`, `items_update`, `items_remove`, `items_propose`, `items_confirm`, `confirm_pending`, `memory.search`, `memory.export`, `get_trip_bundle`, `members.list`, `members.invite`, `members.remove`, `members.role`, `workspace.get`, `agents.list_grants`, `agents.create_grant`, `agents.revoke`, `agents.set_confirm`.

`trips_join` calls `POST /agent/v1/join`. `trips_set_theme_pack` calls `POST /agent/v1/theme`. Those two responses omit `proposed_by`, `confirmed_by`, and `pending_for`. The MCP server checks `host`, a non-empty invite code, and the pack id with zod before fetch. `host` is still only the header. `create_trip`, `update_trip`, `trips_archive`, and `trips_propose` call one trip propose function. `items_add`, `items_update`, `items_remove`, and `items_propose` call one item propose function.

## Non-goals

- OAuth for third-party apps
- Agents charging users on your behalf (Connect). An agent pays the Payment Link once per account.
- A website screen for grants. An owner or partner turns confirm on with `POST /agent/v1/agents/confirm` or MCP `agents.set_confirm`. A personal key stays propose-only until `confirmEnabled` is true.
