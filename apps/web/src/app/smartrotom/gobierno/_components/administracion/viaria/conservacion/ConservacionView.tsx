"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadShield } from "@/components/smartrotom/vial"
import { Button, ChipGroup, Empty, Rows, Split, Tag, type Tone } from "@/app/smartrotom/gobierno/_components/boletin"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { casesOf, cutOf, issueKey, type Case } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { isOpenWork } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import type { Goto, ReportSeed, ViariaState } from "../state"
import { useNames } from "../ui"
import { CaseFile } from "./CaseFile"
import { ReportDialog } from "./ReportDialog"

type CaseState = ViariaState["conservacion"]
const FILTERS: Record<CaseState["filter"], (c: Case) => boolean> = { open: (c) => c.open, work: (c) => c.work !== null && isOpenWork(c.work.state), closed: (c) => !c.open }
const ISSUE_TONE = { pending: "pend", review: "live", resolved: "ok" } as const satisfies Record<string, Tone>
const WORK_TONE = { scheduled: "live", active: "pend", paused: "pend", finished: "ok", cancelled: "neu" } as const satisfies Record<string, Tone>

/** Reports and works in one list: a work is the repair of its report, so both are followed in one file to the end. */
export function ConservacionView({ desk, state, onChange, onGoto, say, report, onReport }: { desk: ViariaDesk; state: CaseState; onChange: (next: CaseState) => void; onGoto: Goto; say: (message: string) => void; /** What the report being written starts from, or null when none is. */ report: ReportSeed | null; onReport: (seed: ReportSeed | null) => void }) {
  const t = useTranslations("boletin.viaria.conservacion")
  const { net } = desk
  const names = useNames(net)
  const cases = React.useMemo(() => casesOf(net), [net])
  const shown = cases.filter(FILTERS[state.filter])
  const chosen = cases.find((c) => c.key === state.key) ?? shown[0] ?? null
  const count = (filter: CaseState["filter"]) => cases.filter(FILTERS[filter]).length
  const segmentOf = (c: Case) => c.issue?.segmentId ?? c.work?.segmentId ?? ""
  const tag = (c: Case) => {
    if (c.issue && cutOf(net, c.issue)) return <Tag tone="bad">{t("cut")}</Tag>
    if (c.issue) return <Tag tone={ISSUE_TONE[c.issue.state]}>{t(`issueState.${c.issue.state}`)}</Tag>
    return c.work ? <Tag tone={WORK_TONE[c.work.state]}>{t(`workState.${c.work.state}`)}</Tag> : null
  }

  return (
    <>
      <Split
        open={state.open}
        listLabel={t("list")}
        header={
          <div className="hstack">
            <div className="gb-grow">
              <ChipGroup
                label={t("filter.label")}
                value={state.filter}
                onChange={(filter) => onChange({ ...state, filter: filter as CaseState["filter"] })}
                options={(["open", "work", "closed"] as const).map((id) => ({ id, label: t(`filter.${id}`), count: count(id) }))}
              />
            </div>
            <Button size="sm" icon="plus" disabled={desk.locked !== null || desk.busy} onClick={() => onReport({ segmentId: "", assetId: null })}>{t("add")}</Button>
          </div>
        }
        list={
          shown.length === 0 ? (
            <Empty title={t(`none.${state.filter}`)} body={t("noneBody")} />
          ) : (
            <Rows label={t("list")}>
              {shown.map((c) => {
                const code = names.codeOf(segmentOf(c))
                const under = c.issue && c.work ? t(`withWork.${c.work.state}`, { id: c.work.id }) : names.segment(segmentOf(c))
                return (
                  <button key={c.key} type="button" className="row" aria-current={c.key === chosen?.key || undefined} onClick={() => onChange({ ...state, key: c.key, open: true })}>
                    <span>
                      <span className="id">{c.issue ? t("issueId", { id: c.issue.id }) : t("workId", { id: c.work?.id ?? "" })}</span>
                      <span className="k">{c.issue ? t("issue") : t("work")}</span>
                    </span>
                    <span>
                      <span className="t">{c.issue?.title ?? c.work?.title}</span>
                      <span className="s">{under}</span>
                    </span>
                    <span className="r">
                      {code ? <RoadShield code={code} /> : null}
                      {tag(c)}
                    </span>
                  </button>
                )
              })}
            </Rows>
          )
        }
        detail={
          chosen ? (
            <CaseFile key={chosen.key} desk={desk} names={names} item={chosen} say={say} onGoto={onGoto} onBack={() => onChange({ ...state, open: false })} />
          ) : (
            <main className="det">
              <Empty title={t("noneTitle")} body={t("noneBody")} />
            </main>
          )
        }
      />
      {report !== null ? (
        <ReportDialog
          desk={desk}
          names={names}
          seed={report}
          onClose={() => onReport(null)}
          onDone={(id) => {
            onReport(null)
            say(t("reported"))
            onChange({ filter: "open", key: issueKey(id), open: true })
          }}
        />
      ) : null}
    </>
  )
}
