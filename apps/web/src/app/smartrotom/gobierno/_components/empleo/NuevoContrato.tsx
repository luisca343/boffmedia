"use client"

import * as React from "react"
import { useDispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"
import { formOf, previewOf } from "@/app/smartrotom/trabajos/_utils/draft"
import { readContract } from "@/app/smartrotom/trabajos/_utils/contract"
import { useCenso } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { BackButton, Button, cx, Icon, PersonField, SelectField, Skeleton, TextField } from "../boletin"
import { Closed, Said } from "./pieces"
import { useWords } from "./useWords"

const SEARCH_MS = 250

/**
 * A contract in two steps: the server works out its terms, the player reads them and only then it is published. The
 * goods are the first slots of the player's own bar, so this is done standing at the depot they leave from.
 */
export function NuevoContrato({ onDone }: { onDone: (id: string | null) => void }) {
  const { t, money, distance, site, cargo } = useWords()
  const { username } = useGobMe()
  const desk = useDispatch({ reading: "private:form", whole: (f) => (f.lines?.length ?? 0) > 0, hold: (f) => Boolean(f?.id) })
  const [choices, setChoices] = React.useState<ReturnType<typeof formOf>>(null)
  const [who, setWho] = React.useState<{ uuid: string; name: string } | null>(null)
  const [query, setQuery] = React.useState("")
  const [module, setModule] = React.useState("")
  const [from, setFrom] = React.useState("")
  const [to, setTo] = React.useState("")
  const [lots, setLots] = React.useState("1")
  const [amount, setAmount] = React.useState("")
  const [minutes, setMinutes] = React.useState("60")
  const [locker, setLocker] = React.useState(true)
  /** The form the terms on screen were worked out from: touching a field makes them old. */
  const [asked, setAsked] = React.useState<string | null>(null)

  // The draft takes the place of the form in the answer, so what can be chosen is kept apart.
  const offered = formOf(desk.frame)
  React.useEffect(() => {
    if (offered && !choices) setChoices(offered)
  }, [offered, choices])

  const [term, setTerm] = React.useState("")
  React.useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim()), SEARCH_MS)
    return () => clearTimeout(id)
  }, [query])
  const census = useCenso({ search: term, pageSize: 6 }, { enabled: term.length >= 2 && !who })

  const back = <BackButton onClick={() => onDone(null)} label={t("backContracts")} />
  if (desk.status === "loading") return <Skeleton />
  if (desk.status === "offline") return <Closed title={t("offlineTitle")} body={t("offlineBody")} />
  if (!choices) return <div className="page scroll">{back}<Said dispatch={desk} />{desk.status === "ready" && !desk.message ? <p className="mut">{t("new.noForm")}</p> : null}</div>

  const people = (census.data?.items ?? []).flatMap((c) => (c.username && c.username !== username ? [{ uuid: c.uuid, name: c.username }] : []))
  const form = { who: who?.uuid ?? "", from: from || choices.sites[0], to: to || (choices.sites[1] ?? choices.sites[0]), module: module || choices.modules[0], lots: Number(lots), amount: Number(amount), minutes: Number(minutes), locker }
  const cmd = previewOf(form)
  const draft = asked !== null && asked === cmd ? readContract(desk.frame) : null
  const ready = draft?.publish ? draft : null
  const total = Number.isFinite(form.lots * form.amount) ? form.lots * form.amount : 0
  const options = (ids: string[], name: (id: string) => string) => ids.map((value) => ({ value, label: name(value) }))

  const review = async () => {
    if (!cmd) return
    setAsked(cmd)
    await desk.send(cmd)
  }
  const publish = async () => {
    if (!ready?.publish) return
    const answer = await desk.send(ready.publish)
    const made = readContract(answer)
    if (made && !made.publish) onDone(made.id)
  }
  return (
    <div className="page scroll">
      {back}
      <div className="em-form">
        <div>
          <h2 className="h2">{t("new.title")}</h2>
          <PersonField
            label={t("new.who")}
            selected={who?.name ?? null}
            query={query}
            onQueryChange={setQuery}
            results={people.map(({ name }) => ({ name }))}
            onPick={(name) => setWho(people.find((p) => p.name === name) ?? null)}
            onClear={() => setWho(null)}
          />
          <div className="em-par2">
            <SelectField label={t("new.from")} value={form.from} onChange={setFrom} options={options(choices.sites, site)} hint={t("new.fromHint")} />
            <SelectField label={t("new.to")} value={form.to} onChange={setTo} options={options(choices.sites, site)} error={form.from === form.to ? t("new.sameSite") : null} />
          </div>
          <SelectField label={t("new.module")} value={form.module} onChange={setModule} options={options(choices.modules, cargo)} />
          <div className="em-par3">
            <TextField label={t("new.lots")} value={lots} onChange={(v) => setLots(v.replace(/\D/g, "").slice(0, 1))} />
            <TextField label={t("new.amount")} value={amount} onChange={(v) => setAmount(v.replace(/\D/g, "").slice(0, 9))} />
            <TextField label={t("new.minutes")} value={minutes} onChange={(v) => setMinutes(v.replace(/\D/g, "").slice(0, 5))} />
          </div>
          <p className="mut">{t("new.lotsHint", { count: form.lots || 1 })}</p>
          <button type="button" className="chk" aria-pressed={locker} onClick={() => setLocker(!locker)}>
            <span className="bx">
              <Icon name="check" />
            </span>
            <span>
              <span className="gb-b">{t("new.locker")}</span>
              <br />
              <span className="mut">{t("new.lockerNote")}</span>
            </span>
          </button>
        </div>
        <div className={cx("em-res", ready && "listo")}>
          <h3 className="h3">{t("new.before")}</h3>
          <Said dispatch={desk} />
          <Line label={t("new.way")}>{ready?.metres ? t("fromTo", { from: site(form.from), to: site(form.to), distance: distance(ready.metres) }) : t("route", { from: site(form.from), to: site(form.to) })}</Line>
          {ready ? ready.lots.map((lot) => <Line key={lot.index} label={t("new.lot", { lot: lot.index })}>{lot.label}</Line>) : <Line label={t("facts.lots")}>{form.amount > 0 && form.lots > 0 ? t("new.each", { count: form.lots, amount: money(form.amount) }) : "—"}</Line>}
          <Line label={t("facts.reception")}>{locker ? t("contract.locker") : t("contract.inPerson")}</Line>
          <div className="em-lin to">
            <span>{t("new.held")}</span>
            <b>{total > 0 ? money(total) : "—"}</b>
          </div>
          <p className="mut">{t("new.heldNote")}</p>
          {ready ? (
            <Button tone="civ" size="lg" loading={desk.busy} disabled={desk.status === "lost"} onClick={() => void publish()}>
              {t("new.publish")}
            </Button>
          ) : (
            <Button tone="civ" size="lg" loading={desk.busy} disabled={!cmd || desk.status === "lost"} onClick={() => void review()}>
              {t("new.review")}
            </Button>
          )}
          <Button tone="qui" onClick={() => onDone(null)}>
            {t("new.drop")}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="em-lin">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  )
}
