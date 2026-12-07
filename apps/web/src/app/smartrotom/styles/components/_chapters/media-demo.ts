// Demo data for the MewTube and MewTwitch kit chapters (plan D-24). Local strings only:
// no network, no images, no remote URLs. The names are the ones the kit boards use.

/** One button state as the kit draws it: the classes that force the state without a pointer. */
export interface ForcedState {
  key: string
  label: string
  /** Appended to the real Button's className. `!` wins over the variant's own `hover:` / `active:` classes. */
  force: string
  disabled?: boolean
}

// ── MewTube ────────────────────────────────────────────────────────────────
export const TUBE_BUTTON_STATES: Record<"accent" | "outline" | "soft", ForcedState[]> = {
  accent: [
    { key: "rest", label: "Reposo", force: "" },
    { key: "hover", label: "Hover", force: "!bg-mtb-accent-hover" },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtb-accent-text" },
    { key: "pressed", label: "Pulsado", force: "!bg-mtb-accent-pressed" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
  outline: [
    { key: "rest", label: "Reposo", force: "" },
    { key: "hover", label: "Hover", force: "!border-mtb-outline-hover-line !bg-mtb-outline-hover" },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtb-accent-text" },
    { key: "pressed", label: "Pulsado", force: "!border-mtb-outline-pressed-line !text-mtb-ink-pressed" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
  soft: [
    { key: "rest", label: "Reposo", force: "" },
    { key: "hover", label: "Hover", force: "!text-mtb-soft-hover-ink" },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtb-accent-text" },
    { key: "pressed", label: "Pulsado", force: "!bg-mtb-soft-pressed !text-mtb-ink-pressed" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
}

export const TUBE_TOKENS = [
  ["bg-mtb-bg", "Fondo"],
  ["bg-mtb-surface", "Superficie"],
  ["bg-mtb-raised", "Elevado"],
  ["bg-mtb-avatar", "Avatar"],
  ["bg-mtb-ink", "Tinta"],
  ["bg-mtb-ink-2", "Tinta 2"],
  ["bg-mtb-ink-3", "Tinta 3"],
  ["bg-mtb-line-2", "Línea 2"],
  ["bg-mtb-line-3", "Línea 3"],
  ["bg-mtb-accent", "Acento"],
  ["bg-mtb-accent-text", "Acento · texto"],
  ["bg-mtb-accent-ink", "Sobre acento"],
  ["bg-mtb-live", "Directo"],
  ["bg-mtb-bad", "Error"],
] as const

export const TUBE_STATE_TOKENS = [
  ["bg-mtb-accent-hover", "Acento · hover"],
  ["bg-mtb-accent-pressed", "Acento · pulsado"],
  ["bg-mtb-outline-hover", "Contorno · hover"],
  ["bg-mtb-soft-pressed", "Suave · pulsado"],
  ["bg-mtb-ink-pressed", "Tinta · pulsado"],
] as const

export const TUBE_TYPE_ROWS = [
  { meta: "text-mtb-h1 · Lexend 700 · 40", cls: "font-mtb-display text-mtb-h1", text: "Lo último en Boffmedia" },
  { meta: "text-mtb-h2 · Lexend 600 · 24", cls: "font-mtb-display text-mtb-h2", text: "Seguir viendo" },
  { meta: "text-mtb-card · Inter 600 · 15", cls: "font-mtb text-mtb-card", text: "Así se construyó el estadio del spawn" },
  { meta: "text-mtb-body · Inter 400 · 14", cls: "font-mtb text-mtb-body", text: "Lo que marques con «Ver más tarde» aparece aquí." },
  { meta: "text-mtb-meta · Inter 400 · 13", cls: "font-mtb text-mtb-meta", text: "AuraGym · 2,1 k visitas · hace 3 días" },
] as const

export const TUBE_VIDEO = {
  href: "#",
  title: "Así se construyó el estadio del spawn, paso a paso y con todos los materiales",
  duration: "18:24",
  channelName: "AuraGym",
  channelHref: "#",
  meta: "2,1 k visitas · hace 3 días",
} as const

export const TUBE_VIDEO_ROW = {
  href: "#",
  title: "Reglamento de diciembre explicado en diez minutos",
  duration: "10:12",
  meta: "1,4 k visitas · hace 5 días",
  description: "Qué cambia en el Reglamento de diciembre y cómo afecta a los equipos que se usan en el servidor.",
  channelName: "LaPokeTaberna",
  channelHref: "#",
} as const

// ── MewTwitch ──────────────────────────────────────────────────────────────
export const TWITCH_BUTTON_STATES: Record<"primary" | "outline" | "ghost", ForcedState[]> = {
  primary: [
    { key: "rest", label: "Reposo", force: "" },
    { key: "hover", label: "Hover", force: "!shadow-mtw-btn-hover" },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtw-pick-soft" },
    { key: "pressed", label: "Pulsado", force: "!bg-mtw-btn-pressed" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
  outline: [
    { key: "rest", label: "Reposo", force: "" },
    {
      key: "hover",
      label: "Hover",
      force: "!border-mtw-outline-hover-line !bg-mtw-outline-hover !text-mtw-outline-hover-line",
    },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtw-pick-soft" },
    { key: "pressed", label: "Pulsado", force: "!border-mtw-outline-pressed-line !text-mtw-ink-pressed" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
  ghost: [
    { key: "rest", label: "Reposo", force: "" },
    { key: "hover", label: "Hover", force: "!bg-mtw-ghost-hover !text-mtw-ink" },
    { key: "focus", label: "Foco visible", force: "outline outline-2 outline-offset-2 outline-mtw-pick-soft" },
    { key: "pressed", label: "Pulsado", force: "!text-mtw-ghost-pressed-ink" },
    { key: "disabled", label: "Desactivado", force: "", disabled: true },
  ],
}

export const TWITCH_TOKENS = [
  ["bg-mtw-bg", "Fondo"],
  ["bg-mtw-surface", "Superficie"],
  ["bg-mtw-raised", "Elevado"],
  ["bg-mtw-select", "Selección"],
  ["bg-mtw-avatar", "Avatar"],
  ["bg-mtw-pending", "Pendiente"],
  ["bg-mtw-ink", "Tinta"],
  ["bg-mtw-ink-2", "Tinta 2"],
  ["bg-mtw-ink-3", "Tinta 3"],
  ["bg-mtw-line-2", "Línea 2"],
  ["bg-mtw-btn", "Botón"],
  ["bg-mtw-pick", "Selección · acento"],
  ["bg-mtw-pick-soft", "Selección · suave"],
  ["bg-mtw-live", "Directo"],
  ["bg-mtw-live-fill", "Directo · relleno"],
  ["bg-mtw-ok", "Conectado"],
  ["bg-mtw-warn", "Aviso"],
  ["bg-mtw-mod", "Moderador"],
] as const

export const TWITCH_STATE_TOKENS = [
  ["bg-mtw-btn-pressed", "Botón · pulsado"],
  ["bg-mtw-outline-hover", "Contorno · hover"],
  ["bg-mtw-ghost-hover", "Fantasma · hover"],
  ["bg-mtw-ink-pressed", "Tinta · pulsado"],
  ["bg-mtw-ghost-pressed-ink", "Fantasma · pulsado"],
] as const

export const TWITCH_TYPE_ROWS = [
  { meta: "text-mtw-h1 · Orbitron 700 · 26", cls: "font-mtw-display text-mtw-h1", text: "Directos en curso" },
  { meta: "text-mtw-h3 · Orbitron 600 · 18", cls: "font-mtw-display text-mtw-h3", text: "Nadie está en el aire" },
  { meta: "text-mtw-body · Inter 400 · 14", cls: "font-mtw text-mtw-body", text: "Clasificatorias del torneo de enero · mesa 1" },
  { meta: "text-mtw-label · Inter 600 · 13", cls: "font-mtw text-mtw-label", text: "Acerca del canal" },
  { meta: "text-mtw-num · Plex Mono 500 · 12", cls: "font-mtw-mono text-mtw-num", text: "312 · 2:14:08" },
] as const

export const TWITCH_ROWS = [
  { rank: 1, channel: "LaPokeTaberna", title: "Clasificatorias del torneo de enero · mesa 1", category: "Pokémon Showdown", viewers: 312, uptime: "2:14:08" },
  { rank: 2, channel: "AuraGym", title: "Construyendo el estadio nuevo", category: "Minecraft", viewers: 148, uptime: "0:52:40" },
  { rank: 3, channel: "Liga Sprite", title: "Draft de la liga, ronda 3", category: "Pokémon Showdown", viewers: 64, uptime: "1:07:15" },
] as const

export const TWITCH_CHAT = [
  { who: "arbitro_boff", badge: "MOD", text: "mapache_vgc contra AuraGym, al mejor de tres." },
  { who: "CriaderoKanto", badge: "BOFF", text: "Ese equipo de lluvia lo crié yo, que conste." },
  { who: "Canal Píxel", badge: "", text: "Vaya lectura en el turno 2." },
] as const
