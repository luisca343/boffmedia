import { useEffect, useState, type ReactNode } from "react"
import { Banner, Button, Icon, Panel, type IconName } from "@boffmedia/ui"

import { useT } from "../../i18n"
import { deviceReport } from "../../runtime"
import { propose } from "./deviceModel"

export function useDevice(slug?: string, disabled = false, revision?: string) {
  const [data, setData] = useState<Awaited<ReturnType<typeof deviceReport>>>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [scan, setScan] = useState(0)
  useEffect(() => {
    if (disabled) return
    let cancelled = false,
      running = false
    const read = async (force: boolean) => {
      if (running) return
      running = true
      try {
        const result = await deviceReport(slug, force)
        if (!cancelled) {
          setData(result)
          setError(false)
        }
      } catch {
        if (!cancelled) setError(true)
      } finally {
        running = false
        if (!cancelled) setLoading(false)
      }
    }
    setLoading(true)
    void read(scan > 0)
    const update = () => {
      if (!document.hidden) void read(false)
    }
    const timer = setInterval(update, 30000)
    window.addEventListener("focus", update)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener("focus", update)
    }
  }, [slug, disabled, scan, revision])
  return { data, error, loading, refresh: () => setScan((n) => n + 1) }
}

export const gib = (n?: number) => (n == null ? "—" : Number((n / 1024).toFixed(1)).toLocaleString() + " GiB")

/** Reasons that need the player to do something, not just explain a choice. */
export const urgent = ["pressure", "lowRam", "excess", "lowDisk", "javaMismatch", "smallHeap"]

export function DeviceSettings() {
  const state = useDevice()
  return <DevicePanel state={state} />
}

