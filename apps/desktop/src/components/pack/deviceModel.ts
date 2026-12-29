import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { compatible, delta } from "./profileModel"

export type Goal = "balanced" | "smooth" | "detail"
type Graphics = {
  name: string
  vendor: string
  vram: number
  shared: number
  kind: "integrated" | "dedicated" | "unknown"
}
type Java = { managed: boolean; target?: number; version?: string; arch?: string; compatible?: boolean }
export interface Device {
  system: string
  ram?: number
  available?: number
  cpu?: string
  cores?: number
  threads?: number
  gpus: Graphics[]
  width?: number
  height?: number
  hz?: number
  free?: number
  disk?: string
  java?: Java
  pack?: {
    mc: string
    mods: number
    heap: number
    source: string
    suggested: number
    author?: number
    java: Java
    requirements?: {
      minRamMib?: number
      recommendedRamMib?: number
      minThreads?: number
      minVramMib?: number
      freeDiskMib?: number
      preset?: string
    }
  }
}
export const levels = ["minimal", "light", "balanced", "quality", "ultra"] as const
export type Level = (typeof levels)[number]
export function propose(d: Device, goal: Goal) {
  const pack = d.pack,
    r = pack?.requirements
  const reasons: string[] = []
  let index = goal === "smooth" ? 1 : goal === "detail" ? 4 : 3
  const limit = (max: number, key: string) => {
    index = Math.min(index, max)
    reasons.push(key)
  }
  const ram = d.ram ?? 0,
    threads = d.threads ?? 0
  const capacity = pack?.suggested ?? 4096
  if (!ram || !threads) limit(1, "unknownSystem")
  if (ram && (ram < Math.max(7800, r?.minRamMib ?? 0) || (pack?.author ?? 0) > capacity)) limit(0, "lowRam")
  else if (ram && ram < Math.max(12000, r?.recommendedRamMib ?? 0)) limit(1, "modestRam")
  else if (ram && ram < 24000) limit(3, "normalRam")
  if (pack && pack.heap > capacity && ram && pack.heap > ram * 0.6) reasons.push("excess")
  if (pack && pack.heap < (pack.author ?? capacity)) reasons.push("smallHeap")
  if (d.available != null && d.available < Math.max(capacity, pack?.heap ?? 0) + 1024) limit(1, "pressure")
  if (threads && threads < Math.max(4, r?.minThreads ?? 0)) limit(0, "weakCpu")
  else if (threads && threads <= 6) limit(1, "fewThreads")
  else if (threads < 12 || (d.cores ?? 6) < 6) limit(2, "midCpu")
  if (!d.gpus.length) limit(1, "noGpu")
  else if (d.gpus.length > 1) limit(2, "hybrid")
  const gpu = d.gpus.length === 1 ? d.gpus[0] : undefined
  if (gpu?.kind === "integrated") limit(1, "integrated")
  if (gpu && !gpu.vram) limit(1, "noGpu")
  else if (gpu && gpu.vram < Math.max(3000, r?.minVramMib ?? 0)) limit(1, "littleVram")
  else if (gpu && gpu.vram < 6000) limit(2, "midVram")
  else if (gpu && gpu.vram < 10000) limit(3, "midVram")
  if ((d.width ?? 0) * (d.height ?? 0) > 4000000) limit(2, "largeDisplay")
  else if (!d.width || !d.height) limit(2, "unknownDisplay")
  if (d.disk === "HDD") limit(2, "slowDisk")
  if (d.free != null && d.free < (r?.freeDiskMib ?? 4096)) limit(1, "lowDisk")
  if (pack?.java.compatible === false) reasons.push("javaMismatch")
  if ((pack?.mods ?? 0) >= 120 && (threads < 16 || ram < 24000)) limit(2, "heavyPack")
  const preferred = levels.findIndex((k) => k === r?.preset)
  if (preferred >= 0 && goal === "balanced") limit(preferred, "authorLevel")
  const competitive = goal === "balanced" && r?.preset === "competitive" && index >= 2
  if (competitive) limit(2, "authorLevel")
  const level = levels[index]!
  const target = competitive ? 120 : [40, 60, 90, 120, 160][index]!
  const hz = d.hz && d.hz >= 30 ? Math.floor(d.hz / 10) * 10 : target
  const fps = Math.min(target, hz)
  if (fps < target) reasons.push("displayLimit")
  if (!reasons.length) reasons.push("headroom")
  return {
    level,
    competitive,
    fps,
    workers: Math.max(1, Math.min([1, 2, 4, 6, 8][index]!, Math.floor(threads / 3))),
    reasons,
  }
}

export function levelChoices(view: PlayerProfileView, level: Level): PlayerChoices {
  const i = levels.indexOf(level)
  const video = ["rendimiento", "rendimiento", "equilibrado", "calidad", "calidad"][i]!
  const choices: PlayerChoices = {
    video,
    rendimiento: video,
    ambiente: i < 2 ? "ligero" : i > 2 ? "cinematografico" : "equilibrado",
    sonido: i < 2 ? "basico" : "inmersivo",
  }
  if (i === 0)
    Object.assign(choices, {
      "t-fps": "40",
      "t-render": "5",
      "t-simulation": "5",
      "t-particles": "300",
      "t-lights": "8",
    })
  if (i === 4)
    Object.assign(choices, {
      "t-fps": "160",
      "t-render": "16",
      "t-simulation": "10",
      "t-range": "192",
      "t-workers": "8",
    })
  return compatible(choices, view)
}
export function competitiveChoices(view: PlayerProfileView) {
  return compatible({ video: "120", rendimiento: "120", ambiente: "ligero", sonido: "espacial" }, view)
}
export function automatic(view: PlayerProfileView, d: Device, goal: Goal) {
  const plan = propose(d, goal)
  const preset = plan.competitive ? competitiveChoices(view) : levelChoices(view, plan.level)
  const values = compatible(
    { ...preset, "t-fps": String(plan.fps), "t-workers": String(plan.workers) },
    view,
  )
  return { ...plan, values }
}
export function baseline(view: PlayerProfileView): PlayerChoices {
  return {
    ...view.current,
    ...Object.fromEntries(Object.entries(view.tuning ?? {}).map(([k, v]) => [k, v.now])),
  }
}
export function merge(
  view: PlayerProfileView,
  prev: PlayerChoices,
  values: PlayerChoices,
  locked: string[] = [],
) {
  const next = { ...prev }
  for (const [key, value] of Object.entries(values)) {
    if (view.tuning?.[key] || locked.includes(key)) continue
    next[key] = value
    for (const [id, d] of Object.entries(view.tuning ?? {})) {
      if (d.group === key) next[id] = d.presets[value] ?? d.now
    }
  }
  for (const [key, d] of Object.entries(view.tuning ?? {})) {
    if (!locked.includes(d.group) && values[key] != null) next[key] = values[key]!
  }
  return next
}
export function pendingChoices(view: PlayerProfileView, draft: PlayerChoices) {
  const changes = delta(baseline(view), draft)
  // Reapply an explicit slider value even if a preset would reset it to something else.
  for (const [id, d] of Object.entries(view.tuning ?? {})) {
    if (changes[d.group] && draft[id] !== d.presets[draft[d.group]!] && draft[id] !== "custom")
      changes[id] = draft[id]!
  }
  return changes
}
