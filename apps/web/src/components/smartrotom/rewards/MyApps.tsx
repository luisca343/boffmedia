"use client"
import { useEffect, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { occupied, splitStore, storeInstalled, type Card } from "./store"
import { InternalLink } from "@/components/ui/navigation/Link"
import { Check } from "@boffmedia/ui"
import { SR_FOCUS_RING } from "../ui/focus"
import { Plate } from "./Plate"
import { useOwnedApps, type OwnedApp } from "./useOwnedApps"

export function MyApps({ uuid, focusRequest, cards }: { uuid: string; focusRequest: number; cards?: Card[] }) {
  const [started, setStarted] = useState(new Set<number>())
  const { apps, change, toggle } = useOwnedApps(uuid)
  const t = useTranslations("smartrotom.rewards")
  const locale = useLocale()
  const [highlight, setHighlight] = useState<number>()
  const [groups, setGroups] = useState<Record<number, boolean>>({})
  const [wasFull, setWasFull] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const keyboard = useRef(false)
  const all = apps.data ?? []
  const { owned, downloads } = splitStore(all, cards ?? [], started)
  const rows = owned.sort((a, b) => Number(a.essential) - Number(b.essential) || a.name.localeCompare(b.name, locale))
  const slots = occupied(all)
  const full = slots.size >= 48
  const raised = (app: OwnedApp) => groups[app.id] ?? !app.installed
  const top = rows.filter(raised)
  const waiting = top.filter((a) => !a.installed)
  const first = waiting[0]
  useEffect(() => {
    if (!apps.data) return
    setGroups((prev) => {
      const current = { ...prev }
      for (const row of apps.data) current[row.id] ??= !row.installed
      return current
    })
    if (full) setWasFull(true)
  }, [apps.data, full])
  useEffect(() => {
    if (!focusRequest) return
    const id = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView?.({ block: "start" })
    })
    return () => cancelAnimationFrame(id)
  }, [focusRequest])
  useEffect(() => {
    if (change.isSuccess && keyboard.current && !full && first) {
      keyboard.current = false
      document.getElementById("owned-" + first.id)?.focus()
    }
  }, [change.isSuccess, full, first])
  if (apps.isSuccess && !rows.length) return null
  if (!cards && storeInstalled(all))
    return (
      <InternalLink
        href="/smartrotom/rotomstore#owned"
        className={SR_FOCUS_RING + " flex min-h-10 items-center py-4 font-bold"}
      >
        {t("heading")} · Rotom Store
      </InternalLink>
    )
  function row(a: OwnedApp) {
    const current = change.variables?.id === a.id
    const error = current && change.isError
    const busy = current && change.isPending
    const fixed = a.essential && !!a.installed
    const blocked = full && !a.installed
    const state = busy
      ? t(a.installed ? "removing" : "adding")
      : error
        ? t(a.installed ? "removeError" : "addError")
        : fixed
          ? t("essential")
          : blocked
            ? t("needs")
            : !a.installed
              ? t("off")
              : current && change.isSuccess
                ? t("on")
                : ""
    const label = t(error && !blocked ? "retry" : a.installed ? "remove" : "add")
    return (
      <li
        key={a.id}
        onMouseEnter={() => setHighlight(a.id)}
        onMouseLeave={() => setHighlight(undefined)}
        onFocus={() => setHighlight(a.id)}
        onBlur={() => setHighlight(undefined)}
        className="flex items-center gap-3 min-w-0 min-h-[60px] border-b border-sr-line py-2 focus-within:scroll-mt-56"
      >
        <Plate name={a.name} url={a.url} off={!a.installed} size={raised(a) ? 52 : 44} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[15px] leading-5 [overflow-wrap:anywhere]">{a.name}</p>
          <p
            id={"owned-state-" + a.id}
            className={`text-[13px] leading-[18px] ${error ? "text-red-500" : "text-sr-txt-muted"}`}
            role={error ? "alert" : undefined}
          >
            {fixed && <span aria-hidden>🔒 </span>}
            {current && change.isSuccess && !!a.installed && <Check size={14} className="inline" aria-hidden />}
            {state}
          </p>
        </div>
        {!fixed && (
          <button
            type="button"
            id={"owned-" + a.id}
            aria-label={label + " " + a.name}
            aria-describedby={"owned-state-" + a.id}
            aria-disabled={blocked || change.isPending}
            aria-busy={!!busy}
            className={`${SR_FOCUS_RING} relative -skew-x-[14deg] min-w-[84px] min-h-10 sm:min-h-8 px-3 border-2 border-sr-line font-display text-[13px] font-semibold aria-disabled:opacity-50 focus-visible:border-sr-accent ${raised(a) && !a.installed && !blocked ? "bg-sr-accent text-black uppercase tracking-wide" : "text-sr-txt hover:border-sr-accent"}`}
            onClick={(e) => {
              if (blocked || change.isPending) return
              keyboard.current = !!(full && a.installed && e.detail === 0)
              toggle(a)
            }}
          >
            <span className="inline-block skew-x-[14deg]">
              {busy ? (
                <span
                  aria-hidden
                  className="block size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"
                />
              ) : (
                label
              )}
            </span>
          </button>
        )}
      </li>
    )
  }
  return (
    <section className="border-b border-sr-line py-5 text-sr-txt">
      <div className="grid gap-3 sm:grid-cols-[1fr_256px] sm:gap-8 items-center pb-4">
        <div>
          <h3 ref={heading} tabIndex={-1} className="scroll-mt-6 font-display text-lg font-bold leading-none">
            {cards ? "Rotom Store" : t("heading")}
          </h3>
          <p className="mt-1.5 text-sm text-sr-txt-muted">{t("hint")}</p>
        </div>
        {apps.data && (
          <div className="flex items-center gap-4">
            <div aria-hidden className="grid grid-cols-8 gap-[3px]">
              {Array.from({ length: 48 }, (_, i) => (
                <i
                  key={i}
                  style={{ clipPath: "polygon(2px 0,100% 0,100% 7px,7px 100%,0 100%,0 2px)" }}
                  className={`size-[9px] border border-sr-txt-muted ${rows.some((a) => a.id === highlight && a.installed && a.slot === i) ? "scale-125 bg-sr-accent" : slots.has(i) ? "bg-sr-txt-muted" : "opacity-55"}`}
                />
              ))}
            </div>
            <div>
              <strong className="block font-display">{t("slots", { n: slots.size })}</strong>
              <span className="text-sm text-sr-txt-muted">
                {full ? (
                  <>
                    <span aria-hidden className="text-amber-500 mr-1">
                      ⚠
                    </span>
                    {t("none")}
                  </>
                ) : (
                  t("free", { n: 48 - slots.size })
                )}
              </span>
            </div>
          </div>
        )}
      </div>
      {apps.isPending && (
        <div role="status" aria-label={t("loading")} className="grid grid-cols-2 gap-3 motion-safe:animate-pulse">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} className="h-11 bg-sr-panel-2" />
          ))}
        </div>
      )}
      {apps.isError && (
        <p role="alert">
          {t("loadError")}{" "}
          <button type="button" className={SR_FOCUS_RING} onClick={() => void apps.refetch()}>
            {t("retry")}
          </button>
        </p>
      )}
      {cards && (
        <>
          <h2 className="font-display text-xl font-bold">{t("downloads")}</h2>
          {!downloads.length && <p className="py-3 text-sr-txt-muted">{t("noDownloads")}</p>}
          <ul className="grid gap-x-6 min-[1000px]:grid-cols-2">
            {downloads
              .sort((a, b) => a.app.name.localeCompare(b.app.name, locale))
              .map(({ card, app }) => {
                const active = change.variables?.id === app.id
                const busy = active && change.isPending
                const label = busy ? t("adding") : active && change.isError ? t("retry") : t("add")
                const button =
                  SR_FOCUS_RING +
                  " inline-flex items-center min-h-10 sm:min-h-8 border border-sr-line px-3 font-semibold aria-disabled:opacity-50"
                return (
                  <li key={app.id} className="flex flex-wrap items-center gap-3 border-b border-sr-line py-3">
                    <Plate name={app.name} url={app.url} size={52} />
                    <div className="min-w-[7rem] flex-1 break-words">
                      <strong>{app.name}</strong>
                      <p className="text-sm text-sr-txt-muted">
                        {app.installed
                          ? t("on")
                          : busy
                            ? t("adding")
                            : active && change.isError
                              ? t("addError")
                              : full
                                ? t("needs")
                                : locale.startsWith("es")
                                  ? card.es
                                  : card.en}
                      </p>
                    </div>
                    {app.installed && app.url && /^[a-z0-9_-]+$/.test(app.url) ? (
                      <InternalLink className={button} href={"/smartrotom/" + app.url}>
                        {t("open", { apps: app.name })}
                      </InternalLink>
                    ) : (
                      <button
                        type="button"
                        className={button}
                        aria-busy={!!busy}
                        aria-disabled={change.isPending || full}
                        aria-label={label + " " + app.name}
                        onClick={() => {
                          if (full || change.isPending) return
                          setStarted((prev) => new Set(prev).add(app.id))
                          toggle(app)
                        }}
                      >
                        {label}
                      </button>
                    )}
                  </li>
                )
              })}
          </ul>
          <h2 id="owned" tabIndex={-1} className="mt-6 font-display text-xl font-bold">
            {t("heading")}
          </h2>
        </>
      )}
      {!!top.length && (
        <div
          className={`cut-corner bg-sr-panel-2 px-4 pt-4 pb-2 mb-3 ${wasFull && first && top.length < 3 ? "sticky -top-6 z-10" : ""}`}
        >
          <h4 className="flex items-center gap-2 font-display font-bold">
            {first && full && (
              <span className="text-amber-500" aria-hidden>
                ⚠
              </span>
            )}
            {(!first || (!full && wasFull)) && <Check size={18} />}
            {!first ? t("done", { n: top.length }) : full ? t("full") : wasFull ? t("ready") : t("off")}
          </h4>
          {first && (full || wasFull) && (
            <p className="mt-1 text-sm text-sr-txt-muted">
              {t(full ? "fullHint" : "readyHint", { apps: first.name, n: waiting.length })}
            </p>
          )}
          <ul className="mt-2">{top.map(row)}</ul>
        </div>
      )}
      <ul className="grid gap-x-8 min-[1000px]:grid-cols-2">{rows.filter((a) => !raised(a)).map(row)}</ul>
      {cards && (
        <p className="mt-4 text-sm">
          {t("missingApp")}{" "}
          <InternalLink href="/smartrotom/misiones" className={SR_FOCUS_RING + " underline"}>
            {t("missionsLink")}
          </InternalLink>
        </p>
      )}
      <p className="sr-only" role="status">
        {change.isSuccess &&
          change.variables &&
          t(change.variables.installed ? "removed" : "installed", { apps: change.variables.name })}
      </p>
    </section>
  )
}
