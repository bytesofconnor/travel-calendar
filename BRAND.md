# Fioru brand

Reference for the name, the mark, and the words on the screen.

## Name

Fioru is the product name. Set it as Fioru, with a capital F. Do not set it as fioru.

The name is the Irish word fiorú: fulfilment, the coming true of a hope or a dream, from fior, true. That meaning stays in this file. The app does not explain it, translate it, or use other Irish words.

## Voice

App copy is plain and sharp. Say what the control does.

Do not use Irish words, Irish spellings, or Irish phrases in the app UI. The landing page is the only exception. It may carry one verified literary line. The line on the landing page is "In dreams begins responsibility." W. B. Yeats printed that sentence in Responsibilities (1914) and credited an old play. The plural line "In dreams begin responsibilities" is a later story title, not this sentence.

Trip names stay the names people give them, such as Vietnam '27.

## Mark

The mark is Doras, a doorway. Draw an arch like an Irish Georgian fanlight, with a rising sun in the opening. The canonical file is `public/brand/doras.svg`.

Use the mark as drawn. Do not add a shadow, a gradient, a second outline, or a rotation. Do not redraw the sun as a full circle.

The lockup is the mark, then the word Fioru in Young Serif. Keep the mark to the left of the word. The gap is 0.4em. Clear space around the lockup is at least the height of the sun on every side. Do not put other marks or type inside that space.

The smallest mark is 16px tall. Below that, use the app icon instead of the lockup.

In the product, the arch uses the ink of the surface it sits on. On paper the sun is sunrise. On an ink surface the arch is cream and the sun is saffron.

## Palette

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#111111` | Arch, wordmark, and text on paper |
| Paper | `#F4EDDC` | Light landing sheet and the open-graph image |
| Sunrise | `#C2340A` | Sun on paper. Large text or a graphic. 4.7:1 on paper |
| Saffron | `#FFB000` | Sun on ink only. App icon and dark surfaces |

Sunrise on paper meets WCAG AA for normal text at 4.7:1. Do not set sunrise as text on any other background. A sunrise graphic on a non-paper surface needs at least 3:1.

Saffron is only for an ink surface. Do not put saffron on paper, and do not use it as body text.

Do not use pastel greens, pastel creams, or low-contrast gray for the mark.

## Type

The wordmark is Young Serif, loaded with `next/font` and self-hosted at build time. Use weight 400. Young Serif has no other weight. A synthesized bold blurs the serifs.

Young Serif is a roman with an even stroke and visible serifs at 14px. Fraunces 600, Cormorant 600, and IM Fell English were set beside it at 14px and at 38px, on paper `#F4EDDC` and on ink `#111111`. The solid ink color is 16.2:1 on that paper for every face. At 14px, the share of drawn pixels that still meet 4.5:1 after antialiasing was 0.62 for Fraunces, 0.53 for Young Serif, 0.45 for IM Fell English, and 0.32 for Cormorant. Cormorant's thin strokes miss 4.5:1 in the header. IM Fell English is a 17th-century roman. Fraunces holds the pixels and reads as a current display face. Young Serif is the wordmark.

The rest of the UI stays on the existing sans. The landing epigraph uses the existing Instrument Serif italic. Do not set trip titles, buttons, or body copy in Young Serif.

## App icon

`public/icon.svg` is the icon. Ink field, cream arch, saffron sun. Favicon, Apple touch icon, and the 192 and 512 icons are raster copies of that file. The maskable icon keeps the same drawing inside the center 80 percent so a circular mask does not clip the arch.

## Origin

The public origin is `SITE_ORIGIN` in `shared/brand.ts`. The default is the current production host. `NEXT_PUBLIC_SITE_URL` or `SITE_URL` overrides it. Change that default when the host changes. Do not copy the host into another file.
