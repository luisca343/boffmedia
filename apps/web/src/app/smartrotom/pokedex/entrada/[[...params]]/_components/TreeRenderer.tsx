import React from "react"
import { SubTree, PokemonEvo } from "@/types/pokedex"
import { Evolution } from "@/types/Pokemon"
import { ChevronRightIcon } from "@boffmedia/ui"
import { getEvolutionMethod } from "./EvolutionConditions"
import { EvoNodeCard } from "./EvoNodeCard"

const LINE = "bg-white/[0.12]"

// Horizontal evolution chain (entry-evo), drawn as a tree: a stage connects to its evolutions
// through a bracket (parent ─┬─ method → child). Branches (Eevee, Toxtricity) stack vertically;
// a linear chain is one straight line. The method that leads into the entry on screen is tinted.
export function TreeRenderer({ tree, t, currentDex, currentForm }: { tree: SubTree; t: any; currentDex: number; currentForm: string }) {
  // Branches can repeat a species in different forms (Toxtricity/Punktricity: amped vs lowkey):
  // highlight only the node for the form on screen, unless the tree has no node for that form.
  const formInTree = treeHas(tree, (dex, form) => dex === currentDex && form === currentForm)
  const isCurrent = (dex: number, form: string) => dex === currentDex && (!formInTree || form === currentForm)
  return (
    <div className="flex w-max flex-col gap-6">
      {Object.keys(tree).map((key) => (
        <EvoBranch key={key} node={tree[key]} formKey={key} t={t} isCurrent={isCurrent} />
      ))}
    </div>
  )
}

const formOf = (formKey: string) => formKey.split("_")[1] || "base"

function treeHas(tree: SubTree, match: (dex: number, form: string) => boolean): boolean {
  return Object.entries(tree ?? {}).some(([key, node]) => match(node.dex, formOf(key)) || treeHas(node.evos, match))
}

function EvoBranch({ node, formKey, t, isCurrent }: { node: PokemonEvo; formKey: string; t: any; isCurrent: (dex: number, form: string) => boolean }) {
  const form = formOf(formKey)
  if (!node.pkm) return null
  const evoKeys = Object.keys(node.evos || {}).filter((key) => node.evos[key]?.pkm)

  return (
    <div className="flex items-center">
      <EvoNodeCard dex={node.dex} form={form} current={isCurrent(node.dex, form)} />
      {evoKeys.length > 0 && (
        <>
          <div aria-hidden="true" className={`h-px w-3 shrink-0 ${LINE}`} />
          <ul className="flex flex-col">
            {evoKeys.map((key, i) => {
              const child = node.evos[key]
              const leadsHere = isCurrent(child.dex, formOf(key))
              // The bracket's vertical bar runs between the first and last branch's centres, so
              // each row draws its own piece of it; a single branch needs no bar at all.
              const bar =
                evoKeys.length === 1 ? null
                  : i === 0 ? "top-1/2 bottom-0"
                    : i === evoKeys.length - 1 ? "top-0 bottom-1/2"
                      : "inset-y-0"
              return (
                <li key={key} className="relative flex items-center py-2 pl-3">
                  {bar && <span aria-hidden="true" className={`absolute left-0 w-px ${bar} ${LINE}`} />}
                  <span aria-hidden="true" className={`absolute left-0 top-1/2 h-px w-3 ${LINE}`} />
                  <EvoMethod methods={child.methods ?? []} t={t} highlighted={leadsHere} />
                  <EvoArrow highlighted={leadsHere} />
                  <EvoBranch node={child} formKey={key} t={t} isCurrent={isCurrent} />
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

function EvoMethod({ methods, t, highlighted }: { methods: Evolution[]; t: any; highlighted: boolean }) {
  return (
    <div
      className={`w-[11.5rem] shrink-0 rounded-lg border px-3 py-2 text-center ${
        highlighted ? "border-pk-primary-400/40 bg-pk-primary-400/[0.06]" : "border-white/[0.08] bg-white/[0.03]"
      }`}
    >
      {methods.length ? (
        methods.map((m, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <div className="my-1.5 flex items-center gap-2 font-pk-mono text-[0.5625rem] uppercase tracking-[0.12em] text-pk-surface-500 before:h-px before:flex-1 before:bg-white/[0.08] after:h-px after:flex-1 after:bg-white/[0.08]">
                {t("evoTree.or")}
              </div>
            )}
            {getEvolutionMethod(m, t)}
          </React.Fragment>
        ))
      ) : (
        <span className="text-[0.75rem] font-semibold text-pk-surface-100">{t("evoTree.evolves")}</span>
      )}
    </div>
  )
}

function EvoArrow({ highlighted }: { highlighted: boolean }) {
  return (
    <div aria-hidden="true" className="mr-0.5 flex shrink-0 items-center">
      <div className={`h-px w-5 ${highlighted ? "bg-pk-primary-400/50" : LINE}`} />
      <ChevronRightIcon className={`-ml-2 h-3.5 w-3.5 ${highlighted ? "text-pk-primary-300" : "text-pk-surface-500"}`} />
    </div>
  )
}
