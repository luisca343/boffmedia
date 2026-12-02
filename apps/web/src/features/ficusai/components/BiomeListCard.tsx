"use client";
import { useTranslations } from "next-intl";
import { filterVisibleBiomes } from "@/utils/pokemonTranslations";
import { BiomeList, CARD_FRAME } from "./CompletePokemonCard";

export default function BiomeListCard({ biomes }: { biomes: string[] }) {
  const t = useTranslations("pokedex") as any;
  const tc = useTranslations("smartrotom.ficus.card") as any;
  // Was rendering every namespace, unlike the four other biome views.
  const visible = filterVisibleBiomes(biomes);

  return (
    <section className={CARD_FRAME} aria-label={tc("biomes.title")}>
      <h3 className="px-4 pb-2 pt-3 font-display text-base font-bold text-sr-txt">
        {tc("biomes.title")} <span className="font-normal tabular-nums text-sr-txt-dim">{visible.length}</span>
      </h3>
      <div className="px-4 pb-4">
        <BiomeList biomes={visible} t={t} tc={tc} />
      </div>
    </section>
  );
}
