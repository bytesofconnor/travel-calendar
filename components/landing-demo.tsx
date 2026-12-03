"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"

const BEATS = [
  { id: "dither", ms: 820 },
  { id: "plan", ms: 1700 },
  { id: "stay", ms: 1700 },
  { id: "member", ms: 1500 },
  { id: "handling", ms: 2300 },
] as const

const HELD = BEATS.length - 1

type Scene = {
  dither: boolean
  plan: boolean
  stay: boolean
  member: boolean
  handling: boolean
}

function sceneAt(index: number): Scene {
  return {
    dither: index === 0,
    plan: index >= 1,
    stay: index >= 2,
    member: index >= 3,
    handling: index >= 4,
  }
}

function paintBlocks(ctx: CanvasRenderingContext2D, width: number, height: number, cells: number) {
  const cw = width / cells
  const ch = height / cells
  const block = (nx: number, ny: number, nw: number, nh: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.floor(nx * cells) * cw, Math.floor(ny * cells) * ch, Math.max(cw, Math.ceil(nw * cells) * cw), Math.max(ch, Math.ceil(nh * cells) * ch))
  }
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = "#f5f5f4"
  ctx.fillRect(0, 0, width, height)
  block(0.08, 0.08, 0.52, 0.06, "#181d16")
  block(0.62, 0.09, 0.28, 0.04, "#3c4436")
  block(0.08, 0.2, 0.08, 0.08, "#181d16")
  block(0.08, 0.34, 0.84, 0.2, "#ffffff")
  block(0.08, 0.34, 0.02, 0.2, "#0b3a6e")
  block(0.16, 0.4, 0.4, 0.045, "#181d16")
  block(0.08, 0.58, 0.84, 0.2, "#ffffff")
  block(0.08, 0.58, 0.02, 0.2, "#145028")
}

function PixelVeil({ loop }: { loop: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let frame = 0
    const start = performance.now()
    const duration = 700

    const tick = (now: number) => {
      const rect = parent.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.floor(rect.width * dpr))
      const height = Math.max(1, Math.floor(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      paintBlocks(ctx, width, height, Math.round(8 + eased * 36))
      canvas.style.opacity = String(Math.max(0, 1 - t ** 1.35))
      if (t < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [loop])

  return <canvas ref={ref} className="landing-dither" />
}

function DemoSurface({ scene, loop }: { scene: Scene; loop: number }) {
  return (
    <div className="landing-demo">
      <div className="landing-demo__head">
        <p className="landing-demo__trip">Lisbon with you</p>
        <p className="landing-demo__dates">Nov 18 – 24</p>
      </div>
      <div className="landing-demo__people">
        <span className="landing-demo__face">Y</span>
        <span className={`landing-demo__face landing-demo__face--join${scene.member ? " is-shown" : ""}`}>A</span>
        <span className="landing-demo__who">{scene.member ? "you + 1" : "Just you"}</span>
      </div>
      <p className="landing-demo__day">Wed · Nov 18</p>
      <article className={`landing-demo__card${scene.plan ? " is-shown" : ""}`}>
        <span className="landing-demo__rail landing-demo__rail--flight" />
        <span className="landing-demo__copy">
          <span className="landing-demo__kind">Flight</span>
          <span className="landing-demo__title">TAP to Lisbon</span>
          <span className="landing-demo__meta">SFO 4:10 PM to LIS 11:40 AM</span>
        </span>
      </article>
      <article className={`landing-demo__card${scene.stay ? " is-shown" : ""}`}>
        <span className="landing-demo__rail landing-demo__rail--stay" />
        <span className="landing-demo__copy">
          <span className="landing-demo__kind">Stay</span>
          <span className="landing-demo__title">Alfama apartment</span>
          <span className="landing-demo__meta">Check-in after the flight</span>
          <span className={`landing-demo__claim${scene.handling ? " is-shown" : ""}`}>Someone&apos;s handling it</span>
        </span>
      </article>
      {scene.dither ? <PixelVeil loop={loop} /> : null}
    </div>
  )
}

export function LandingDemo({ live }: { live: boolean }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [loop, setLoop] = useState(0)
  const scene = sceneAt(live ? index : HELD)

  useEffect(() => {
    if (!live || paused) return
    const timer = window.setTimeout(() => {
      const next = (index + 1) % BEATS.length
      if (next === 0) setLoop((current) => current + 1)
      setIndex(next)
    }, BEATS[index].ms)
    return () => window.clearTimeout(timer)
  }, [live, paused, index])

  return (
    <section className="landing-pane landing-stage" aria-label="A sample trip" data-beat={scene.dither ? "dither" : BEATS[live ? index : HELD].id}>
      <div className="landing-stage__backdrop" />
      <div className="landing-frames" aria-hidden="true">
        <div className="landing-window">
          <div className="landing-window__bar">
            <span className="landing-window__dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>Travel Calendar</span>
          </div>
          <div className="landing-window__screen">
            <DemoSurface scene={scene} loop={loop} />
          </div>
        </div>
        <div className="landing-phone">
          <div className="landing-phone__speaker" />
          <div className="landing-phone__screen">
            <DemoSurface scene={scene} loop={loop} />
          </div>
        </div>
      </div>
      {live ? (
        <button
          type="button"
          className="landing-pause"
          aria-pressed={paused}
          onClick={() => setPaused((current) => !current)}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          <span className="landing-pause__label">{paused ? "Play the trip demo" : "Pause the trip demo"}</span>
        </button>
      ) : null}
    </section>
  )
}
