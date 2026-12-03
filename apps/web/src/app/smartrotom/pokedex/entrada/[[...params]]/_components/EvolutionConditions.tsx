import React from "react"
import { Evolution } from "@/types/Pokemon"
import { InfoIcon } from "@boffmedia/ui"
import { ItemSprite } from "../../../_components/PokemonSprite"
import { getTranslatedBiomeName, getTranslatedMoveName, isVisibleBiome } from "@/utils/pokemonTranslations"

export function getEvolutionMethod(evolution: Evolution, t: any) {
  const conditions = [] as React.ReactNode[]

  switch (evolution.evoType) {
    case "interact":
      const [, itemId] = evolution.item?.itemID.split(":") || []
      // Some interactions need no item (Kubfu: interact near a scroll, which its condition names).
      if (!itemId) {
        conditions.push(<span key="interact" className="font-medium">{t("evolution_interact_any")}</span>)
        break
      }
      conditions.push(
        <div className="flex items-center justify-center" key="interact">
          <span className="mx-1">{t(`evolution_interact`, { item: t(`item_${itemId}`) })}</span>
          <ItemSprite name={itemId} width={24} height={24} />
        </div>
      )
      break
    case "leveling":
      if (evolution.level)
        conditions.push(<span key="leveling" className="font-medium">{t(`evolution_level`, { level: evolution.level })}</span>)
      else conditions.push(<span key="leveling" className="font-medium">{t(`evolution_leveling`)}</span>)
      break
    case "trade":
      conditions.push(<span key="trade" className="font-medium">{t(`evolution_trade`)}</span>)
      break
    case "ticking":
      conditions.push(<span key="ticking" className="font-medium">{t(`evolution_ticking`)}</span>)
      break
    case "emptyslot":
      conditions.push(<span key="emptyslot" className="font-medium">{t(`evolution_emptyslot`)}</span>)
      break
    default:
      conditions.push(<span key="default" className="font-medium">{evolution.evoType}</span>)
  }

  if (evolution.conditions?.length > 0) {
    evolution.conditions.forEach((condition, index) => {
      addConditionByType(condition, `${condition.evoConditionType}-${index}`, conditions, t)
    })
  }

  // The method (level, item, trade…) leads; extra conditions follow as quieter lines.
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      {conditions.map((condition, i) => (
        <div
          key={`cond-${i}`}
          className={i === 0 ? "text-[0.75rem] font-semibold leading-snug text-pk-surface-50" : "text-[0.6875rem] leading-snug text-pk-surface-300"}
        >
          {condition}
        </div>
      ))}
    </div>
  )
}

