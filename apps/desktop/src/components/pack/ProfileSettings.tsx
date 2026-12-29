import { useId, useState, type ReactNode } from "react"
import {
  Badge,
  Banner,
  Button,
  Icon,
  IconButton,
  Panel,
  Seg,
  Select,
  SelectCard,
  Slider,
  type IconName,
} from "@boffmedia/ui"

import { useT } from "../../i18n"
import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { gib, urgent } from "./DevicePanel"
import { competitiveChoices, levelChoices, levels, type Device, type Goal, type automatic } from "./deviceModel"
import type { Entry } from "./profileLibrary"
import { adapt } from "./profileLibrary"
import { groups, quickProfiles } from "./profileModel"
import { summarize } from "./profileSummary"

type Label = (key: string, value: string) => string
type RowProps = {
  id: string
  view: PlayerProfileView
  draft: PlayerChoices
  base: PlayerChoices
  label: Label
  onSelect: (key: string, value: string) => void
  /** Omitted for machine settings, which profiles never touch. */
  locked?: boolean
  onLock?: (locked: boolean) => void
}

/** One category: its preset, its protection and, folded under it, its fine controls. */
export function SettingRow({ id, view, draft, base, label, onSelect, locked, onLock }: RowProps) {
  const t = useT("playerProfiles")
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const knobs = Object.entries(view.tuning ?? {}).filter(([, d]) => d.group === id)
  const changed = draft[id] !== base[id]
  const tuned = knobs.filter(([key]) => draft[key] !== base[key]).length
  const options = [
    ...(view.current[id] === "custom" ? [{ value: "custom", label: t("value_custom") }] : []),
    ...view.options[id]!.map((value) => ({ value, label: label(id, value) })),
  ]
  return (
    <li className="border-t border-line first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 px-5 py-2.5">
        <div className="min-w-36 flex-1">
          <span className="block text-14 font-semibold text-txt">{t(id)}</span>
          {changed && (
            <span className="block text-12 text-accent">{t("before", { value: label(id, base[id] ?? "") })}</span>
          )}
          {!!knobs.length && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              className="focus-ring mt-0.5 inline-flex min-h-6 cursor-pointer items-center gap-1 text-13 text-txt-muted hover:text-txt"
              onClick={() => setOpen(!open)}
            >
              <Icon name="chevronDown" size={13} className={open ? "rotate-180" : ""} aria-hidden />
              {t("fineCount", { count: knobs.length })}
              {!!tuned && <span className="text-accent">{t("fineChanged", { count: tuned })}</span>}
            </button>
          )}
        </div>
        <div className="flex w-full max-w-64 flex-[1_1_12rem] items-center gap-1.5">
          <Select
            aria-label={t(id)}
            className={changed ? "border-accent [--cut-line:var(--accent)]" : undefined}
            value={draft[id]}
            options={options}
            onChange={(value) => onSelect(id, value)}
          />
          {onLock && (
            <IconButton
              name="lock"
              variant="ghost"
              aria-label={t(locked ? "unlock" : "lock") + " · " + t(id)}
              title={t(locked ? "unlock" : "lock")}
              aria-pressed={!!locked}
              className={locked ? "text-accent [--cut-fill:var(--accent-tint)]" : "text-txt-dim"}
              onClick={() => onLock(!locked)}
            />
          )}
        </div>
      </div>
      {!!knobs.length && (
        <div id={panelId} hidden={!open} className="border-t border-line bg-base px-5 pb-5 pt-4">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-6 gap-y-5">
            {knobs.map(([key, d]) =>
              d.labels.length ? (
                <div key={key} className="grid content-start gap-2">
                  <span className="text-13 text-txt-muted">{t(key)}</span>
                  <Seg
                    aria-label={t(key)}
                    voice="quiet"
                    className="justify-self-start"
                    options={d.labels.map((_, i) => ({
                      value: String(d.min + i),
                      label: label(key, String(d.min + i)),
                    }))}
                    value={draft[key] ?? ""}
                    onChange={(value) => onSelect(key, value)}
                  />
                </div>
              ) : (
                <div key={key} className="grid content-start gap-2">
                  <span className="text-13 text-txt-muted">
                    {t(key)}
                    {draft[key] === "custom" && " · " + t("value_custom")}
                  </span>
                  <Slider
                    aria-label={t(key)}
                    min={d.min}
                    max={d.max}
                    step={d.step}
                    value={draft[key] === "custom" ? d.min : Number(draft[key])}
                    onChange={(value) => onSelect(key, String(value))}
                  />
                </div>
              ),
            )}
          </div>
          {knobs.some(([key]) => key === "t-range") && <p className="mt-4 text-13 text-txt-muted">{t("fineHint")}</p>}
        </div>
      )}
    </li>
  )
}

