import { useState } from "react"
import { Banner, Button, ChipGroup, Field, Icon, Input, Modal, Seg, Toggle, type IconName } from "@boffmedia/ui"

import { useT } from "../../i18n"
import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { adapt, colors, icons, type Entry } from "./profileLibrary"
import { portable, shared } from "./profileModel"
import { categoriesOf, categoryOf } from "./profileSummary"

/** The library stores a glyph. Drawn with the kit's icons so every platform
 *  shows the same picture, without changing what is saved. */
const GLYPHS: Record<string, IconName> = {
  "◆": "layers",
  "✦": "sparkles",
  "☀": "sun",
  "☾": "moon",
  "♫": "volume2",
  "♥": "heart",
  "⚡": "zap",
  "★": "star",
}

export function ProfileTile({ icon, color }: { icon: string; color: string }) {
  return (
    <span
      aria-hidden
      className="cut-tag chamfer-8 grid size-10 shrink-0 place-items-center text-[#0b0d11]"
      style={{ background: color }}
    >
      <Icon name={GLYPHS[icon] ?? "layers"} size={20} />
    </span>
  )
}

export function newEntry(slug: string): Entry {
  return {
    id: crypto.randomUUID(),
    name: "",
    note: "",
    color: colors[0]!,
    icon: icons[0]!,
    scope: slug,
    favorite: false,
    primary: false,
    trash: false,
    choices: {},
  }
}

export function ProfileEditor({
  initial,
  slug,
  view,
  draft,
  onSave,
  onClose,
}: {
  initial: Entry
  slug: string
  view: PlayerProfileView
  draft: PlayerChoices
  onSave: (entry: Entry) => boolean
  onClose: () => void
}) {
  const t = useT("playerProfiles")
  const stored = Object.keys(initial.choices).length > 0
  const categories = portable.filter((k) => view.options[k])
  const [entry, edit] = useState(initial)
  const [capture, setCapture] = useState(!stored)
  const [selection, select] = useState<string[]>(() => {
    if (!stored) return [...categories]
    const kept = categoriesOf(adapt(initial.choices, view).choices, view)
    return categories.filter((k) => kept.includes(k))
  })
  const captured = shared(
    Object.fromEntries(Object.entries(draft).filter(([k]) => selection.includes(categoryOf(k, view)))),
    view,
  ).choices
  const choices = capture ? captured : entry.choices
  const ready = !!entry.name.trim() && Object.keys(choices).length > 0
  const commit = () => {
    if (ready && onSave({ ...entry, name: entry.name.trim(), choices })) onClose()
  }
  const swatch = "focus-ring grid size-9 cursor-pointer place-items-center border border-solid"

  return (
    <Modal
      open
      onClose={onClose}
      title={t(stored ? "editTitle" : "create")}
      footer={
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button size="sm" variant="pri" disabled={!ready} onClick={commit}>
            {t("store")}
          </Button>
        </div>
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          commit()
        }}
      >
        <div className="flex items-end gap-3">
          <ProfileTile icon={entry.icon} color={entry.color} />
          <Field label={t("name")} className="min-w-0 flex-1">
            <Input
              autoFocus
              maxLength={54}
              placeholder={t("namePlaceholder")}
              value={entry.name}
              onChange={(e) => edit({ ...entry, name: e.target.value })}
            />
          </Field>
        </div>
        <Field label={t("noteLabel")}>
          <Input maxLength={200} value={entry.note} onChange={(e) => edit({ ...entry, note: e.target.value })} />
        </Field>
        <Field label={t("scope")}>
          <Seg
            aria-label={t("scope")}
            voice="quiet"
            className="justify-self-start"
            options={[
              { value: slug, label: t("thisPack") },
              { value: "*", label: t("allPacks") },
            ]}
            value={entry.scope}
            onChange={(scope) => edit({ ...entry, scope })}
          />
        </Field>
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <div className="grid gap-2">
            <span className="text-13 text-txt-muted">{t("icon")}</span>
            <div role="group" aria-label={t("icon")} className="flex flex-wrap gap-1.5">
              {icons.map((icon, i) => (
                <button
                  key={icon}
                  type="button"
                  aria-label={t("icon") + " " + (i + 1)}
                  aria-pressed={icon === entry.icon}
                  className={
                    swatch +
                    (icon === entry.icon
                      ? " border-accent bg-panel-2 text-txt"
                      : " border-line-2 text-txt-muted hover:text-txt")
                  }
                  onClick={() => edit({ ...entry, icon })}
                >
                  <Icon name={GLYPHS[icon] ?? "layers"} size={16} />
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <span className="text-13 text-txt-muted">{t("color")}</span>
            <div role="group" aria-label={t("color")} className="flex flex-wrap gap-1.5">
              {colors.map((color, i) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t("color") + " " + (i + 1)}
                  aria-pressed={color === entry.color}
                  className={swatch + " border-transparent text-[#0b0d11]"}
                  style={{ background: color }}
                  onClick={() => edit({ ...entry, color })}
                >
                  {color === entry.color && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-line pt-4">
          {stored && (
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="text-14 text-txt">{t("updateValues")}</span>
              <Toggle checked={capture} onChange={setCapture} aria-label={t("updateValues")} />
            </label>
          )}
          {capture && (
            <div className={stored ? "mt-4" : ""}>
              {stored && (
                <Banner tone="warn" className="mb-4">
                  {t("replaceChoices")}
                </Banner>
              )}
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <h4 className="text-15 font-semibold text-txt">{t("contents")}</h4>
                <button
                  type="button"
                  className="focus-ring cursor-pointer text-13 text-txt-muted underline hover:text-txt"
                  onClick={() => select(selection.length ? [] : [...categories])}
                >
                  {t(selection.length ? "none" : "all")}
                </button>
              </div>
              <p className="mb-3 text-13 text-txt-muted">{t("composeHint")}</p>
              <ChipGroup
                multi
                value={selection}
                onChange={(next) => select(next as string[])}
                options={categories.map((k) => ({ value: k, label: t(k) }))}
              />
            </div>
          )}
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
