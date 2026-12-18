import { useEffect, useRef, useState } from "react"
import { Button, Icon, Modal, SearchInput } from "@boffmedia/ui"
import { listTools, useToolAccessView, getToolHost } from "@boffmedia/tool-kit"
import { useT } from "../i18n"
import { useApp } from "../state/app"
import { BoffAvatar } from "./AccountSwitcher"
import { PlayerHead } from "./PlayerHead"

export function CommandSearch() {
  const t = useT("desktopShell")
  const root = useT()
  const { go, packs } = useApp()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [index, setIndex] = useState(0)
  const { roles, access } = useToolAccessView()
  const input = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== "k" ||
        document.querySelector('[role="dialog"]')
      )
        return
      e.preventDefault()
      setOpen(true)
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  useEffect(() => {
    if (open) requestAnimationFrame(() => input.current?.querySelector("input")?.focus())
    else {
      setQ("")
      setIndex(0)
    }
  }, [open])
  const tools =
    import.meta.env.MODE === "launcher"
      ? []
      : listTools({ roles, access }).filter(
          (tool) => tool.requiredCapabilities?.every((c) => c in getToolHost()) ?? true,
        )
  const rows = [
    ...packs.map((p) => ({
      title: p.pack.name,
      hint: root("appRail.play"),
      act: () => go("pack", p.pack.id),
    })),
    ...tools.map((tool) => ({
      title: root(tool.titleKey),
      hint: root("appRail.tools"),
      act: () => go("tool", undefined, { toolId: tool.id }),
    })),
    ...["appearance", "game", "emulators", "account", "storage", "app"].map((id) => ({
      title: root("settings.sections." + id + ".title"),
      hint: root("shell.navSettings"),
      act: () => {
        go("settings", undefined, { settingsSection: "settings-" + id })
      },
    })),
    ...(["settings", "logs", "changelog"] as const).map((view) => ({
      title: root("shell.nav" + view[0]!.toUpperCase() + view.slice(1)),
      hint: "",
      act: () => go(view),
    })),
  ].filter((row) => row.title.toLowerCase().includes(q.trim().toLowerCase()))
  function choose(i: number) {
    if (rows[i]) {
      setOpen(false)
      rows[i].act()
    }
  }
  return (
    <>
      <button
        className="flex h-7 w-full max-w-[340px] items-center gap-2.5 border border-line bg-panel px-2.5 text-13 text-txt-muted hover:text-txt"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" size={15} />
        <span className="flex-1 truncate text-left">{t("search")}</span>
        <kbd className="cap text-11 wsm:hidden">Ctrl K</kbd>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("search")}>
        <div
          ref={input}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
              e.preventDefault()
              choose(index)
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault()
              const next = Math.max(0, Math.min(rows.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))
              setIndex(next)
              input.current?.querySelectorAll("[data-result]")[next]?.scrollIntoView({ block: "nearest" })
            }
          }}
        >
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v)
              setIndex(0)
            }}
            placeholder={t("search")}
          />
          <div className="scroll mt-3 max-h-[45vh]">
            {!rows.length && <p>{t("noResults")}</p>}
            {rows.map((row, i) => (
              <button
                key={i}
                data-result
                className={
                  "flex w-full items-center justify-between gap-4 px-3 py-2 hover:bg-panel-2 " +
                  (i === index ? "bg-panel text-accent" : "")
                }
                onClick={() => choose(i)}
              >
                <span className="pack-name min-w-0 text-left">{row.title}</span>
                <small>{row.hint}</small>
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </>
  )
}

export function Accounts() {
  const t = useT("desktopShell")
  const {
    boffAccount: b,
    account: a,
    boffAccountList,
    accounts,
    switchAccount,
    switchBoffAccount,
    removeAccount,
    boffSignIn,
    boffSignOut,
    signIn,
    sessionBusy,
    signingIn,
    boffSigningIn,
    switchingBoffAccount,
    switchingAccount,
    go,
  } = useApp()
  const [open, setOpen] = useState(false)
  const locked = sessionBusy || switchingBoffAccount || switchingAccount || signingIn || boffSigningIn
  const accountSettings = useT("settings")
  const otherBoff = boffAccountList.filter((entry) => entry.id !== b?.id)
  const otherPlayers = accounts.filter((entry) => entry.uuid !== a?.uuid)
  const run = (action: () => unknown) => {
    setOpen(false)
    void action()
  }
  return (
    <>
      <button
        className="flex items-center gap-2 px-3 text-14 hover:bg-panel"
        aria-label={t("accounts")}
        onClick={() => setOpen(true)}
      >
        {b ? (
          <BoffAvatar username={b.username} avatarUrl={b.avatarUrl} size={24} />
        ) : (
          <Icon name="key" size={16} />
        )}
        <span className="max-w-32 truncate wsm:hidden">{b?.username ?? t("signIn")}</span>
        <Icon name="chevronDown" size={12} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("accounts")}>
        {sessionBusy && <p className="mb-3 text-13 text-warn">{t("busy")}</p>}
        <div className="account-providers">
          <section className="account-provider">
            <div className="account-scene account-platform">
              <h3>Boffmedia</h3>
              {b && (
                <span className="account-status">
                  <Icon name="check" size={13} />
                  {accountSettings("account.boffActive")}
                </span>
              )}
              <div className="account-portrait">
                {b ? (
                  <BoffAvatar username={b.username} avatarUrl={b.avatarUrl} size={52} />
                ) : (
                  <Icon name="key" size={24} />
                )}
              </div>
            </div>
            <div className="account-body">
              <strong>{b?.username ?? t("signedOut")}</strong>
              <p>{t("boffHelp")}</p>
              <Button
                size="sm"
                variant={b ? "default" : "pri"}
                icon="plus"
                disabled={locked}
                onClick={() => run(boffSignIn)}
              >
                {t(b ? "other" : "signIn")}
              </Button>
            </div>
          </section>
          <section className="account-provider">
            <div className="account-scene account-minecraft">
              <h3>Minecraft</h3>
              {a && (
                <span className="account-status">
                  <Icon name="check" size={13} />
                  {accountSettings("account.minecraftActive")}
                </span>
              )}
              <div className="account-portrait">
                {a ? (
                  <PlayerHead skinUrl={a.skinUrl} username={a.username} size={52} />
                ) : (
                  <Icon name="cube" size={26} />
                )}
              </div>
            </div>
            <div className="account-body">
              <strong>{a?.username ?? t("notLinked")}</strong>
              <p>{t("mcHelp")}</p>
              <Button
                size="sm"
                variant={a ? "default" : "pri"}
                icon="plus"
                disabled={locked}
                onClick={() => run(signIn)}
              >
                {t(a ? "other" : "connect")}
              </Button>
            </div>
          </section>
        </div>
        {(otherBoff.length > 0 || otherPlayers.length > 0) && (
          <section className="mt-4">
            <h3 className="mb-1 font-display text-15 font-bold uppercase text-txt-muted">
              {t("switchProfile")}
            </h3>
            {otherBoff.map((entry) => (
              <button
                key={entry.id}
                disabled={locked}
                className="account-choice"
                onClick={() => run(() => switchBoffAccount(entry.id))}
              >
                <BoffAvatar username={entry.username} avatarUrl={entry.avatarUrl} size={32} />
                <span>
                  <b>{entry.username}</b>
                  <small>Boffmedia</small>
                </span>
                <Icon name="chevronRight" size={16} />
              </button>
            ))}
            {otherPlayers.map((entry) => (
              <div key={entry.uuid} className="flex items-center gap-2">
                <button
                  disabled={locked}
                  className="account-choice"
                  onClick={() => run(() => switchAccount(entry.uuid))}
                >
                  <PlayerHead skinUrl={entry.skinUrl} username={entry.username} size={32} />
                  <span>
                    <b>{entry.username}</b>
                    <small>Minecraft</small>
                  </span>
                  <Icon name="chevronRight" size={16} />
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={locked}
                  aria-label={t("remove") + " " + entry.username}
                  onClick={() => run(() => removeAccount(entry.uuid))}
                >
                  {t("remove")}
                </Button>
              </div>
            ))}
          </section>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <Button
            size="sm"
            variant="ghost"
            icon="sliders"
            onClick={() => run(() => go("settings", undefined, { settingsSection: "settings-account" }))}
          >
            {t("manageAccounts")}
          </Button>
          {b && (
            <Button
              size="sm"
              variant="ghost"
              icon="logout"
              disabled={locked}
              onClick={() => run(boffSignOut)}
            >
              {t("signOut")}
            </Button>
          )}
        </div>
      </Modal>
    </>
  )
}