type Props = {
  view: PlayerProfileView
  draft: PlayerChoices
  base: PlayerChoices
  label: Label
  locked: string[]
  setLocked: (next: string[]) => void
  onSelect: (key: string, value: string) => void
  load: (choices: PlayerChoices) => void
  receive: (raw: string) => void
  inUse: (choices: PlayerChoices) => boolean
  primary?: Entry
  hardware: { data?: Device; loading: boolean; error: boolean; refresh: () => void }
  plan?: ReturnType<typeof automatic>
  goal: Goal
  setGoal: (goal: Goal) => void
  adapter: string
  setAdapter: (name: string) => void
  onDevice: () => void
}

export function ProfileSettings(props: Props) {
  const { view, draft, base, label, locked, setLocked, onSelect, load, receive, inUse, primary } = props
  const { hardware, plan, goal, setGoal, adapter, setAdapter, onDevice } = props
  const t = useT("playerProfiles")
  const [why, setWhy] = useState(false)
  const [kind, setKind] = useState("levels")
  const whyId = useId()

  const describe = (choices: PlayerChoices) => {
    const { shown, rest } = summarize(choices, view)
    const text = shown.map((k) => label(k, choices[k]!)).join(", ")
    return rest > 0 ? text + " " + t(shown.length ? "moreSettings" : "settingsCount", { count: rest }) : text
  }
  const use = (active: boolean, onClick: () => void) =>
    active ? (
      <span className="inline-flex h-control-sm items-center gap-1.5 px-3 text-13 text-txt-muted">
        <Icon name="check" size={15} className="text-ok" aria-hidden />
        {t("inUse")}
      </span>
    ) : (
      <Button size="sm" onClick={onClick}>
        {t("use")}
      </Button>
    )
  const start = (icon: IconName, title: ReactNode, text: ReactNode, actions: ReactNode, extra?: ReactNode) => (
    <li className="border-t border-line px-5 py-3.5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3">
        <span className="grid size-10 shrink-0 place-items-center border border-line-2 bg-panel-2 text-accent">
          <Icon name={icon} size={18} aria-hidden />
        </span>
        <div className="min-w-56 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-15 font-semibold text-txt">{title}</div>
          <div className="mt-0.5 text-13 text-txt-muted">{text}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      {extra}
    </li>
  )

  const suggested = plan ? (plan.competitive ? "competitive" : plan.level) : ""
  const alerts = plan?.reasons.filter((r) => urgent.includes(r)) ?? []
  const reasons = plan?.reasons.filter((r) => !urgent.includes(r)) ?? []
  const gpus = hardware.data?.gpus ?? []
  const caps = plan?.values["t-fps"] && !locked.includes(view.tuning?.["t-fps"]?.group ?? "")
  const recommended = view.recommendation && adapt(view.recommendation.choices, view).choices
  const mine = primary && adapt(primary.choices, view).choices

  const cards =
    kind === "levels"
      ? [
          ...levels.map((id) => ({ id: id as string, values: levelChoices(view, id) })),
          { id: "competitive", values: competitiveChoices(view) },
        ].filter((p) => Object.keys(p.values).length)
      : quickProfiles(view)

  const section = (group: "game" | "cameras") => {
    const keys = groups[group].filter((k) => view.options[k])
    if (!keys.length) return null
    const kept = keys.filter((k) => locked.includes(k)).length
    return (
      <Panel
        title={t(group)}
        bodyClassName="p-0"
        aside={!!kept && <span className="text-13 text-txt-muted">{t("lockedCount", { count: kept })}</span>}
      >
        {group === "cameras" && (draft.gestor === "desactivado" || draft.camara === "original") && (
          <p className="border-b border-line px-5 py-3 text-13 text-txt-muted">{t("paused")}</p>
        )}
        <ul>
          {keys.map((k) => (
            <SettingRow
              key={k}
              id={k}
              {...{ view, draft, base, label, onSelect }}
              locked={locked.includes(k)}
              onLock={(on) => setLocked(on ? [...locked, k] : locked.filter((x) => x !== k))}
            />
          ))}
        </ul>
      </Panel>
    )
  }

  return (
    <div className="grid gap-4">
      {!!alerts.length && (
        <Banner
          tone="warn"
          title={t("warnings")}
          actions={
            <Button size="sm" variant="ghost" onClick={onDevice}>
              {t("seeDevice")}
            </Button>
          }
        >
          {alerts.map((key) => t(key)).join(" ")}
        </Banner>
      )}

      <Panel title={t("startTitle")} bodyClassName="p-0">
        <ul>
          {start(
            "cpu",
            <>
              {suggested ? t("forDevice", { level: t(suggested) }) : t("forDevicePending")}
              {caps && <Badge>{plan!.fps} FPS</Badge>}
            </>,
            hardware.error && !plan ? (
              t("scanError")
            ) : (
              <>
                {reasons[0] ? t(reasons[0]) : t(plan ? "guidance" : "scanning")}{" "}
                {plan && (
                  <button
                    type="button"
                    aria-expanded={why}
                    aria-controls={why ? whyId : undefined}
                    className="focus-ring cursor-pointer whitespace-nowrap text-txt underline hover:text-accent"
                    onClick={() => setWhy(!why)}
                  >
                    {t(why ? "hideWhy" : "why")}
                  </button>
                )}
              </>
            ),
            plan ? (
              <>
                <span className="text-13 text-txt-muted">{t("priority")}</span>
                <Seg
                  aria-label={t("priority")}
                  voice="quiet"
                  options={(["smooth", "balanced", "detail"] as const).map((g) => ({
                    value: g,
                    label: t(g === "balanced" ? "both" : g),
                  }))}
                  value={goal}
                  onChange={(g) => setGoal(g as Goal)}
                />
                {use(inUse(plan.values), () => load(plan.values))}
              </>
            ) : (
              <Button size="sm" loading={hardware.loading} disabled={hardware.loading} onClick={hardware.refresh}>
                {t("rescan")}
              </Button>
            ),
            plan && why && (
              <div id={whyId} className="mt-3 grid gap-4 border-t border-line pt-3.5 text-14 text-txt-soft">
                {reasons.length > 1 && (
                  <ul className="grid list-disc gap-1 pl-5">
                    {reasons.slice(1).map((key) => (
                      <li key={key}>{t(key)}</li>
                    ))}
                  </ul>
                )}
                {gpus.length > 1 && (
                  <Select
                    label={t("gpuPreview")}
                    hint={t("gpuHint")}
                    className="max-w-md"
                    value={adapter}
                    options={[
                      { value: "", label: t("gpuAny") },
                      ...[...new Map(gpus.map((g) => [g.name, g])).values()].map((g) => ({
                        value: g.name,
                        label: g.name + " · " + gib(g.vram),
                      })),
                    ]}
                    onChange={setAdapter}
                  />
                )}
                <p className="text-13 text-txt-muted">
                  {t("respect")} {t("guidance")}
                </p>
              </div>
            ),
          )}
          {view.recommendation &&
            start(
              "package",
              t("recommended"),
              describe(recommended ?? {}) || t("incompatible"),
              Object.keys(recommended ?? {}).length > 0 &&
                use(inUse(recommended!), () => receive(JSON.stringify(view.recommendation))),
            )}
          {primary &&
            mine &&
            start(
              "star",
              t("yourPrimary", { name: primary.name }),
              describe(mine),
              use(inUse(mine), () => load(mine)),
            )}
        </ul>
      </Panel>

      <Panel
        title={t("chooseTitle")}
        aside={
          <Seg
            aria-label={t("chooseTitle")}
            voice="quiet"
            options={[
              { value: "levels", label: t("byLevel") },
              { value: "styles", label: t("byStyle") },
            ]}
            value={kind}
            onChange={setKind}
          />
        }
      >
        <p className="mb-3.5 text-13 text-txt-muted">{t(kind === "levels" ? "levelsHint" : "quickHint")}</p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.75rem),1fr))] gap-2.5">
          {cards.map(({ id, values }) => (
            <SelectCard
              key={id}
              selected={inUse(values)}
              title={t(id)}
              description={
                <>
                  {t(id + "Hint")}
                  {kind === "levels" && id === suggested && (
                    <span className="mt-1.5 block text-12 font-semibold text-accent">{t("forYou")}</span>
                  )}
                </>
              }
              onChange={() => load(values)}
            />
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,27rem),1fr))] items-start gap-4">
        {section("game")}
        {section("cameras")}
      </div>
    </div>
  )
}
