"use client"

import { CAPTION_11, Icon, IconButton } from "@boffmedia/ui"
import { cn } from "@boffmedia/ui/cn"
import { useVgcT } from "../../i18n"
import { PokemonSprite } from "./ui/PokemonSprite"
import { cssVars } from "./ui/theme"
import type { CalcPokemon } from "../_types/calculator"

interface Props {
  label: string
  color: string
  pokes: CalcPokemon[]
  max: number
  addLabel: string
  onEdit: (idx: number) => void
  onRemove: (idx: number) => void
  onAdd: () => void
}

// team / threats slot column for the matrix.
export function TeamSlots({ label, color, pokes, max, addLabel, onEdit, onRemove, onAdd }: Props) {
  const tp = useVgcT("calc.panel")
  return (
    <div className="grid content-start gap-2" style={cssVars({ "--cxc": color })}>
      <div className={cn(CAPTION_11, "flex items-center gap-2 font-bold")} style={{ color: "var(--cxc)" }}>
        {label}
        <span className="ml-auto font-semibold text-txt-dim">
          {pokes.length}/{max}
        </span>
      </div>
      {pokes.map((p, i) => (
        <div key={i} className="flex items-stretch gap-1">
          <button
            type="button"
            onClick={() => onEdit(i)}
            title={p.name}
            className="flex min-w-0 flex-1 items-center gap-2 border border-l-[3px] border-solid border-line bg-panel px-[0.5625rem] py-[0.4375rem] text-left transition-[border-color,background] duration-fast hover:border-line-2 hover:bg-panel-2 focus-edge"
            style={{ borderLeftColor: "var(--cxc)" }}
          >
            <PokemonSprite name={p.name} size={30} />
            <span className="min-w-0">
              <span className="block truncate font-display text-12/[1.1] font-bold uppercase tracking-text">{p.name}</span>
              <span className="block truncate font-mono text-10/[1.3] text-txt-dim">{p.item !== "None" ? p.item : tp(`natures.${p.nature}`)}</span>
            </span>
          </button>
          <IconButton
            name="x"
            size="sm"
            voice="quiet"
            aria-label={`✕ ${p.name}`}
            onClick={() => onRemove(i)}
            className="self-center hover:text-bad"
          />
        </div>
      ))}
      {pokes.length < max && (
        <button
          type="button"
          onClick={onAdd}
          className={cn("flex h-control-sm cursor-pointer items-center justify-center gap-[0.4375rem] border border-dashed border-line-2 bg-transparent px-2 text-txt-dim transition-[color,border-color] duration-fast hover:border-accent-line hover:text-accent-bright focus-edge", CAPTION_11)}
        >
          <Icon name="plus" size={13} />
          {addLabel}
        </button>
      )}
    </div>
  )
}
