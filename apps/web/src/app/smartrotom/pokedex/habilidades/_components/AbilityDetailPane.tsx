"use client"
import { useGetPokemonByAbility } from "@/hooks/pokemon/useGetPokemonByAbility"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useCrumbLabel } from "@/components/smartrotom/behavior/crumbLabels"
import { DetailHeading, LeadText, LearnerGrid } from "../../_components/RefDetail"

// Name + effect come from i18n (ability_* keys); carriers from the real API.
export function AbilityDetailPane({ abilityKey, level = 2 }: { abilityKey: string; level?: 1 | 2 }) {
  const t = useTranslations("pokedex")
  const { pokemon } = useGetPokemonByAbility(abilityKey)
  const k = abilityKey.replace(/\s+/g, "")
  const name = t.has(`ability_${k}`) ? t(`ability_${k}`) : abilityKey
  // On its own page the URL segment is the ability key; the breadcrumb shows the heading instead.
  useCrumbLabel(level === 1 ? abilityKey : undefined, name)
  const carriers = ((pokemon as any[]) ?? []) as { speciesID: number; form?: string; spriteUrl?: string }[]

  return (
    <div className="flex flex-col gap-4">
      <DetailHeading level={level}>{name}</DetailHeading>
      {t.has(`ability_${k}_description`) && <LeadText>{t(`ability_${k}_description`)}</LeadText>}
      <LearnerGrid
        title={t("ability_carriers")}
        pokemon={carriers}
        action={
          <Link href={`/smartrotom/pokedex/entrada?habilidad=${encodeURIComponent(abilityKey)}`} className="rounded text-pk-surface-300 underline underline-offset-4 hover:text-pk-surface-50">
            {t("learn.seeInDex")}
          </Link>
        }
      />
    </div>
  )
}
