"use client"

import * as React from "react"
import { useFormatter, useTranslations } from "next-intl"
import { RoadShield, Stages } from "@/components/smartrotom/vial"
import { BackButton, Button, DetailPane, Dialog, Why, type ButtonTone } from "@/app/smartrotom/gobierno/_components/boletin"
import type { ViariaDesk, WorkTarget } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { caseSteps, cutOf, NEXT_STATES, signItems, type Case, type StepId } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { closureImpact } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { isOpenWork } from "@/app/smartrotom/gobierno/_utils/viaria/works"
import { CloseDialog } from "../plano/CloseDialog"
import type { Goto } from "../state"
import { Problem, StillMap, useAssetText, useOrder, type Names } from "../ui"
import { WorkDialog } from "./WorkDialog"

type Action = { id: string; label: string; run: () => void; tone?: ButtonTone }

/**
 * One case from the first report to the open road: what is done, what comes next and the one button that takes it
 * there. Ending a work lifts its own closure and nothing else, and says so.
 */
export function CaseFile({ desk, names, item, say, onGoto, onBack }: { desk: ViariaDesk; names: Names; item: Case; say: (message: string) => void; onGoto: Goto; onBack: () => void }) {
  const t = useTranslations("boletin.viaria.conservacion")
  const ts = useTranslations("boletin.viaria.conservacion.steps")
  const format = useFormatter()
  const { net } = desk
  const { issue, work } = item
  const [asking, setAsking] = React.useState<"cut" | "cancel" | "work" | "reopen" | null>(null)
  const { problem, give, clear } = useOrder()
  const segmentId = issue?.segmentId ?? work?.segmentId ?? ""
  const segment = net.segments.find((s) => s.id === segmentId)
  const cut = issue ? cutOf(net, issue) : null
  const running = work !== null && isOpenWork(work.state) ? work : null
  const steps = caseSteps(item, cut !== null)
  const impact = React.useMemo(() => closureImpact(net, segmentId), [net, segmentId])
  const code = names.codeOf(segmentId)
  const textOf = useAssetText(net, names)
  const thing = issue?.assetId ? signItems(net).find((i) => i.asset?.id === issue.assetId) : undefined

  const day = (value: string) => {
    const date = new Date(`${value}T00:00:00Z`)
    return Number.isNaN(date.getTime()) ? value : format.dateTime(date, { day: "numeric", month: "long", timeZone: "UTC" })
  }
  const dates = work ? (work.startDate === work.endDate ? day(work.startDate) : t("dates", { from: day(work.startDate), to: day(work.endDate) })) : ""
  const detail = (id: StepId): string | undefined => {
    if (id === "work" && work) return [t(`workState.${work.state}`), dates, work.title === issue?.title ? work.reason : work.title].filter(Boolean).join(" · ")
    if (id === "planned") return dates
    if (id === "review") return ts("reviewHint")
    if (id === "solved") return running ? ts("solvedAfterWork") : ts("solvedHint")
    if (id === "reopened") return ts("reopenedHint")
    return undefined
  }

  const move = (to: WorkTarget) => work && void give(desk.moveWork(work.id, to), () => say(t(`moved.${to}`)))
  const actions: Action[] = []
  if (running) {
    for (const to of NEXT_STATES[running.state]) {
      const label = to === "active" && running.state === "paused" ? t("act.resume") : t(`act.${to}`)
      actions.push({ id: to, label, run: () => (to === "cancelled" ? setAsking("cancel") : move(to)) })
    }
  }
  if (issue) {
    const plan: Action = { id: "plan", label: t("act.plan"), run: () => setAsking("work") }
    if (issue.state === "pending") actions.push({ id: "review", label: t("act.review"), run: () => void give(desk.advanceIssue(issue.id, "review"), () => say(t("moved.review"))) })
    if (issue.state === "review" && !running) {
      const solve: Action = { id: "solve", label: t("act.solve"), run: () => void give(desk.advanceIssue(issue.id, "resolved"), () => say(t("moved.solved"))) }
      actions.push(...(work?.state === "finished" ? [solve, plan] : [plan, solve]))
    }
    if (issue.state === "pending" && !running) actions.push(plan)
    if (issue.state !== "resolved" && !issue.cutConfirmed) actions.push({ id: "cut", label: t("act.cut"), tone: "dan", run: () => setAsking("cut") })
    if (issue.state === "resolved") {
      if (cut && desk.canClose) actions.push({ id: "reopen", label: t("act.reopenRoad"), run: () => setAsking("reopen") })
      actions.push({ id: "again", label: t("act.again"), run: () => void give(desk.advanceIssue(issue.id, "pending"), () => say(t("moved.again"))) })
    }
  }
  const locked = desk.locked !== null || desk.busy
  const why = running?.state === "active" ? (cut ? t("why.finishCut") : running.closes ? t("why.finish") : null) : running?.closes ? t("why.start") : null
  const close = () => {
    clear()
    setAsking(null)
  }

  return (
    <>
      <DetailPane
        bar={
          <>
            {actions.map((a, i) => (
              <Button key={a.id} tone={i === 0 && !a.tone ? "pri" : a.tone} disabled={locked} onClick={a.run}>{a.label}</Button>
            ))}
            <Button tone={actions.length > 0 ? "qui" : undefined} onClick={() => onGoto({ tab: "plano", pick: { kind: "segment", id: segmentId } })}>{t("onPlan")}</Button>
            {desk.locked ? (
              <Why>{desk.locked}</Why>
            ) : why ? (
              <span className="x2">
                <Why icon="info">{why}</Why>
              </span>
            ) : null}
          </>
        }
      >
        <BackButton onClick={onBack} label={t("back")} />
        <p className="kick">{issue ? t("kicker", { id: t("issueId", { id: issue.id }), what: t(`priority.${issue.priority}`) }) : t("kicker", { id: t("workId", { id: work?.id ?? "" }), what: work ? t(`workState.${work.state}`) : "" })}</p>
        <h2 className="h2 vi-title">{issue?.title ?? work?.title}</h2>
        <p className="hstack mut">
          {code ? <RoadShield code={code} /> : null}
          {names.segment(segmentId)}
        </p>
        {issue?.detail && issue.detail !== issue.title ? <p className="lead">{issue.detail}</p> : !issue && work?.reason ? <p className="lead">{work.reason}</p> : null}
        {thing?.asset ? (
          <div className="vi-cause">
            <div className="gb-grow">
              <div className="kick">{t("asset")}</div>
              {textOf(thing.asset).name} <span className="mut">{textOf(thing.asset).where}</span>
            </div>
            <Button size="sm" onClick={() => onGoto({ tab: "senales", key: thing.key })}>{t("seeAsset")}</Button>
          </div>
        ) : null}
        {issue?.evidence ? (
          <div className="vi-cause">
            <div className="gb-grow">
              <div className="kick">{t("evidence")}</div>
              <span className="vi-words">{issue.evidence}</span>
            </div>
          </div>
        ) : null}
        <Problem>{asking ? null : problem}</Problem>
        <div className="vi-case">
          <section>
            <h3 className="kick">{t("left")}</h3>
            <Stages
              vertical
              label={t("left")}
              current={steps.every((s) => s.done) ? steps.length : steps.findIndex((s) => !s.done)}
              stages={steps.map((s) => ({ id: s.id, title: s.id === "work" && work ? ts("work", { id: t("workId", { id: work.id }) }) : ts(s.id), detail: detail(s.id) }))}
            />
          </section>
          {segment ? (
            <div>
              <StillMap net={net} focus={segment.samples} segmentId={cut ? undefined : segmentId} />
              <p className="vi-note">
                {!net.causes.some((c) => c.segmentId === segmentId)
                  ? t("impact.none")
                  : impact.shut === null
                    ? t("impact.noWay")
                    : t("impact.detour", { distance: names.metres(impact.shut), usual: names.metres(segment.length) })}
              </p>
            </div>
          ) : null}
        </div>
      </DetailPane>
      {asking === "work" && issue ? (
        <WorkDialog
          desk={desk}
          names={names}
          issue={issue}
          onClose={close}
          onDone={() => {
            say(t("moved.planned"))
            close()
          }}
        />
      ) : asking === "reopen" ? (
        <CloseDialog
          desk={desk}
          names={names}
          segmentId={segmentId}
          mode="open"
          onClose={close}
          onDone={() => {
            say(t("moved.reopened"))
            close()
          }}
        />
      ) : asking === "cut" && issue ? (
        <Dialog
          title={t("cutDialog.title")}
          okLabel={t("act.cut")}
          okTone="dan"
          busy={desk.busy}
          blockError={problem}
          onOk={() =>
            void give(desk.confirmCut(issue.id), () => {
              say(t("moved.cut"))
              close()
            })
          }
          onClose={close}
        >
          <p>{t("cutDialog.body", { segment: names.segment(segmentId) })}</p>
          <div className="vi-warn" data-tone={impact.shut === null ? "bad" : undefined}>
            <p>{impact.isolated.length > 0 ? t("cutDialog.isolates", { count: impact.isolated.length, places: format.list(impact.isolated) }) : impact.shut === null ? t("impact.noWay") : t("impact.detour", { distance: names.metres(impact.shut), usual: names.metres(segment?.length ?? 0) })}</p>
          </div>
        </Dialog>
      ) : asking === "cancel" && work ? (
        <Dialog
          title={t("cancelDialog.title", { name: work.title })}
          okLabel={t("act.cancelled")}
          okTone="dan"
          busy={desk.busy}
          blockError={problem}
          onOk={() =>
            void give(desk.moveWork(work.id, "cancelled"), () => {
              say(t("moved.cancelled"))
              close()
            })
          }
          onClose={close}
        >
          <p>{work.closes && work.state === "paused" ? t("cancelDialog.lifts") : t("cancelDialog.body")}</p>
        </Dialog>
      ) : null}
    </>
  )
}
