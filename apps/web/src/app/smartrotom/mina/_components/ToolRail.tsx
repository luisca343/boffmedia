"use client"

import { useTranslations } from "next-intl"
import { ASSET, staticAsset } from "@/lib/assets"
import type { Tool } from "../_utils/round"
import { muroSrc } from "./Wall"

/** Hit pattern per tool: 0 = untouched, 1 = one layer, 2 = two layers (3x3 around the strike). */
const PATTERN: Record<Tool, readonly number[]> = {
  pick: [0, 1, 0, 1, 2, 1, 0, 1, 0],
  hammer: [1, 2, 1, 2, 2, 2, 1, 2, 1],
}

const TOOLS: { tool: Tool; key: string; art: "btn_azul" | "btn_rojo" }[] = [
  { tool: "pick", key: "1", art: "btn_azul" },
  { tool: "hammer", key: "2", art: "btn_rojo" },
]

const LAYERS = [1, 2, 3, 4, 5, 6] as const

/** Tool buttons (keys 1 and 2 are handled by the dig screen) and the rock-layer legend. */
export function ToolRail({ tool, onTool }: { tool: Tool; onTool: (tool: Tool) => void }) {
  const t = useTranslations("mina.dig")

  return (
    <div className="mn-tools" role="group" aria-label={t("tools.label")}>
      {TOOLS.map(({ tool: id, key, art }) => {
        const on = tool === id
        return (
          <button key={id} type="button" className={`mn-tool${on ? " on" : ""}`} aria-pressed={on} onClick={() => onTool(id)}>
            <img className="mn-tool-img" src={staticAsset(ASSET.smartrotom.img, "apps/mina/gui", `${art}${on ? 1 : 0}.png`)} alt="" draggable={false} />
            <span className="mn-tool-n">
              {t(`tools.${id}`)}
              <span className="mn-key" aria-hidden="true">
                {key}
              </span>
            </span>
            <span className="mn-pat" aria-hidden="true">
              {PATTERN[id].map((d, i) => (
                <i key={i} className={d ? `d${d}` : undefined} />
              ))}
            </span>
            <span className="mn-tool-c">{t(`tools.${id}Caption`)}</span>
          </button>
        )
      })}
      <div className="mn-legend">
        <span className="mn-legend-h">{t("legend.title")}</span>
        <ol className="mn-strata" aria-label={t("legend.aria")}>
          {LAYERS.map((n) => (
            <li key={n}>
              <img className="mn-st" src={muroSrc(n)} alt="" draggable={false} />
              {n}
            </li>
          ))}
        </ol>
        <span className="mn-legend-t">{t("legend.text")}</span>
      </div>
    </div>
  )
}
