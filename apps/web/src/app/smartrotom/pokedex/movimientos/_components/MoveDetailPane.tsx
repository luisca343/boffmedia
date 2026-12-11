"use client"
import { useGetMove } from "@/hooks/pokemon/useGetMove"
import { useGetPokemonByMove } from "@/hooks/pokemon/useGetPokemonByMove"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { TypeChip } from "../../_components/ui"
import { DataStrip, DetailHeading, DetailSkeleton, LeadText, LearnerGrid, RefLoadFailed, RefUnknown, speciesCount } from "../../_components/RefDetail"
import { getMoveTranslationKey, getTranslatedMoveName } from "@/utils/pokemonTranslations"
import { useCrumbLabel } from "@/components/smartrotom/behavior/crumbLabels"

export function MoveDetailPane({ moveKey, level = 2 }: { moveKey: string; level?: 1 | 2 }) {
  const t = useTranslations("pokedex")
  const { move, error, statusCode, refetch } = useGetMove(moveKey)
  const { pokemon, statusCode: learnersStatus } = useGetPokemonByMove(moveKey)
  // On its own page the URL segment is the move key; the breadcrumb shows the heading instead.
  useCrumbLabel(level === 1 ? moveKey : undefined, move ? getTranslatedMoveName(move.attackName, t) : undefined)

  // 404 = the API does not know the move: an unknown name, not a failed load.
  if (statusCode === 404 || learnersStatus === 404) return <RefUnknown kind="move" />
  if (!move && error) return <RefLoadFailed retry={() => void refetch()} />
  if (!move) return <DetailSkeleton />

  const name = getTranslatedMoveName(move.attackName, t)
  const descKey = `${getMoveTranslationKey(move.attackName)}_description`
  const catKey = (move.attackCategory || "").toLowerCase()
  const typeKey = (move.attackType || "").toLowerCase()
  const learners = ((pokemon as any[]) ?? []) as { speciesID: number; form?: string; spriteUrl?: string }[]

  return (
    <div className="flex flex-col gap-4">
      <DetailHeading
        level={level}
        badges={
          <>
            {typeKey && <TypeChip type={typeKey} size="md" />}
            {catKey && <TypeChip type={catKey} size="md" />}
          </>
        }
      >
        {name}
      </DetailHeading>
      <DataStrip
        items={[
          { label: t("move_power"), value: move.basePower || "—" },
          { label: t("move_accuracy"), value: move.accuracy > 0 ? move.accuracy : "—" },
          { label: t("move_pp"), value: move.ppBase ?? "—" },
          { label: t("move_pokemon"), value: speciesCount(learners) },
        ]}
      />
      {t.has(descKey) && <LeadText>{t(descKey)}</LeadText>}
      <LearnerGrid
        title={t("move_learners")}
        pokemon={learners}
        action={
          <Link href={`/smartrotom/pokedex/entrada?aprende=${encodeURIComponent(moveKey)}`} className="rounded text-pk-surface-300 underline underline-offset-4 hover:text-pk-surface-50">
            {t("learn.seeInDex")}
          </Link>
        }
      />
    </div>
  )
}
