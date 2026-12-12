"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import { usePcNames } from "../_hooks/usePcNames"
import type { ExtendedPokemonW, Mon } from "../_types/pc.types"
import { WALLPAPER_CLASS, wallpaperPatternStyle } from "../_utils/boxThemes"
import { POKEMON_PER_BOX } from "../_utils/constants"
import { decodeShare, type ShareError, type SharedBox } from "../_utils/shareCode"
import { PokemonSlot } from "./PokemonSlot"
import { Button, Chip, Icon, Modal, Sprite, Textarea } from "./ui"

const ERROR_KEY: Record<ShareError, string> = {
  empty: "viewer.errorEmpty",
  prefix: "viewer.errorPrefix",
  tooLong: "viewer.errorTooLong",
  base64: "viewer.errorFormat",
  shape: "viewer.errorFormat",
}

/**
 * A box someone else shared, read-only. The code lives in this component's state and
 * nowhere else — not the URL, not the store — and every value drawn comes from
 * `decodeShare`, so a pasted code can only ever paint numbers and plain text.
 */
export function ShareViewer({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const [input, setInput] = useState("")
  const [error, setError] = useState<ShareError | null>(null)
  const [box, setBox] = useState<SharedBox | null>(null)
  const [sel, setSel] = useState(-1)

  const open = () => {
    const out = decodeShare(input)
    if (!out.ok) {
      setError(out.error)
      return
    }
    setError(null)
    setSel(-1)
    setBox(out.box)
  }

  const another = () => {
    setBox(null)
    setInput("")
    setError(null)
  }

  // The code carries no stats or moves, so these are display stubs for the slot only.
  const cells = useMemo(() => {
    if (!box) return []
    return Array.from({ length: POKEMON_PER_BOX }, (_, i): Mon | null => {
      const m = box.mons[i]
      if (!m) return null
      const species = speciesByDex[m.dex]?.name ?? `#${m.dex}`
      const pokemon = {
        dex: m.dex,
        species,
        name: species,
        level: m.level,
        palette: m.shiny ? "shiny" : "none",
        item: "item.minecraft.air",
      } as unknown as ExtendedPokemonW
      return { pokemon, loc: { kind: "box", box: 0, index: i }, key: "" }
    })
  }, [box, speciesByDex])

  const picked = sel >= 0 ? cells[sel] : null
  const footer = (
    <>
      {box && (
        <Button variant="neutral" onClick={another}>
          {t("viewer.another")}
        </Button>
      )}
      <Button variant="accent" className="ml-auto" onClick={onClose}>
        {t("viewer.close")}
      </Button>
    </>
  )

  return (
    <Modal
      onClose={onClose}
      title={box ? box.name || t("viewer.sharedBox") : t("viewer.open")}
      subtitle={box ? t("viewer.count", { count: box.mons.length, max: POKEMON_PER_BOX }) : undefined}
      icon="share"
      width={720}
      footer={footer}
      headerExtra={
        box ? (
          <Chip>
            <Icon name="info" size={12} />
            {t("viewer.readOnly")}
          </Chip>
        ) : undefined
      }
    >
      {!box ? (
        <div className="flex flex-col gap-2.5 p-[1.125rem]">
          <p className="text-[0.8125rem] text-pc-fg-muted">{t("viewer.intro")}</p>
          <Textarea
            value={input}
            autoFocus
            spellCheck={false}
            aria-label={t("viewer.codeLabel")}
            aria-invalid={error !== null}
            placeholder="SRPC1.…"
            onChange={(e) => {
              setInput(e.target.value)
              setError(null)
            }}
            className="h-24 font-pc-mono"
            style={{ fontSize: 11, lineHeight: 1.5, resize: "none" }}
          />
          {error && (
            <p role="alert" className="text-[0.8125rem] text-pc-rose">
              {t(ERROR_KEY[error])}
            </p>
          )}
          <div>
            <Button variant="accent" disabled={!input.trim()} onClick={open}>
              {t("viewer.openAction")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 p-[1.125rem]">
          <p className="text-[0.75rem] text-pc-fg-subtle">{t("viewer.readOnlyHint")}</p>
          <div className="relative overflow-hidden rounded-[14px] border border-pc-line">
            <span aria-hidden className={`pc-wp ${WALLPAPER_CLASS[box.theme]}`} />
            <span aria-hidden className="pointer-events-none absolute inset-0" style={wallpaperPatternStyle(box.theme, "panel")} />
            <div className="relative z-10 grid grid-cols-10 gap-[0.3125rem] p-3.5">
              {cells.map((mon, i) => (
                <PokemonSlot
                  key={i}
                  mon={mon}
                  loc={null}
                  readOnly
                  selected={i === sel}
                  onSelect={() => setSel(i === sel ? -1 : i)}
                />
              ))}
            </div>
          </div>
          <div className="min-h-[4.5rem]" aria-live="polite">
            {picked ? (
              <div className="flex items-center gap-3.5">
                <Sprite
                  dex={picked.pokemon.dex}
                  palette={picked.pokemon.palette}
                  className="h-[4.5rem] w-[4.5rem] flex-none"
                />
                <div className="min-w-0">
                  <h3 className="flex items-center gap-1.5 truncate font-pc-display text-lg font-bold">
                    {names.speciesName(picked.pokemon.species)}
                    {picked.pokemon.palette === "shiny" && <Chip className="text-pc-amber">{t("slot.shiny")}</Chip>}
                  </h3>
                  <p className="font-pc-mono text-xs text-pc-fg-muted">
                    #{String(picked.pokemon.dex).padStart(3, "0")} · {t("detail.level")} {picked.pokemon.level}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[0.8125rem] text-pc-fg-subtle">
                {box.mons.length ? t("viewer.pickHint") : t("viewer.emptyBox")}
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
