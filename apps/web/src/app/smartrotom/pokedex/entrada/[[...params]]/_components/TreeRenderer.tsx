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
    <div className="flex w-full min-w-max flex-col gap-6">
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
    // A stage with evolutions grows so its connectors stretch across the row; a final stage keeps
    // its own width so the chain ends on the Pokémon, not on empty space.
    // `flex-auto` (basis = content), not `flex-1` (basis 0): with basis 0 a later stage splits the
    // row with the connector before it and then spends its half on cards, so each connector down
    // the chain came out shorter than the one before. With content bases, every connector gets
    // the same share of the leftover space.
    <div className={`flex items-center ${evoKeys.length > 0 ? "flex-auto" : ""}`}>
      <EvoNodeCard dex={node.dex} form={form} current={isCurrent(node.dex, form)} />
      {evoKeys.length > 0 && (
        <>
          <div aria-hidden="true" className={`h-px w-3 shrink-0 ${LINE}`} />
          <ul className="m-0 flex flex-1 list-none flex-col p-0">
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

// The condition is a label on the connector, not a box: it reads as "how you get from A to B".
// Rows 1fr / auto / 1fr keep the line at the exact vertical centre, level with the bracket lines,
// however many lines the condition text takes.
function EvoMethod({ methods, t, highlighted }: { methods: Evolution[]; t: any; highlighted: boolean }) {
  return (
    <div className="grid min-w-[9.5rem] flex-[1_1_9.5rem] grid-rows-[1fr_auto_1fr]">
      <div className={`self-end px-2 pb-1.5 text-center text-[0.75rem] leading-snug ${highlighted ? "text-pk-surface-50" : "text-pk-surface-300"}`}>
        {methods.length ? (
          methods.map((m, i) => (
            <React.Fragment key={i}>
              {i > 0 && <div className="my-1 font-pk-mono text-[0.5625rem] uppercase tracking-[0.12em] text-pk-surface-500">{t("evoTree.or")}</div>}
              {getEvolutionMethod(m, t)}
            </React.Fragment>
          ))
        ) : (
          <span className="font-semibold">{t("evoTree.evolves")}</span>
        )}
      </div>
      <div aria-hidden="true" className={`h-px ${highlighted ? "bg-[var(--pk-accent-ui,#fb923c)]" : LINE}`} />
      <div aria-hidden="true" />
    </div>
  )
}

function EvoArrow({ highlighted }: { highlighted: boolean }) {
  return (
    <div aria-hidden="true" className="mr-1 flex shrink-0 items-center">
      <ChevronRightIcon className={`-ml-1.5 h-3.5 w-3.5 ${highlighted ? "text-[var(--pk-accent-ui,#fb923c)]" : "text-pk-surface-500"}`} />
    </div>
  )
}
