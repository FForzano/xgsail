---
name: XGSail
description: Next-Gen Sailing Analytics
colors:
  night-harbour: "#0b1f33"
  harbour-deck: "#10283f"
  hull-surface: "#14324d"
  hull-surface-raised: "#1b3e5e"
  rigging-line: "#26506f"
  sail-white: "#eaf2f8"
  sea-mist: "#9fb6c9"
  chart-blue: "#2f9be0"
  chart-blue-bright: "#47abec"
  chart-blue-ink: "#04263c"
  distress-red: "#e05a5a"
  starboard-green: "#3fbf7f"
  signal-amber: "#e0b24a"
  gybe-coral: "#e0654f"
  leg-upwind-violet: "#9b6fe0"
  leg-reach-teal: "#0e93a8"
  leg-downwind-ochre: "#a5760a"
  earned-brass: "#e3bd74"
typography:
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.8rem, 4vw, 2.6rem)"
    fontWeight: 700
    lineHeight: 1.25
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 800
    lineHeight: 1.25
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-dense:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 400
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
  eyebrow:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 800
    letterSpacing: "0.07em"
  readout:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 600
    fontFeature: "tnum"
  caption:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
rounded:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "16px"
  pill: "999px"
  circle: "50%"
spacing:
  xs: "0.35rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  page: "1.25rem"
  block: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.chart-blue}"
    textColor: "{colors.chart-blue-ink}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.chart-blue-bright}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.sail-white}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
  button-ghost-hover:
    backgroundColor: "{colors.hull-surface}"
  button-danger:
    backgroundColor: "{colors.distress-red}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
  button-icon:
    rounded: "{rounded.circle}"
    size: "3.25rem"
  card:
    backgroundColor: "{colors.hull-surface}"
    rounded: "{rounded.md}"
    padding: "1rem 1.25rem"
  stat-tile:
    backgroundColor: "{colors.hull-surface}"
    rounded: "{rounded.md}"
    padding: "0.5rem 0.6rem"
    typography: "{typography.readout}"
  input:
    backgroundColor: "{colors.harbour-deck}"
    textColor: "{colors.sail-white}"
    rounded: "{rounded.md}"
    padding: "0.5rem 0.7rem"
  badge:
    backgroundColor: "{colors.hull-surface-raised}"
    textColor: "{colors.sea-mist}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.55rem"
    typography: "{typography.caption}"
  tab:
    textColor: "{colors.sea-mist}"
    rounded: "13px"
  tab-active:
    backgroundColor: "{colors.chart-blue}"
    textColor: "{colors.chart-blue-ink}"
  navbar:
    backgroundColor: "{colors.harbour-deck}"
    height: "58px"
  actionbar:
    backgroundColor: "{colors.harbour-deck}"
    textColor: "{colors.sea-mist}"
    height: "60px"
  course-block:
    rounded: "{rounded.lg}"
    padding: "1.25rem"
  emblem:
    textColor: "{colors.earned-brass}"
    rounded: "{rounded.circle}"
    size: "64px"
  level-mark:
    backgroundColor: "{colors.earned-brass}"
    rounded: "{rounded.pill}"
    height: "7px"
  unlock-chip:
    textColor: "{colors.sail-white}"
    rounded: "{rounded.pill}"
    padding: "0.3rem 0.65rem"
---

# Design System: XGSail

<!-- impeccable:design-map -->
Name: XGSail
Colors: primary: chart-blue #2f9be0; secondary: distress-red #e05a5a; tertiary: gybe-coral #e0654f; neutral: night-harbour #0b1f33; primary: chart-blue-bright #47abec; primary: chart-blue-ink #04263c (+12 more in the sidecar)
Fonts: system-ui (display, headline, title, body, body-dense, label, eyebrow, readout, caption)
Type sizes: display clamp(1.8rem, 4vw, 2.6rem), headline 1.3rem, title 1.05rem, body 1rem, body-dense 0.92rem, label 0.85rem, eyebrow 0.8rem, readout 1.05rem, caption 0.75rem
Spacing: xs 0.35rem, sm 0.5rem, md 0.75rem, lg 1rem, page 1.25rem, block 1.5rem
Radius: xs 4px, sm 6px, md 10px, lg 16px, pill 999px, circle 50%
North Star: "Crew Instruments"
Rules:
- The One Signal Rule. Chart Blue is the only colour that means "you can act here." Status hues report state; categorical hues name things on a map.
- The Tint, Not Fill Rule. Badges and highlighted rows use a 10–25% `color-mix` tint of their hue behind full-strength text of the same hue.
- The Token-Only Rule. Feature CSS Modules read `var(--sf-*)`.
- The Earned Brass Rule. Brass means "you earned this." It is only for things the sailor has earned: reached grade emblem, skill marks, unlocked medals, XP earned.
- The Tabular Rule. Any figure that ticks with playback, sits in a column, or is compared against a neighbour uses `font-variant-numeric: tabular-nums`.
- The Weight Carries It Rule. One family, so hierarchy is weight.
- The Section-Not-Card Rule. A page-level region is a `Section` (heading, actions, content; no surface, no border).
- The Float-Only Rule. A shadow means "this is above the page and will go away." Resting content does not cast one.
Elevation:
- Overlay hairline: 0 1px 4px rgba(0,0,0,0.4)
- Popover: 0 4px 12px rgba(0,0,0,0.35)
- Dialog: 0 8px 24px rgba(4,15,26,0.5)
- Accent glow: 0 2px 12px color-mix(chart-blue 45%)
Don't:
- Don't nest a Card inside a Card, or box a page region that a `Section` should hold.
- Don't put a shadow on resting content (The Float-Only Rule).
- Don't introduce a second interactive accent, or use a status colour as decoration.
- Don't use Brass as decoration, as a warning or on a control.
- Don't use solid status fills for badges; tint them.
- Don't add a second font family to create hierarchy; use weight.
- Don't treat this file's flat tonal look as the design goal.
Components (17): Buttons, Navigation, Stat Tile (signature), Map overlays (signature), Quiz (signature), Primary Button, Ghost Button, Text Field, Section Tabs, Badges, Card, Stat Tiles, Section Eyebrow, Grade Emblem, Course Track, Skill Level Marks, Answer Option
Map: frontend/src/components/ui/Sheet.tsx
Map: frontend/src/components/race/boatSilhouettes.ts
Full: .impeccable/design-full.md (read a section when you need its detail)
