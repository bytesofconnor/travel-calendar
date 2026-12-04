export function LandingHills({ className }: { className?: string }) {
  const classes = className ? `landing-hills ${className}` : "landing-hills"
  return (
    <svg className={classes} viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden="true">
      <path className="landing-hills__far" d="M0 22C180 4 340 40 560 16C760 0 920 36 1140 12C1300 0 1380 28 1440 10V420H0Z" />
      <g className="landing-hills__drift">
        <path className="landing-hills__mid" d="M0 110C200 58 360 176 620 112C880 48 1000 176 1220 104C1340 64 1400 124 1440 96V420H0Z" />
      </g>
      <path className="landing-hills__near" d="M0 188C220 140 420 250 700 186C980 122 1120 240 1340 176C1400 154 1420 190 1440 170V420H0Z" />
      <path className="landing-hills__front" d="M0 268C260 228 480 318 760 272C1040 226 1200 308 1440 258V420H0Z" />
      <g className="landing-hills__posts">
        <path d="M210 48v108M202 48h16M560 28v128M552 28h16M910 70v100M902 70h16M1180 40v118M1172 40h16" />
      </g>
    </svg>
  )
}
