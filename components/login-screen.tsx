"use client"

import { useState } from "react"
import { ChevronDown, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { brand } from "@/lib/brand"
import { Input } from "@/components/ui/input"
import { LandingBoard } from "@/components/landing/landing-board"
import { LandingHills } from "@/components/landing/landing-hills"
import { PageShell } from "@/components/page-shell"

import "@/components/landing/landing.css"

function LaurelMark({ flip = false }: { flip?: boolean }) {
  return (
    <svg className="landing-laurel__mark" viewBox="0 0 36 48" fill="none" aria-hidden="true" focusable="false" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <g stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 44c-2-14-10-22-22-26" />
        <path d="M28 36c-8-2-14-8-16-16" />
        <path d="M26 28c-8 0-14-4-16-12" />
        <path d="M24 20c-7 1-12-2-15-8" />
        <path d="M14 22c2 1 3 3 2 5" />
        <path d="M16 16c2 1 4 2 3 4" />
        <path d="M18 12c2 0 4 1 4 3" />
        <path d="M12 30c2 1 4 2 3 4" />
      </g>
    </svg>
  )
}

interface LoginScreenProps {
  email: string
  verificationCode: string
  joinInput: string
  isSendingAuth: boolean
  isSendingEmailCode: boolean
  isVerifyingCode: boolean
  isSigningInWithGoogle: boolean
  isStartingDevBypass?: boolean
  hasPendingCode: boolean
  authMessage: string
  errorMessage: string
  onEmailChange: (value: string) => void
  onVerificationCodeChange: (value: string) => void
  onJoinInputChange: (value: string) => void
  onSendEmailCode: () => void
  onSendMagicLink: () => void
  onVerifyEmailCode: () => void
  onContinueWithGoogle: () => void
  onStartDevBypass?: () => void
  emailAuthEnabled?: boolean
}

export function LoginScreen({
  email,
  verificationCode,
  joinInput,
  isSendingAuth,
  isSendingEmailCode,
  isVerifyingCode,
  isSigningInWithGoogle,
  isStartingDevBypass = false,
  hasPendingCode,
  authMessage,
  errorMessage,
  onEmailChange,
  onVerificationCodeChange,
  onJoinInputChange,
  onSendEmailCode,
  onSendMagicLink,
  onVerifyEmailCode,
  onContinueWithGoogle,
  onStartDevBypass,
  emailAuthEnabled = true,
}: LoginScreenProps) {
  const [showInviteCode, setShowInviteCode] = useState(Boolean(joinInput))
  const [emailOpened, setEmailOpened] = useState(false)
  const showEmailAuth = emailOpened || (Boolean(joinInput) && emailAuthEnabled) || (hasPendingCode && emailAuthEnabled)

  return (
    <PageShell className="landing">
      <section className="landing-hero">
        <header className="landing-bar">
          <p className="landing-bar__brand">{brand.name}</p>
          <button type="button" className="landing-bar__sign" onClick={onContinueWithGoogle} disabled={isSigningInWithGoogle}>
            Sign in
          </button>
        </header>
        <div className="landing-hero__copy">
          <div className="landing-hero__headline">
            <h1 className="landing-hero__title">
              <span className="landing-hero__line">The trip,</span> <span className="landing-hero__line">in one place.</span>
            </h1>
          </div>
          <p className="landing-hero__sub">Flights, stays and plans — and who is handling them.</p>
          <div className="landing-trust">
            <p className="landing-laurel">
              <LaurelMark />
              <span className="landing-laurel__line">
                Free · No ads · <br className="landing-laurel__break" />
                Built for trips together
              </span>
              <LaurelMark flip />
            </p>
            <p className="landing-works">
              <span className="landing-works__label">Works with</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- official Apple Calendar mark, unmodified */}
              <img src="/landing/marks/apple-calendar.svg" alt="" width="22" height="22" />
              {/* eslint-disable-next-line @next/next/no-img-element -- official Google Calendar mark, unmodified */}
              <img src="/landing/marks/google-calendar.svg" alt="" width="22" height="22" />
              <span>Subscribe in Apple or Google Calendar</span>
            </p>
          </div>
          <button type="button" className="landing-primary" onClick={onContinueWithGoogle} disabled={isSigningInWithGoogle}>
            {isSigningInWithGoogle ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Redirecting…
              </>
            ) : (
              "Sign in with Google"
            )}
          </button>
          <div className="landing-auth">
            {joinInput && !emailAuthEnabled ? (
              <p className="landing-note" role="status">
                Invite {joinInput} is ready. You join that trip after you sign in.
              </p>
            ) : null}
            {emailAuthEnabled ? (
              <>
                {!showEmailAuth ? (
                  <button type="button" className="landing-auth__toggle" onClick={() => setEmailOpened(true)}>
                    Continue with email
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="landing-auth__panel">
                    <label className="block space-y-1.5">
                      <span className="create-join__label">Email</span>
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => onEmailChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && email.trim()) onSendEmailCode()
                        }}
                        className="create-join__field"
                      />
                    </label>
                    <button type="button" className="landing-auth__quiet" onClick={() => setShowInviteCode((current) => !current)}>
                      {showInviteCode ? "Hide invite code" : "Have an invite code?"}
                    </button>
                    {showInviteCode ? (
                      <label className="block space-y-1.5">
                        <span className="create-join__label">Invite code</span>
                        <Input
                          id="invite-code"
                          placeholder="Paste code"
                          value={joinInput}
                          onChange={(e) => onJoinInputChange(e.target.value.toLowerCase())}
                          className="create-join__field create-join__field--code"
                        />
                      </label>
                    ) : null}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button variant="secondary" className="h-11 rounded-lg text-sm font-semibold" onClick={onSendEmailCode} disabled={isSendingEmailCode || !email.trim()}>
                        {isSendingEmailCode ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="mr-1.5 h-3.5 w-3.5" />}
                        Code
                      </Button>
                      <Button variant="secondary" className="h-11 rounded-lg text-sm font-semibold" onClick={onSendMagicLink} disabled={isSendingAuth || !email.trim()}>
                        {isSendingAuth ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="mr-1.5 h-3.5 w-3.5" />}
                        Link
                      </Button>
                    </div>
                    <p className="mt-3 flex items-start gap-2 text-[0.75rem] leading-5 text-foreground">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Email is only used to sign you in.
                    </p>
                  </div>
                )}
                {hasPendingCode ? (
                  <div className="landing-auth__panel">
                    <p className="text-sm font-semibold">Check your inbox</p>
                    <label className="mt-2 block space-y-1.5">
                      <span className="create-join__label">Verification code</span>
                      <Input
                        inputMode="numeric"
                        placeholder="000000"
                        value={verificationCode}
                        onChange={(e) => onVerificationCodeChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && verificationCode.trim()) onVerifyEmailCode()
                        }}
                        className="create-join__field tracking-[0.28em]"
                        autoComplete="one-time-code"
                      />
                    </label>
                    <button type="button" className="landing-primary" onClick={onVerifyEmailCode} disabled={isVerifyingCode || verificationCode.trim().length < 6}>
                      {isVerifyingCode ? "Verifying…" : "Verify"}
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
            {authMessage ? (
              <p className="landing-note" role="status">
                {authMessage}
              </p>
            ) : null}
            {errorMessage ? (
              <p className="landing-alert" role="alert">
                {errorMessage}
              </p>
            ) : null}
            {onStartDevBypass ? (
              <button type="button" className="landing-auth__quiet" onClick={onStartDevBypass} disabled={isStartingDevBypass}>
                {isStartingDevBypass ? "Starting dev session…" : "Dev sign-in"}
              </button>
            ) : null}
          </div>
        </div>
        <LandingHills className="landing-hero__hills" />
      </section>
      <LandingBoard onSignIn={onContinueWithGoogle} signingIn={isSigningInWithGoogle} />
    </PageShell>
  )
}
