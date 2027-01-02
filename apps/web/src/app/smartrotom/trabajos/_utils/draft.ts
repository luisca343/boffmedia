import type { Frame } from "../_components/model"

/** How the game opens the list of cargo modules. */
const MODULES = /^M\Sdulos: (.*)$/

/** What a contract can be made of: the modules and the depots the server lists. */
export function formOf(frame: Frame | null): { modules: string[]; sites: string[] } | null {
  const lines = frame?.lines ?? []
  const modules = lines.flatMap((line) => MODULES.exec(line)?.[1].split(",").map((m) => m.trim()).filter(Boolean) ?? [])
  const sites = lines.flatMap((line) => /^(\S+) · -?\d+ -?\d+ -?\d+$/.exec(line)?.[1] ?? [])
  return modules.length > 0 && sites.length > 1 ? { modules, sites } : null
}

/** `who` is the number of the player in the registry: with it the contract also works while they are offline. */
export type Draft = { who: string; from: string; to: string; module: string; lots: number; amount: number; minutes: number; locker: boolean }

/** As many lots as slots has the bar of the player: the goods come from there. */
const LOTS = 9

const whole = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max

/** The question whose answer is the terms of the contract, or null while something is missing. */
export function previewOf(d: Draft): string | null {
  if (!/^[\w-]{1,36}$/.test(d.who) || !d.from || !d.to || d.from === d.to || !d.module) return null
  if (!whole(d.lots, LOTS) || !whole(d.amount, 999_999_999) || !whole(d.minutes, 10_080)) return null
  return `private:preview:${d.who} ${d.from} ${d.to} ${d.module} ${Array(d.lots).fill(d.amount).join(",")} ${d.minutes} ${d.locker ? "taquilla" : "manual"}`
}
