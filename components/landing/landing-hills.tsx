export function LandingHills({ className }: { className?: string }) {
  const classes = className ? `landing-hills ${className}` : "landing-hills"
  return (
    <svg className={classes} viewBox="0 0 1440 480" preserveAspectRatio="none" aria-hidden="true">
      <path className="landing-hills__far" d="M0 78C360 36 700 108 1040 58C1240 28 1360 72 1440 44V480H0Z" />
      <path className="landing-hills__ridge" d="M0 156C320 104 680 188 1020 132C1240 96 1360 148 1440 116V480H0Z" />
      <g className="landing-hills__drift">
        <path className="landing-hills__mid" d="M0 228C340 176 720 260 1080 204C1260 172 1380 214 1440 188V480H0Z" />
      </g>
      <path className="landing-hills__near" d="M0 300C380 252 760 340 1120 284C1280 256 1380 294 1440 270V480H0Z" />
      <path className="landing-hills__front" d="M0 368C420 328 800 408 1160 356C1300 332 1390 366 1440 346V480H0Z" />
    </svg>
  )
}
