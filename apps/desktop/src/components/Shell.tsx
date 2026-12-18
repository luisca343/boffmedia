import { useEffect, useState } from "react"
import { Button, Icon, Modal, Progress } from "@boffmedia/ui"
import { useT } from "../i18n"
import { useApp } from "../state/app"
import { startUpdateCheck, useUpdates } from "../services/updates"
import { cancelInstall } from "../runtime"
import { UpdateBanner } from "./UpdateBanner"
import { AppRail } from "./nav/AppRail"
import { formatBytes } from "../utils/format"

function StatusBar() {
  const {
    packs,
    game,
    go,
    stop,
    hasSession,
    offline,
    backendStatus,
    retryBackend,
    boffRestoreError,
    boffSignIn,
    packsPartial,
    updateQueue,
    queueUpdates,
    stopUpdateQueue,
    removeQueued,
    activity,
    install,
    reloadPacks,
  } = useApp()
  const t = useT("desktopShell")
  const st = useT("shell")
  const [open, setOpen] = useState(false)
  const [stopping, setStopping] = useState<string[]>([])
  useEffect(() => {
    setStopping((ids) =>
      ids.filter((id) => packs.some((p) => p.pack.id === id && p.state.kind === "installing")),
    )
  }, [packs])
  const [now, setNow] = useState(Date.now)
  const { update, phase, dismissed } = useUpdates()
  useEffect(() => {
    startUpdateCheck()
  }, [])
  useEffect(() => {
    if (game.kind !== "running") return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [game.kind])
  const active = packs.filter((p) => p.state.kind === "installing")
  const updates = packs.filter((p) => p.state.kind === "outdated" && p.origin === "managed")
  const name = (id?: string) => packs.find((p) => p.pack.id === id)?.pack.name ?? id
  const down = backendStatus === "down" || backendStatus === "unreachable"
  const status = offline
    ? t("offline")
    : down
      ? st(backendStatus === "down" ? "serverDownTitle" : "serverUnreachableTitle")
      : boffRestoreError?.needsSignin
        ? t("expired")
        : !hasSession
          ? t("signedOut")
          : packsPartial
            ? t("partial")
            : t("online")
  const actionable = offline || down || !hasSession || packsPartial
  const available = update && (!dismissed || phase === "failed" || phase === "installing")
  const secs = game.kind === "running" ? Math.max(0, Math.floor((now - game.since) / 1000)) : 0
  return (
    <footer className="flex h-8 shrink-0 items-center gap-3 border-t border-line bg-panel px-3 text-13 text-txt-muted">
      <button
        className="flex min-w-0 items-center gap-2 hover:text-txt"
        disabled={!actionable}
        title={status}
        onClick={() => (offline || down ? retryBackend() : !hasSession ? void boffSignIn() : reloadPacks())}
      >
        <span className={"size-2 shrink-0 " + (actionable ? "bg-warn" : "bg-ok")} />
        <span className="truncate">{status}</span>
      </button>
      <div className="flex-1" />
      {game.kind === "running" && (
        <>
          <button className="max-w-[22%] truncate text-ok" onClick={() => go("pack", game.packId)}>
            {name(game.packId)} · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
          </button>
          <button aria-label={t("stop")} onClick={stop}>
            <Icon name="pause" size={14} />
          </button>
        </>
      )}
      {active[0]?.state.kind === "installing" ? (
        <button className="max-w-[24%] truncate text-accent" onClick={() => setOpen(true)}>
          {active[0].pack.name} · {Math.round(active[0].state.progress.fraction * 100)}%
        </button>
      ) : (
        !!updates.length && (
          <button
            className="font-bold text-accent disabled:opacity-50"
            disabled={offline || !!updateQueue.current}
            onClick={() => {
              void queueUpdates(updates.map((p) => p.pack.id))
              setOpen(true)
            }}
          >
            {t("update", { count: updates.length })}
          </button>
        )
      )}
      <button
        onClick={() => setOpen(true)}
        className="flex h-full items-center gap-2 border-x border-line px-3 hover:text-txt"
      >
        <Icon name="download" size={14} />
        {t("activity")}
      </button>
      <button className="cap text-11 wsm:hidden" onClick={() => (available ? setOpen(true) : go("settings"))}>
        {available ? "↑ " + update.version : import.meta.env.VITE_APP_VERSION}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("activity")}>
        <div className="scroll flex max-h-[60vh] flex-col gap-3">
          <UpdateBanner />
          {!active.length && !activity.length && !updateQueue.queued.length && !available && (
            <p className="text-txt-muted">{t("empty")}</p>
          )}
          {active.map(
            (p) =>
              p.state.kind === "installing" && (
                <div key={p.pack.id}>
                  <div className="flex justify-between">
                    <strong>{p.pack.name}</strong>
                    {Math.round(p.state.progress.fraction * 100)}%
                  </div>
                  <Progress value={p.state.progress.fraction * 100} />
                  <Button
                    size="sm"
                    disabled={stopping.includes(p.pack.id)}
                    onClick={async () => {
                      if (await cancelInstall(p.pack.id)) setStopping((ids) => [...ids, p.pack.id])
                    }}
                  >
                    {stopping.includes(p.pack.id) ? t("stopping") : t("stop")}
                  </Button>
                  <p className="truncate text-13 text-txt-muted">
                    {formatBytes(p.state.progress.downloadedBytes)} /{" "}
                    {formatBytes(p.state.progress.totalBytes)} · {p.state.progress.currentFile}
                  </p>
                </div>
              ),
          )}
          {updateQueue.queued.map((id) => (
            <div key={id} className="flex items-center justify-between">
              {name(id)} · {t("waiting")}
              <Button size="sm" onClick={() => removeQueued(id)}>
                {t("remove")}
              </Button>
            </div>
          ))}
          {!!updateQueue.queued.length && <Button onClick={stopUpdateQueue}>{t("stopQueue")}</Button>}
          {activity.map((a, i) => (
            <div key={i} className="border-t border-line py-2">
              <span className="cap mr-3 text-12">{new Date(a.at).toLocaleTimeString()}</span>
              {name(a.packId)} · {t(a.error ? "failed" : "done")}
              {a.error && (
                <div className="mt-1 flex items-center justify-between gap-3 text-13 text-bad">
                  {a.error}
                  <Button size="sm" disabled={offline} onClick={() => void install(a.packId)}>
                    {t("retry")}
                  </Button>
                </div>
              )}
            </div>
          ))}
          <Button
            variant="ghost"
            icon="list"
            onClick={() => {
              setOpen(false)
              go("logs")
            }}
          >
            {st("navLogs")}
          </Button>
        </div>
      </Modal>
    </footer>
  )
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        <AppRail />
        <main className="scroll min-h-0 min-w-0 flex-1 border-l border-line bg-base">{children}</main>
      </div>
      <StatusBar />
    </div>
  )
}
