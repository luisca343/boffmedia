"use client"

import { useEffect, useState } from "react"
import type { SpeciesShard } from "@boffmedia/tools-pokemon/model-catalog"
import { modelCatalog } from "../_utils/modelCatalog"

export type SpeciesModelsStatus = "idle" | "loading" | "ready" | "none"

type Loaded = { dex: number; shard: SpeciesShard | null }

/** Fetches the species shard only when `enabled`. Never throws: any failure reads as "none". */
export function useSpeciesModels(dex: number, enabled: boolean): { status: SpeciesModelsStatus; shard: SpeciesShard | null } {
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!enabled) return
    let current = true
    modelCatalog.species(dex).then(
      (shard) => { if (current) setLoaded({ dex, shard }) },
      () => { if (current) setLoaded({ dex, shard: null }) },
    )
    return () => { current = false }
  }, [dex, enabled])

  if (!enabled) return { status: "idle", shard: null }
  if (!loaded || loaded.dex !== dex) return { status: "loading", shard: null }
  return loaded.shard ? { status: "ready", shard: loaded.shard } : { status: "none", shard: null }
}