function addConditionByType(condition: any, conditionKey: string, conditions: React.ReactNode[], t: any) {
  const conditionType = condition.evoConditionType

  switch (conditionType) {
    case "friendship":
      conditions.push(<span key={conditionKey}>{t(`evolution_friendship`, { value: condition.friendship })}</span>)
      break
    case "time":
      conditions.push(
        <div key={conditionKey} className="flex items-center gap-1">
          <div
            className={`w-3 h-3 rounded-full inline-block ${
              condition.time.toLowerCase() === "day" ? "bg-yellow-400" : condition.time.toLowerCase() === "night" ? "bg-indigo-800" : "bg-pk-surface-400"
            }`}
          ></div>
          <span>{t(`time_${condition.time.toLowerCase()}`)}</span>
        </div>
      )
      break
    case "moveType":
      conditions.push(<span key={conditionKey}>{t(`evolution_moveType`, { type: condition.type })}</span>)
      break
    case "biome":
      const biomeStrs = condition.biomes as string[]
      const biomes = [] as string[]
      biomeStrs.forEach((biome) => {
        if (!isVisibleBiome(biome)) return
        biomes.push(getTranslatedBiomeName(biome, t))
      })
      // Every biome sat in a disabled dimension (Milcery's End-only Alcremie
      // form is the one real case), so this branch cannot happen here. A
      // "specific biomes" hint with an empty tooltip would be worse than none.
      if (biomes.length === 0) break
      conditions.push(
        <span
          key={conditionKey}
          title={biomes.join(", ")}
          className="underline decoration-dotted cursor-help inline-flex items-center gap-1"
        >
          <span>{t("evoTree.specificBiomes")}</span>
          <InfoIcon className="h-4 w-4 text-pk-primary-300" />
        </span>
      )
      break
    case "evolutionRock":
      conditions.push(<span key={conditionKey}>{t(`evolution_rock`, { evolutionRock: t(`${condition.evolutionRock}`) })}</span>)
      break
    case "nature":
    case "evolution_nature":
      // Nature splits (e.g. Toxtricity) list a dozen natures per branch: show three and a
      // "+N more" toggle. <details> needs no JS and, unlike a hover title, works on touch.
      const natures = (condition.natures as string[]).map((n) => t(`nature_${n.toLowerCase()}`))
      if (natures.length <= 3) {
        conditions.push(<span key={conditionKey}>{t(`evolution_nature`, { nature: natures.join(", ") })}</span>)
        break
      }
      conditions.push(
        <details key={conditionKey} className="group">
          {/* The summary is the whole toggle: three natures + "+N more" closed, all of them +
              "show less" open. A body-level close button would need JS in this server tree. */}
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">{t(`evolution_nature`, { nature: natures.slice(0, 3).join(", ") })} </span>
            <span className="hidden group-open:inline">{t(`evolution_nature`, { nature: natures.join(", ") })} </span>
            <span className="whitespace-nowrap text-pk-primary-300 underline decoration-dotted underline-offset-2">
              <span className="group-open:hidden">{t("evoTree.moreNatures", { count: natures.length - 3 })}</span>
              <span className="hidden group-open:inline">{t("evoTree.fewerNatures")}</span>
            </span>
          </summary>
        </details>,
      )
      break
    case "party":
      const partyMembers = [
        ...((condition.withPokemon as string[]) || []),
        ...((condition.withTypes as string[]) || []),
        ...((condition.withForms as string[]) || []),
        ...((condition.withPalettes as string[]) || []),
      ]
      conditions.push(<span key={conditionKey}>{t(`evolution_party`, { party: partyMembers.join(", ") })}</span>)
      break
    case "heldItem":
      const [, heldItemId] = condition.item.itemID.split(":") || []
      conditions.push(
        <div key={conditionKey} className="flex items-center justify-center">
          <span className="mx-1">{t(`evolution_heldItem`, { item: t(`item_${heldItemId}`) })}</span>
          <ItemSprite name={heldItemId} width={24} height={24} />
        </div>
      )
      break
    case "critical":
      conditions.push(<span key={conditionKey}>{t(`evolution_critical`, { critical: condition.critical })}</span>)
      break
    case "statRatio":
      if (condition.ratio === 1)
        conditions.push(<span key={conditionKey}>{t(`evolution_statRatio`, { stat1: condition.stat1, stat2: condition.stat2 })}</span>)
      break
    case "move":
      const attackName = condition.attackName.toLowerCase().replace(" ", "_")
      conditions.push(<span key={conditionKey}>{t(`evolution_move`, { attackName: getTranslatedMoveName(attackName, t) })}</span>)
      break
    case "status":
      conditions.push(<span key={conditionKey}>{t(`evolution_status`, { status: t(`status_${condition.type.toLowerCase()}`) })}</span>)
      break
    case "chance":
      conditions.push(<span key={conditionKey}>{t(`evolution_chance`, { chance: condition.chance * 100 })}</span>)
      break
    case "moveUses":
      const move = condition.move.toLowerCase().replace(" ", "_") as string
      conditions.push(<span key={conditionKey}>{t(`evolution_moveuses`, { move: getTranslatedMoveName(move, t), uses: condition.uses as number })}</span>)
      break
    case "gender":
      conditions.push(<span key={conditionKey}>{t(`evolution_gender`, { genders: (condition.genders as string[])?.join(", ") })}</span>)
      break
    case "recoil":
      conditions.push(<span key={conditionKey}>{t(`evolution_recoil`, { recoil: condition.recoil })}</span>)
      break
    case "healthAbsence":
      conditions.push(<span key={conditionKey}>{t(`evolution_healthAbsence`, { health: condition.health })}</span>)
      break
    case "shiny":
      if (condition.shiny) conditions.push(<span key={conditionKey} className="text-yellow-300 font-medium">{t(`palette_shiny`)}</span>)
      break
    case "highAltitude":
      conditions.push(<span key={conditionKey}>{t(`evolution_highAltitude`, { minAltitude: condition.minAltitude })}</span>)
      break
    case "weather":
      conditions.push(<span key={conditionKey}>{t(`evolution_weather`, { weather: t(`weather_${condition.weather.toLowerCase()}`) })}</span>)
      break
    case "nuggets":
      conditions.push(<span key={conditionKey}>{t(`evolution_nuggets`, { nuggets: condition.nuggets })}</span>)
      break
    case "evolutionScroll":
      conditions.push(<span key={conditionKey}>{t(`evolution_scroll`, { scroll: t(`${condition.evolutionScroll}`) })}</span>)
      break
    case "blocksWalkedOutsideBall":
      conditions.push(<span key={conditionKey}>{t(`evolution_blocksWalkedOutsideBall`, { blocks: condition.blocksToWalk })}</span>)
      break
    case "insideBattle":
      conditions.push(<span key={conditionKey}>{t(`evolution_insideBattle`)}</span>)
      break
    default:
      conditions.push(<span key={conditionKey}>{condition.evoConditionType}</span>)
  }
}
