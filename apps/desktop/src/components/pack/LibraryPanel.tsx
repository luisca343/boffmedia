import { useState } from "react"
import { Button, Empty, IconButton, Menu, Panel } from "@boffmedia/ui"

import { useT } from "../../i18n"
import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { ProfileTile } from "./ProfileEditor"
import { adapt, available, saveEntry, type Entry, type Library } from "./profileLibrary"
import { summarize } from "./profileSummary"

type Props = {
  slug: string
  book: Library
  view: PlayerProfileView
  label: (key: string, value: string) => string
  /** The profile already matches what is on screen. */
  inUse: (choices: PlayerChoices) => boolean
  store: (next: Library) => boolean
  load: (choices: PlayerChoices) => void
  download: (choices: PlayerChoices) => void
  onCreate: () => void
  onEdit: (entry: Entry) => void
}

export function ProfileLibrary(props: Props) {
  const { slug, book, view, label, inUse, store, load, download, onCreate, onEdit } = props
  const t = useT("playerProfiles")
  const [trash, setTrash] = useState(false)
  const list = available(book, slug, trash)
  const discarded = available(book, slug, true).length
  const history = trash ? [] : (book.history[slug] ?? [])
  const save = (entry: Entry) => store(saveEntry(book, entry))

  const describe = (choices: PlayerChoices) => {
    const { shown, rest } = summarize(choices, view)
    return (
      <>
        <span className="text-txt">{shown.map((k) => label(k, choices[k]!)).join(", ")}</span>{" "}
        {rest > 0 && t(shown.length ? "moreSettings" : "settingsCount", { count: rest })}
      </>
    )
  }

  const actions = (p: Entry, choices: PlayerChoices) => [
    { label: t("edit"), icon: "edit" as const, onSelect: () => onEdit(p) },
    {
      label: t("duplicate"),
      icon: "copy" as const,
      onSelect: () =>
        void save({
          ...p,
          id: crypto.randomUUID(),
          primary: false,
          name: p.name.slice(0, 44) + " · " + t("copy"),
        }),
    },
    {
      label: t(p.primary ? "unpin" : "pin"),
      icon: "pin" as const,
      onSelect: () => void save({ ...p, primary: !p.primary }),
    },
    {
      label: t("fileOut"),
      icon: "download" as const,
      disabled: !Object.keys(choices).length,
      onSelect: () => download(choices),
    },
    { sep: true },
    {
      label: t("remove"),
      icon: "trash" as const,
      danger: true,
      onSelect: () => void save({ ...p, trash: true }),
    },
  ]

  return (
    <div className="grid gap-4">
      {trash && (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="ghost" icon="arrowLeft" onClick={() => setTrash(false)}>
            {t("back")}
          </Button>
          <h3 className="text-15 font-semibold text-txt">{t("trash")}</h3>
        </div>
      )}
      {list.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3.5">
          {list.map((p) => {
            const { choices, skipped } = adapt(p.choices, view)
            const usable = Object.keys(choices).length > 0
            const active = usable && inUse(choices)
            return (
              <li key={p.id} className="min-w-0">
                <Panel className="h-full" bodyClassName="flex h-full flex-col gap-3 p-4 text-14" aria-label={p.name}>
                  <div className="flex items-start gap-3">
                    <ProfileTile icon={p.icon} color={p.color} />
                    <div className="min-w-0 flex-1">
                      <h4 className="break-words text-16 font-semibold leading-snug text-txt">{p.name}</h4>
                      <p className="mt-0.5 text-13 text-txt-muted">
                        {t(p.scope === "*" ? "allPacks" : "thisPack")}
                        {p.primary && <strong className="text-accent"> · {t("primary")}</strong>}
                      </p>
                    </div>
                    {!trash && (
                      <IconButton
                        name="star"
                        size="sm"
                        variant="ghost"
                        aria-label={t(p.favorite ? "unstar" : "star")}
                        aria-pressed={p.favorite}
                        className={p.favorite ? "text-warn [&_svg]:fill-current" : "text-txt-dim"}
                        onClick={() => save({ ...p, favorite: !p.favorite })}
                      />
                    )}
                  </div>
                  {!!p.note && <p className="break-words text-txt-soft">{p.note}</p>}
                  <p className="text-13 text-txt-muted">{usable ? describe(choices) : t("incompatible")}</p>
                  {usable && !!skipped && (
                    <p className="text-13 text-txt-muted">{t("unavailable", { count: skipped })}</p>
                  )}
                  <div className="mt-auto flex items-center gap-2 pt-1">
                    {trash ? (
                      <Button size="sm" icon="undo" onClick={() => save({ ...p, trash: false })}>
                        {t("restore")}
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          icon={active ? "check" : undefined}
                          disabled={!usable || active}
                          onClick={() => load(choices)}
                        >
                          {t(active ? "inUse" : "use")}
                        </Button>
                        <span className="ml-auto">
                          <Menu
                            align="end"
                            aria-label={t("manageProfile", { name: p.name })}
                            trigger={
                              <IconButton
                                size="sm"
                                name="moreVertical"
                                aria-label={t("manageProfile", { name: p.name })}
                              />
                            }
                            items={actions(p, choices)}
                          />
                        </span>
                      </>
                    )}
                  </div>
                </Panel>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty
          size="panel"
          titleAs="h3"
          icon={trash ? "trash" : "layers"}
          title={t(trash ? "emptyTrash" : "emptyLibrary")}
          description={trash ? undefined : t("libraryHint")}
        >
          {!trash && (
            <Button size="sm" variant="pri" icon="plus" onClick={onCreate}>
              {t("saveAs")}
            </Button>
          )}
        </Empty>
      )}
      {!!history.length && (
        <Panel title={t("history")} bodyClassName="p-0">
          <p className="px-5 pb-1 pt-3 text-13 text-txt-muted">{t("historyHint")}</p>
          <ul>
            {history.map((past) => {
              const { choices } = adapt(past.choices, view)
              return (
                <li
                  key={past.time}
                  className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-5 py-2 text-14 first:border-t-0"
                >
                  <time className="w-32 shrink-0 text-13 text-txt-muted" dateTime={new Date(past.time).toISOString()}>
                    {new Date(past.time).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
                  </time>
                  <span className="min-w-48 flex-1 text-13 text-txt-muted">{describe(choices)}</span>
                  <Button size="sm" variant="ghost" icon="undo" onClick={() => load(choices)}>
                    {t("recover")}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}
      {!trash && discarded > 0 && (
        <Button size="sm" variant="ghost" icon="trash" className="justify-self-end" onClick={() => setTrash(true)}>
          {t("trash")} · {discarded}
        </Button>
      )}
    </div>
  )
}
