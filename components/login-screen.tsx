"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { brand } from "@/lib/brand"
import { Input } from "@/components/ui/input"
import { LandingBoard } from "@/components/landing/landing-board"
import { PageShell } from "@/components/page-shell"

import "@/components/landing/landing.css"

function GoogleIcon() {
  return (
    <svg className="h-[1.05em] w-[1.05em] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-1.9 3v2.5h3.1c1.8-1.7 3.1-4.2 3.1-7.3Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.9-.9 6.6-2.5l-3.1-2.5c-.9.6-2 .9-3.5.9-2.6 0-4.8-1.8-5.6-4.1H3.2v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.4 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H3.2A10 10 0 0 0 2 12c0 1.6.4 3 1.2 4.4l3.2-2.6Z" />
      <path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3.2 14.7 2 12 2A10 10 0 0 0 3.2 7.6l3.2 2.6C7.2 7.8 9.4 6.1 12 6.1Z" />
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
  const videoRef = useRef<HTMLVideoElement>(null)
  const wantsPlay = useRef(true)
  const [showInviteCode, setShowInviteCode] = useState(Boolean(joinInput))
  const [emailOpened, setEmailOpened] = useState(false)
  const showEmailAuth = emailOpened || (Boolean(joinInput) && emailAuthEnabled) || (hasPendingCode && emailAuthEnabled)
  const [allowMotion, setAllowMotion] = useState(false)
  const [paused, setPaused] = useState(true)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setAllowMotion(!media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    const node = videoRef.current
    if (!node || !allowMotion) return
    node.muted = true
    node.defaultMuted = true
    const start = () => {
      void node.play().then(() => {
        if (!wantsPlay.current) {
          node.pause()
          setPaused(true)
          return
        }
        setPaused(false)
      }).catch(() => setPaused(true))
    }
    if (node.readyState >= 2) start()
    else node.addEventListener("canplay", start, { once: true })
    return () => node.removeEventListener("canplay", start)
  }, [allowMotion])

  function toggleFilm() {
    const node = videoRef.current
    if (!node) return
    if (node.paused) {
      wantsPlay.current = true
      void node.play().then(() => {
        if (wantsPlay.current) setPaused(false)
      }).catch(() => setPaused(true))
      return
    }
    wantsPlay.current = false
    node.pause()
    setPaused(true)
  }

  return (
    <PageShell className="landing">
      <section className="landing-hero">
        {allowMotion ? (
          <video
            ref={videoRef}
            className="landing-hero__video"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/landing/landing-hero-poster.jpg"
            width={1920}
            height={1056}
            aria-hidden="true"
          >
            <source media="(max-width: 767px)" src="/landing/landing-hero-540.mp4" type="video/mp4" />
            <source media="(min-width: 768px)" src="/landing/landing-hero-1080.mp4" type="video/mp4" />
          </video>
        ) : null}
        <div className="landing-hero__fade" aria-hidden="true" />
        <header className="landing-bar">
          <p className="landing-bar__brand">{brand.name}</p>
          <div className="landing-bar__actions">
            {allowMotion ? (
              <button type="button" className="landing-pause" aria-pressed={paused} onClick={toggleFilm}>
                {paused ? "Play" : "Pause"}
              </button>
            ) : null}
            <button type="button" className="landing-bar__sign" onClick={onContinueWithGoogle} disabled={isSigningInWithGoogle}>
              Sign in
            </button>
          </div>
        </header>
        <div className="landing-hero__copy">
          <h1 className="landing-hero__title">The trip, in one place.</h1>
          <p className="landing-hero__sub">Flights, stays, and plans. And who is handling them.</p>
          <button type="button" className="landing-primary" onClick={onContinueWithGoogle} disabled={isSigningInWithGoogle}>
            {isSigningInWithGoogle ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Redirecting…
              </>
            ) : (
              <>
                <GoogleIcon />
                Sign in with Google
              </>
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
      </section>
      <LandingBoard />
      <section className="landing-close">
        <p className="landing-close__brand">{brand.name}</p>
        <h2>Start the trip together.</h2>
        <p>One calendar for the people on the trip.</p>
        <button type="button" className="landing-primary" onClick={onContinueWithGoogle} disabled={isSigningInWithGoogle}>
          {isSigningInWithGoogle ? "Redirecting…" : "Sign in with Google"}
        </button>
      </section>
    </PageShell>
  )
}