export function DevicePanel({
  state,
  heap,
  controls,
  onRuntime,
}: {
  state: ReturnType<typeof useDevice>
  /** Memory picked but not applied yet, in MiB. */
  heap?: number
  /** Memory and Java settings of this pack. */
  controls?: ReactNode
  onRuntime?: () => void
}) {
  const t = useT("playerProfiles")
  const { data: d, loading, error, refresh } = state
  const p = d?.pack
  const java = p?.java ?? d?.java
  const alerts = d && p ? propose(d, "balanced").reasons.filter((r) => urgent.includes(r)) : []

  const part = (
    icon: IconName,
    title: string,
    value: string,
    info: (string | false | 0 | undefined)[],
    key = title,
  ) => (
    <div key={key} className="flex gap-3.5 border-t border-line px-5 py-3 first:border-t-0">
      <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-txt-dim" aria-hidden />
      <dt className="w-24 shrink-0 text-14 text-txt-muted">{title}</dt>
      <dd className="min-w-0 flex-1">
        <span className="block break-words text-14 font-semibold text-txt">{value}</span>
        <span className="block text-13 text-txt-muted">{info.filter(Boolean).join(" · ")}</span>
      </dd>
    </div>
  )
  const legend = (swatch: string, name: string, value: string) => (
    <div className="flex items-center gap-2">
      <span className={"size-2.5 " + swatch} aria-hidden />
      <dt className="text-txt-muted">{name}</dt>
      <dd className="font-semibold text-txt">{value}</dd>
    </div>
  )

  const parts = (
    <Panel
      title={t(onRuntime ? "parts" : "device")}
      bodyClassName="p-0"
      aside={
        <Button size="sm" variant="ghost" icon="refresh" loading={loading} disabled={loading} onClick={refresh}>
          {t("rescan")}
        </Button>
      }
    >
      {error && (
        <Banner tone="warn" className="m-5">
          {t("scanError")}
        </Banner>
      )}
      {!d && !error && <p className="px-5 py-4 text-14 text-txt-muted">{t("scanning")}</p>}
      {d && (
        <dl>
          {part("cpu", t("processor"), d.cpu || t("unknown"), [
            !!d.cores && d.cores + " " + t("cores"),
            !!d.threads && d.threads + " " + t("threads"),
            d.system,
          ])}
          {part("database", "RAM", gib(d.ram), [d.available != null && gib(d.available) + " " + t("free")])}
          {d.gpus.length
            ? d.gpus.map((g, i) =>
                part(
                  "monitor",
                  d.gpus.length > 1 ? t("gpu") + " " + (i + 1) : t("gpu"),
                  g.name,
                  [
                    t(g.kind === "integrated" ? "integratedLabel" : g.kind),
                    gib(g.vram) + " VRAM",
                    g.kind === "integrated" && gib(g.shared) + " " + t("sharedRam"),
                  ],
                  "gpu" + i,
                ),
              )
            : part("monitor", t("gpu"), t("unknown"), [t("noGpu")])}
          {part("computerDesktop", t("display"), d.width && d.height ? d.width + " × " + d.height : t("unknown"), [
            !!d.hz && d.hz > 1 && d.hz + " Hz",
          ])}
          {part("save", t("storage"), gib(d.free) + " " + t("free"), [d.disk])}
          {java &&
            part("code", "Java", [java.version, java.arch].filter(Boolean).join(" · ") || t("unknown"), [
              t(java.managed ? "managed" : "manualJava"),
              p && "Minecraft " + p.mc,
            ])}
        </dl>
      )}
      <p className="border-t border-line px-5 py-3 text-13 text-txt-muted">{t("privacy")}</p>
    </Panel>
  )
  if (!onRuntime) return parts

  const assigned = heap ?? p?.heap
  const share = (mib?: number) => (d?.ram && mib ? Math.min(100, (100 * mib) / d.ram) + "%" : "0%")
  const asks = Object.entries(p?.requirements ?? {}).filter(([, v]) => v != null)
  return (
    <div className="grid gap-4">
      {!!alerts.length && (
        <Banner tone="warn" title={t("warnings")}>
          {alerts.map((key) => t(key)).join(" ")}
        </Banner>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,27rem),1fr))] items-start gap-4">
        <Panel title={t("system")} bodyClassName="p-0">
          {p && (
            <div className="grid gap-3.5 px-5 py-4 text-14">
              <p className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="font-display text-32 font-bold leading-none text-txt">{gib(assigned)}</span>
                <span className="text-txt-muted">
                  {t(
                    heap != null
                      ? "heapPending"
                      : p.source === "auto"
                        ? "heapAuto"
                        : p.source === "global"
                          ? "heapGlobal"
                          : "heapManual",
                  )}
                </span>
              </p>
              {!!d?.ram && (
                <>
                  <div className="relative h-5 border border-line-2 bg-panel-2" aria-hidden>
                    <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: share(assigned) }} />
                    <span className="absolute -inset-y-1 w-0.5 bg-txt" style={{ left: share(p.suggested) }} />
                  </div>
                  <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-13">
                    {legend("bg-accent", t("assigned"), gib(assigned))}
                    {legend("bg-txt", t("suggested"), gib(p.suggested))}
                    {legend("border border-line-2 bg-panel-2", t("totalRam"), gib(d.ram))}
                  </dl>
                </>
              )}
              <p className="text-13 text-txt-muted">
                {p.author ? t("authorHeap", { size: gib(p.author), count: p.mods }) : t("modCount", { count: p.mods })}
              </p>
              {!!asks.length && (
                <p className="text-13 text-txt-muted">
                  {t("author")}:{" "}
                  {asks
                    .map(
                      ([k, v]) =>
                        t(k) + " " + (k === "preset" ? t(String(v)) : k === "minThreads" ? String(v) : gib(Number(v))),
                    )
                    .join(" · ")}
                </p>
              )}
            </div>
          )}
          {controls}
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3.5 first:border-t-0">
            <Button size="sm" iconRight="arrowRight" onClick={onRuntime}>
              {t("openRuntime")}
            </Button>
          </div>
        </Panel>
        {parts}
      </div>
    </div>
  )
}
