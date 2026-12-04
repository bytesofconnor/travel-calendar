import {
  colors,
  controlMinPx,
  dockFadePx,
  dockShadow,
  focusGapPx,
  focusRingPx,
  gridColumns,
  gridGutterPx,
  markDotPx,
  spacePx,
  motion,
  primaryButtonPx,
  railWidthPx,
  tileRadiusPx,
  typeDisplay,
  typeUi,
} from "./design-tokens.ts"

function px(value: number): string {
  return `${value}px`
}

function ms(value: number): string {
  return `${value}ms`
}

/** CSS custom properties for the bento system. Does not assign the live theme ladder. */
export function renderDesignTokensCss(): string {
  return `/* Generated from lib/design-tokens.ts. Regenerate with pnpm design-tokens:write. */

:root {
  --type-ui: ${typeUi};
  --type-display: ${typeDisplay};

  --space-1: ${px(spacePx[1])};
  --space-2: ${px(spacePx[2])};
  --space-3: ${px(spacePx[3])};
  --space-4: ${px(spacePx[4])};
  --space-5: ${px(spacePx[5])};
  --space-8: ${px(spacePx[8])};
  --space-10: ${px(spacePx[10])};

  --radius-tile: ${px(tileRadiusPx.outer)};
  --tile-pad: ${px(tileRadiusPx.pad)};
  --radius-inner: calc(var(--radius-tile) - var(--tile-pad));
  --radius-rail: 2px;

  --grid-columns: ${gridColumns};
  --grid-gutter: ${px(gridGutterPx)};

  --control-min: ${px(controlMinPx)};
  --button-primary: ${px(primaryButtonPx)};
  --rail-width: ${px(railWidthPx)};
  --mark-dot: ${px(markDotPx)};

  --together-solid: ${colors.togetherSolid};
  --together-ink: ${colors.togetherInk};
  --board-paper: ${colors.boardPaper};
  --rail-flight: ${colors.railFlight};
  --rail-stay: ${colors.railStay};

  --paper: var(--background);
  --ink: var(--foreground);
  --tile: var(--card);
  --tile-ink: var(--card-foreground);
  --line: var(--border);
  --ink-muted: var(--muted-foreground);

  --focus-gap: ${px(focusGapPx)};
  --focus-size: ${px(focusRingPx)};
  --focus-color: var(--together-solid);

  --shadow-dock: ${dockShadow};
  --dock-fade: ${px(dockFadePx)};

  --ease-settle: ${motion.ease};
  --motion-stagger: ${ms(motion.staggerMs)};
  --motion-dock: ${ms(motion.dockMs)};
  --motion-dither: ${ms(motion.ditherMs)};
  --motion-shift: ${px(motion.shiftPx)};
}

.dark {
  --rail-flight: ${colors.railFlightDark};
  --rail-stay: ${colors.railStayDark};
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-stagger: 0ms;
    --motion-dock: 0ms;
    --motion-dither: 0ms;
    --motion-shift: 0px;
  }
}
`
}
