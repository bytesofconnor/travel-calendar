import Google from "@auth/core/providers/google"
import { convexAuth } from "@convex-dev/auth/server"

import { resolveAuthRedirect } from "../lib/oauth-redirect"
import { ResendOTP } from "./ResendOTP"

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Google, ResendOTP],
  callbacks: {
    async redirect({ redirectTo }) {
      return resolveAuthRedirect(redirectTo, process.env.SITE_URL)
    },
  },
})
