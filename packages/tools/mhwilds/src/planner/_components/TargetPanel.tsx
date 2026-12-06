"use client"

import * as React from "react"
import { useToolT } from "../../i18n"
import { Button, Icon } from "@boffmedia/ui"
import { MhMonster, Weapon } from "../../types"
import { MhAttributeIcon, MhPanel, MhLabel } from "../../ui/mh-kit"
import { elementColor, normalizeAttributeKey, weaponAttack } from "../../ui/mh-helpers"
import { getAllWeaponElements, getWeaponTypeIcon } from "./equipment-utils"
import { mhwildsWeaponAsset } from "../../bestiary/assets"

export function TargetPanel({
  target,
  weapons,
  currentWeaponId,
  onPick,
  onClear,
  onEquipWeapon,
}: {
  target: MhMonster | null
  weapons: Weapon[]
  currentWeaponId: string | null
  onPick: () => void
  onClear: () => void
  onEquipWeapon: (id: string) => void
}) {
  const t = useToolT("tools.mhwilds")

  // element → weakness level (higher = weaker), from the target's real weaknesses
  const weakByElement = React.useMemo(() => {
    const m: Record<string, number> = {}
    if (target) {
      target.weaknesses
        .filter((w) => w.kind === "element" && w.element)
        .forEach((w) => {
          const el = normalizeAttributeKey(w.element)
          m[el] = Math.max(m[el] ?? 0, w.level ?? 1)
        })
    }
    return m
  }, [target])

  // real weapons whose (non-hidden) element the monster is weak to, best first
  const suggestions = React.useMemo(() => {
    if (!target || Object.keys(weakByElement).length === 0) return []
    return weapons
      .map((w) => {
        const { elements } = getAllWeaponElements(w)
        const el = elements.find((e) => !e.hidden && weakByElement[normalizeAttributeKey(e.type)] != null)
        return el ? { w, el, level: weakByElement[normalizeAttributeKey(el.type)] } : null
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.level - a.level || b.el.damage - a.el.damage || weaponAttack(b.w) - weaponAttack(a.w))
      .slice(0, 5)
  }, [target, weapons, weakByElement])

  if (!target) {
    return (
      <button
        type="button"
        onClick={onPick}
        className="flex w-full items-center gap-3 border border-line bg-panel px-3.5 py-3 text-left transition-colors cut-corner cut-corner-edge hover:border-[var(--mh)] hover:[--cut-line:var(--mh)] focus-edge"
      >
        <Icon name="skull" size={16} className="shrink-0 text-[var(--mh-bright)]" />
        <span className="grid min-w-0 gap-0.5">
          <b className="font-display text-14 leading-tight font-bold uppercase">{t("build_planner.target.ctaTitle")}</b>
          <span className="font-mono text-11 leading-none text-txt-muted">{t("build_planner.target.ctaLead")}</span>
        </span>
        <Icon name="chevronRight" size={15} className="ml-auto shrink-0 text-txt-dim" />
      </button>
    )
  }

  const weaks = target.weaknesses.filter((w) => w.kind === "element" && w.element)

  return (
    <MhPanel
      title={t("build_planner.target.title")}
      icon="skull"
      aside={
        <button
          type="button"
          onClick={onClear}
          aria-label={t("build_planner.target.clear")}
          className="grid size-6 place-items-center text-txt-dim hover:text-bad focus-ring"
        >
          <Icon name="x" size={13} />
        </button>
      }
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-15 leading-tight font-bold uppercase not-italic">{target.name}</div>
          <div className="truncate font-mono text-11 leading-none text-txt-muted">{target.species}</div>
        </div>
        <Button voice="quiet" size="sm" variant="ghost" icon="edit" onClick={onPick}>
          {t("build_planner.target.change")}
        </Button>
      </div>

      <MhLabel className="mt-3">{t("build_planner.target.weakTo")}</MhLabel>
      {weaks.length ? (
        <div className="flex flex-wrap gap-1.5">
          {weaks.map((w) => (
            <span
              key={w.id}
              className="inline-flex items-center gap-1.5 border border-line bg-base-2 px-2 py-1 font-mono text-11 leading-none"
            >
              <MhAttributeIcon type={w.element!} size={12} />
              {t(normalizeAttributeKey(w.element))}
              {w.level ? ` ${"★".repeat(w.level)}` : ""}
            </span>
          ))}
        </div>
      ) : (
        <div className="font-mono text-11 text-txt-dim">{t("build_planner.target.no_elem_weak")}</div>
      )}

      <MhLabel className="mt-3.5">{t("build_planner.target.recommended")}</MhLabel>
      {suggestions.length === 0 ? (
        <div className="font-mono text-12 leading-snug text-txt-dim">{t("build_planner.target.no_suggestions")}</div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {suggestions.map(({ w, el, level }) => (
            <div key={w.id} className="flex items-center gap-2.5 border border-line bg-base-2 px-2.5 py-2">
              <span className="grid h-7 w-7 flex-none place-items-center">
                <img
                  src={mhwildsWeaponAsset(w) || getWeaponTypeIcon(w.kind || w.type || "great-sword")}
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  draggable={false}
                  className="h-6 w-6 object-contain"
                  onError={(event) => {
                    const fallback = getWeaponTypeIcon(w.kind || w.type || "great-sword")
                    if (event.currentTarget.src !== fallback) {
                      event.currentTarget.onerror = null
                      event.currentTarget.src = fallback
                    }
                  }}
                />
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate font-display text-13 leading-tight font-bold uppercase not-italic">{w.name}</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-11 leading-none" style={{ color: elementColor(el.type) }}>
                  <MhAttributeIcon type={el.type} size={11} />
                  {t(normalizeAttributeKey(el.type))} {el.damage} · {"★".repeat(level)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onEquipWeapon(String(w.id))}
                title={t("build_planner.target.equip")}
                aria-label={t("build_planner.target.equip")} className="grid size-control-sm flex-none place-items-center border border-line-2 text-txt-muted transition-colors duration-fast hover:border-[var(--mh)] hover:text-[var(--mh-bright)] [[data-theme=light]_&]:hover:text-[var(--mh-ink)] focus-edge"
              >
                <Icon name={String(w.id) === currentWeaponId ? "check" : "plus"} size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3.5">
        <Button voice="quiet" size="sm" variant="ghost" icon="skull" href="/mhwilds/monsters">
          {t("build_planner.target.bestiary")}
        </Button>
      </div>
    </MhPanel>
  )
}
