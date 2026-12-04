export function LandingHills({ className, sun = false }: { className?: string; sun?: boolean }) {
  const classes = className ? `landing-hills ${className}` : "landing-hills"
  return (
    <svg className={classes} viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
      {sun ? <circle className="landing-hills__sun" cx="1180" cy="58" r="16" /> : null}
      <path className="landing-hills__far" d="M0 148C180 108 300 196 500 152C700 108 820 204 1040 148C1220 104 1340 168 1440 136V320H0Z" />
      <g className="landing-hills__drift">
        <path className="landing-hills__mid" d="M0 198C220 158 360 236 600 188C840 140 960 236 1160 188C1300 156 1380 196 1440 176V320H0Z" />
      </g>
      <path className="landing-hills__near" d="M0 252C240 224 420 284 680 246C940 208 1080 276 1300 240C1370 226 1410 248 1440 240V320H0Z" />
    </svg>
  )
}
