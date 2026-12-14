"use client"

import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { LigaService } from "@/services/api/smartrotom/ligaService"
import type { Registry } from "@/types/pokedex"
import { Button, Icon, Skeleton, Sprite } from "./ui"
import { useRookerUuid } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import type { DraftAttachment } from "../_stores/composeStore"

/** How many of the newest rows each list offers. The registry caps at 500; a picker has no use for them all. */
const PICKER_LIMIT = 48

/** Registry rows read for the capture list: sightings are dropped, so read past PICKER_LIMIT. */
const CAPTURE_WINDOW = 200

/** The registry rows now carry their row id (the capture a trino attaches is addressed by it). */
type RegistryRow = Registry & { id?: number }

/** The attachments picked from the reader's own records; Foto and Lugar are made, not picked. */
export type PickerKind = Extract<DraftAttachment, { kind: "capture" | "battle" }>["kind"]

function usePickerCaptures(uuid: string | null) {
  const t = useTranslations("rooker")
  return useQuery({
    queryKey: ["rooker", "picker", "capture", uuid],
    queryFn: async () => {
      const res = await PokemonService.getPokedexRegistries(uuid!, { limit: CAPTURE_WINDOW })
      if (!res.success || !res.data) throw new Error(res.userMessage ?? t("picker.loadError"))
      return (res.data as RegistryRow[])
        .filter((r) => r.id != null && Boolean(r.caughtAt))
        .slice(0, PICKER_LIMIT)
    },
    enabled: Boolean(uuid),
    staleTime: 30_000,
  })
}

function usePickerReplays(uuid: string | null) {
  const t = useTranslations("rooker")
  return useQuery({
    queryKey: ["rooker", "picker", "battle", uuid],
    queryFn: async () => {
      const res = await LigaService.getPlayerReplays(uuid!)
      if (!res.success || !res.data) throw new Error(res.userMessage ?? t("picker.loadError"))
      // The route returns every replay the player took part in; only the newest are offered.
      return res.data.slice(0, PICKER_LIMIT)
    },
    enabled: Boolean(uuid),
    staleTime: 30_000,
  })
}

function Note({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2.5 px-rk-x py-4 text-[0.875rem] leading-relaxed text-rk-fg-muted">
      <p>{children}</p>
      {action}
    </div>
  )
}

/**
 * The list under the composer's Captura / Combate buttons: the reader's own newest
 * captures (the Pokédex registry) or battles (the Liga's replay log). One pick fills the
 * composer's single attachment; the ids it carries are the `captureId` / `replayId` the
 * API already takes. Nothing here is typed or pasted, so nothing can be made up.
 */
export function AttachmentPicker({
  kind,
  selectedId,
  onPick,
}: {
  kind: PickerKind
  selectedId: number | null
  onPick: (a: DraftAttachment) => void
}) {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const { relTime } = useFormat()
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const captures = usePickerCaptures(kind === "capture" ? uuid : null)
  const replays = usePickerReplays(kind === "battle" ? uuid : null)
  const q = kind === "capture" ? captures : replays

  if (q.isLoading) {
    return (
      <div className="grid grid-cols-4 gap-1.5 px-rk-x py-3 rkp-470:grid-cols-3" aria-busy="true">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-square" />
        ))}
      </div>
    )
  }

  if (q.isError) {
    return (
      <Note
        action={
          <Button variant="neutral" size="sm" onClick={() => q.refetch()}>
            {t("common.retry")}
          </Button>
        }
      >
        {t("picker.loadError")}
      </Note>
    )
  }

  if (kind === "capture") {
    const rows = captures.data ?? []
    if (!rows.length) return <Note>{t("picker.capture.empty")}</Note>
    return (
      <div>
        <p className="px-rk-x pb-2 pt-3 text-[0.8125rem] font-bold text-rk-fg">{t("picker.capture.title")}</p>
        <div className="grid grid-cols-4 gap-1.5 px-rk-x pb-3 rkp-470:grid-cols-3">
          {rows.map((r) => {
            const name = allPokemon.find((p) => p.dex === r.pokemonId)?.name ?? `#${r.pokemonId}`
            const shiny = Boolean(r.paletteId) && r.paletteId !== "none"
            const on = selectedId === r.id
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onPick({
                    kind: "capture",
                    id: r.id as number,
                    pokemonId: r.pokemonId,
                    form: r.formId || "base",
                    palette: r.paletteId || "none",
                    shiny,
                  })
                }
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-between overflow-hidden rounded-rk border bg-rk-card p-1 transition-colors hover:bg-rk-elevated",
                  on ? "border-rk-accent ring-1 ring-rk-accent" : shiny ? "border-rk-shiny/60" : "border-rk-line",
                )}
              >
                {shiny && <Icon name="sparkle" size={12} fill className="absolute right-1 top-1 text-rk-shiny" />}
                <Sprite dex={r.pokemonId} form={r.formId} palette={r.paletteId} size={52} alt="" />
                <span className="w-full truncate text-center text-[0.6875rem] font-bold capitalize leading-tight text-rk-fg">
                  {name.toLowerCase()}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const rows = replays.data ?? []
  if (!rows.length) return <Note>{t("picker.battle.empty")}</Note>
  return (
    <div>
      <p className="px-rk-x pb-2 pt-3 text-[0.8125rem] font-bold text-rk-fg">{t("picker.battle.title")}</p>
      <ul className="px-rk-x pb-3">
        {rows.map((r) => {
          const decided = Boolean(r.winner)
          const won = decided && r.winner === uuid
          const on = selectedId === r.id
          return (
            <li key={r.id} className="mb-1.5">
              <button
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onPick({
                    kind: "battle",
                    id: r.id,
                    side1: r.side1,
                    side2: r.side2,
                    winner: r.winner || null,
                    createdAt: r.createdAt ?? null,
                  })
                }
                className={cn(
                  "flex w-full items-center gap-3 rounded-rk border bg-rk-card px-3 py-2.5 text-left transition-colors hover:bg-rk-elevated",
                  on ? "border-rk-accent ring-1 ring-rk-accent" : "border-rk-line",
                )}
              >
                <Icon name="swords" size={18} className="flex-none text-rk-fg-muted" />
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate font-rk-display text-[0.9375rem] font-extrabold",
                    !decided ? "text-rk-fg-muted" : won ? "text-rk-accent-ink" : "text-rk-bad-ink",
                  )}
                >
                  {!decided ? t("card.battle.undecided") : won ? t("card.battle.victory") : t("card.battle.defeat")}
                </span>
                <span className="flex-none whitespace-nowrap text-[0.8125rem] text-rk-fg-muted">
                  {relTime(r.createdAt)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
