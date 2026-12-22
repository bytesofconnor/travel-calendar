import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { realpathSync } from "node:fs"
import test from "node:test"

import { oauthRedirectTo, resolveAuthRedirect } from "./oauth-redirect.ts"

const SITE = "https://www.jauntcal.app"
const INVITE = "ab12cd34ef56"
const INVITE_URL = `https://jauntcal.app/?join=${INVITE}`

process.env.SITE_URL = SITE
process.env.CONVEX_SITE_URL = "https://bright-mouse-917.convex.site"

type Redirects = {
  redirectAbsoluteUrl: (
    config: object,
    params: { redirectTo?: string },
  ) => Promise<string>
  setURLSearchParam: (absoluteUrl: string, param: string, value: string) => string
}

type RedirectCookie = {
  name: string
  value: string
  options: object
}

type Cookies = {
  redirectToParamCookie: (providerId: string, redirectTo: string) => RedirectCookie
}

type CookieLib = {
  parse: (header: string) => Record<string, string | undefined>
  serialize: (name: string, value: string, options?: object) => string
}

const require = createRequire(
  realpathSync(new URL("../node_modules/@convex-dev/auth/dist/server/cookies.js", import.meta.url)),
)

async function returnUrlAfterGoogle(redirectTo: string | undefined) {
  const redirects = (await import(
    new URL("../node_modules/@convex-dev/auth/dist/server/implementation/redirects.js", import.meta.url).href
  )) as Redirects
  let carried = redirectTo
  if (redirectTo !== undefined) {
    const signin = new URL("https://bright-mouse-917.convex.site/api/auth/signin/google")
    signin.searchParams.set("redirectTo", redirectTo)
    const fromQuery = signin.searchParams.get("redirectTo")
    assert.equal(fromQuery, redirectTo)
    const cookies = (await import(
      new URL("../node_modules/@convex-dev/auth/dist/server/cookies.js", import.meta.url).href
    )) as Cookies
    const baked = cookies.redirectToParamCookie("google", fromQuery ?? "")
    const cookie = require("cookie") as CookieLib
    const pair = cookie.serialize(baked.name, baked.value, baked.options).split(";")[0] ?? ""
    carried = cookie.parse(pair)[baked.name]
  }
  const destination = await redirects.redirectAbsoluteUrl(
    {
      callbacks: {
        async redirect({ redirectTo }: { redirectTo: string }) {
          return resolveAuthRedirect(redirectTo, process.env.SITE_URL)
        },
      },
    },
    { redirectTo: carried },
  )
  const withCode = redirects.setURLSearchParam(destination, "code", "verifier")
  const back = new URL(withCode)
  back.searchParams.delete("code")
  return back
}

test("an invite link returns to SITE_URL with join after Google", async () => {
  const back = await returnUrlAfterGoogle(oauthRedirectTo(INVITE_URL))
  assert.equal(back.origin, SITE)
  assert.equal(back.pathname, "/")
  assert.equal(back.searchParams.get("join"), INVITE)
  assert.equal(back.searchParams.get("code"), null)
})

test("oauthRedirectTo keeps join and drops a stale auth code", () => {
  assert.equal(
    oauthRedirectTo(`${INVITE_URL}&code=stale`),
    `/?join=${INVITE}`,
  )
  assert.equal(
    oauthRedirectTo(`https://www.jauntcal.app/?join=${INVITE}&code=stale`),
    `/?join=${INVITE}`,
  )
})

test("a sign-in with no redirectTo drops join", async () => {
  const back = await returnUrlAfterGoogle(undefined)
  assert.equal(back.searchParams.get("join"), null)
})

test("a legacy host returns a path so sign-in lands on SITE_URL", async () => {
  for (const origin of ["https://travelcalendar.space", "https://www.travelcalendar.space"]) {
    const href = `${origin}/?join=${INVITE}&code=stale`
    assert.equal(oauthRedirectTo(href), `/?join=${INVITE}`)
    const back = await returnUrlAfterGoogle(oauthRedirectTo(href))
    assert.equal(back.origin, SITE)
    assert.equal(back.pathname, "/")
    assert.equal(back.searchParams.get("join"), INVITE)
    assert.equal(back.searchParams.get("code"), null)
    assert.throws(
      () => resolveAuthRedirect(`${origin}/?join=${INVITE}`, SITE),
      /Invalid `redirectTo`/,
    )
  }
})

test("a create link keeps /trips/new through Google", () => {
  assert.equal(oauthRedirectTo("https://jauntcal.app/trips/new"), "/trips/new")
  assert.equal(oauthRedirectTo("http://localhost:59316/trips/new?code=stale"), "/trips/new")
})

test("a create path returns to SITE_URL /trips/new after Google", async () => {
  const back = await returnUrlAfterGoogle(oauthRedirectTo("https://jauntcal.app/trips/new"))
  assert.equal(back.origin, SITE)
  assert.equal(back.pathname, "/trips/new")
  assert.equal(back.searchParams.get("code"), null)
})

test("an unknown host stays a path so SITE_URL remains the fallback", () => {
  assert.equal(oauthRedirectTo("https://preview.example/?join=ab"), "/?join=ab")
})

test("resolveAuthRedirect rejects a host that did not start on this app", () => {
  assert.throws(
    () => resolveAuthRedirect("https://evil.example/", SITE),
    /Invalid `redirectTo`/,
  )
  assert.throws(
    () => resolveAuthRedirect("http://localhost:59316/", SITE),
    /Invalid `redirectTo`/,
  )
  assert.equal(
    resolveAuthRedirect("http://localhost:59316/?join=ab", "http://localhost:59316"),
    "http://localhost:59316/?join=ab",
  )
})
