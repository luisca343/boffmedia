import type { PlayerChoices, PlayerProfileView, SharedProfile } from "../../runtime"

export const groups = {
  game: ["controles", "rendimiento", "video", "ambiente", "sonido", "voz"],
  cameras: ["camara", "gestor", "montura", "sacudida", "foto", "vehiculo"],
  system: ["memoria", "java"],
} as const
export const portable = [...groups.game, ...groups.cameras]
const recipes: Record<string, [string, string, string, string]> = {
  daily: ["natural", "equilibrado", "equilibrado", "inmersivo"],
  light: ["natural", "rendimiento", "ligero", "basico"],
  steady: ["accesible", "equilibrado", "ligero", "espacial"],
  scenery: ["inmersiva", "calidad", "cinematografico", "inmersivo"],
  competitive: ["competitiva", "120", "ligero", "espacial"],
}
export function cameraShake(name: string) {
  return ["accesible", "competitiva"].includes(name) ? "sin-efecto" : "con-efecto"
}
export function quickProfiles(view: PlayerProfileView) {
  const seen = new Set<string>()
  const rows: { id: string; values: PlayerChoices }[] = []
  for (const [id, [camara, video, ambiente, sonido]] of Object.entries(recipes)) {
    if (id === "steady" && !view.options.camara) continue
    const plan = { camara, video, rendimiento: video, ambiente, sonido, sacudida: cameraShake(camara) }
    const values = compatible(plan, view)
    const key = JSON.stringify(values)
    if (key !== "{}" && !seen.has(key)) {
      rows.push({ id, values })
      seen.add(key)
    }
  }
  return rows
}
export function compatible(choices: PlayerChoices, view: PlayerProfileView): PlayerChoices {
  const result: PlayerChoices = Object.fromEntries(
    portable.filter((k) => view.options[k]?.includes(choices[k]!)).map((k) => [k, choices[k]!]),
  )
  for (const [id, d] of Object.entries(view.tuning ?? {})) {
    const v = choices[id],
      n = Number(v)
    if (
      v &&
      String(n) === v &&
      Number.isInteger(n) &&
      n >= d.min &&
      n <= d.max &&
      (n - d.min) % d.step === 0
    )
      result[id] = v
  }
  return result
}
export function shared(choices: PlayerChoices, view: PlayerProfileView): SharedProfile {
  const safe = compatible(choices, view)
  for (const [id, d] of Object.entries(view.tuning ?? {})) {
    if (safe[d.group] && d.presets[safe[d.group]!] === safe[id]) delete safe[id]
  }
  return { version: Object.keys(safe).some((k) => k.startsWith("t-")) ? 2 : 1, choices: safe }
}
export function parseProfile(raw: string, view: PlayerProfileView) {
  const input = JSON.parse(raw)
  if (
    ![1, 2].includes(input?.version) ||
    !input.choices ||
    typeof input.choices !== "object" ||
    Array.isArray(input.choices) ||
    Object.keys(input).length !== 2
  )
    throw new Error("invalid")
  const fine = Object.keys(input.choices).some((k) => k.startsWith("t-"))
  if ((fine ? 2 : 1) !== input.version || raw.length > 16384) throw new Error("invalid")
  for (const [key, val] of Object.entries(input.choices)) {
    if (
      /^t-(fps|render|simulation|workers|range|vertical|horizontal|particles|burst|lights|rays|bounces)$/.test(
        key,
      )
    ) {
      if (
        typeof val !== "string" ||
        !/^(0|[1-9][0-9]{0,3})$/.test(val) ||
        (view.tuning?.[key] && !compatible({ [key]: val }, view)[key])
      )
        throw new Error("invalid")
      continue
    }
    if (!portable.some((k) => k === key) || typeof val !== "string" || !/^[a-z0-9-]{1,48}$/.test(val))
      throw new Error("invalid")
  }
  // Common Minecraft video presets can travel between vanilla and DH installations.
  const source = input.choices as PlayerChoices
  if (source.video && source.rendimiento) throw new Error("invalid")
  const adjusted = { ...source }
  if (view.options.video && source.rendimiento) adjusted.video = source.rendimiento
  if (view.options.rendimiento && source.video) adjusted.rendimiento = source.video
  const choices = compatible(adjusted, view)
  if (!Object.keys(choices).length) throw new Error("incompatible")
  return { choices, skipped: Object.keys(source).length - Object.keys(choices).length }
}
export function delta(current: PlayerChoices, draft: PlayerChoices) {
  return Object.fromEntries(Object.entries(draft).filter(([k, v]) => current[k] !== v))
}
