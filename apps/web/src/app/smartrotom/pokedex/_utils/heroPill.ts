// Overlay controls on the hero portrait. Same vocabulary as the design's form switch
// (.entry-hero-form-switch: 12px/500, radius 7, surface-400, active rgba(249,115,22,.14) +
// primary-200), on a translucent chip so they read over the model or sprite.
const base =
  "pointer-events-auto inline-flex h-7 items-center gap-1 rounded-[7px] border px-2.5 text-[0.6875rem] font-medium backdrop-blur-md transition-colors disabled:cursor-not-allowed disabled:opacity-40"

export const heroPill = `${base} border-white/[0.06] bg-[rgba(10,15,26,0.7)] text-pk-surface-300 hover:bg-white/[0.06] hover:text-pk-surface-50`

export const heroPillActive = `${base} border-[var(--pk-accent-ui,#fb923c)] bg-[color-mix(in_oklab,var(--pk-accent-ui,#fb923c)_20%,transparent)] text-pk-surface-50`
