import { useEffect, useState } from "react"

import { Icon } from "@boffmedia/ui"

import { useT } from "../i18n"
import { closeWindow, isMaximized, minimizeWindow, toggleMaximize } from "../runtime"
import { markUrl } from "../brand"
import { useApp } from "../state/app"
import { CommandSearch, Accounts } from "./TitlebarPanels"

/** Tracks whether the native window is maximized. The webview viewport resizes
 *  whenever the window does, so a plain resize listener catches every path
 *  (control buttons, double-click, Win+Up, aero snap) without polling. Always
 *  false in a browser tab. */
export function useWindowMaximized(): boolean {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let mounted = true
    const check = async () => {
      const isMax = await isMaximized()
      if (mounted) setMaximized(isMax)
    }
    void check()
    window.addEventListener("resize", check)
    return () => {
      mounted = false
      window.removeEventListener("resize", check)
    }
  }, [])

  return maximized
}

/** Custom titlebar for frameless Tauri windows.
 *  Provides a drag region and window control buttons (minimize, maximize, close). */
export function Titlebar() {
  const t = useT("titlebar")
  const maximized = useWindowMaximized()
  const nav = useT("appRail")
  const { booting, signingIn, boffSigningIn, section, go } = useApp()
  const chrome = !booting && !signingIn && !boffSigningIn
  return (
    <div
      data-theme="dark"
      className="relative z-local-5 flex h-11 flex-none items-stretch border-b border-line bg-base-deep text-txt"
      data-tauri-drag-region
    >
      <button
        className="grid w-16 shrink-0 place-items-center"
        aria-label={nav("play")}
        disabled={!chrome}
        onClick={() => go("packs")}
      >
        <img src={markUrl} alt="" className="size-6" />
      </button>
      {chrome && (
        <nav className="flex items-stretch font-display text-16 font-bold uppercase">
          <button
            className="section-tab px-4 uppercase"
            aria-pressed={section === "play"}
            onClick={() => go("packs")}
          >
            {nav("play")}
          </button>
          {import.meta.env.MODE !== "launcher" && (
            <button
              className="section-tab px-4 uppercase"
              aria-pressed={section === "tools"}
              onClick={() => go("tools")}
            >
              {nav("tools")}
            </button>
          )}
        </nav>
      )}
      <div
        className="flex min-w-0 flex-1 items-center justify-center px-4"
        data-tauri-drag-region
        onDoubleClick={(e) => {
          if (e.currentTarget === e.target) void toggleMaximize()
        }}
      >
        {chrome && <CommandSearch />}
      </div>
      {chrome && <Accounts />}
      <div className="flex items-center">
        {/* Minimize button */}
        <button
          type="button"
          onClick={() => minimizeWindow()}
          title={t("minimize")}
          className="flex h-11 w-11 items-center justify-center text-txt hover:bg-surface-bright active:bg-surface-bright/50"
          aria-label={t("minimize")}
        >
          <Icon name="minus" size={14} />
        </button>

        {/* Maximize / Restore button */}
        <button
          type="button"
          onClick={() => toggleMaximize()}
          title={maximized ? t("restore") : t("maximize")}
          className="flex h-11 w-11 items-center justify-center text-txt hover:bg-surface-bright active:bg-surface-bright/50"
          aria-label={maximized ? t("restore") : t("maximize")}
        >
          <Icon name={maximized ? "exitFullscreen" : "fullscreen"} size={14} />
        </button>

        {/* Close button */}
        <button
          type="button"
          onClick={() => closeWindow()}
          title={t("close")}
          className="flex h-11 w-11 items-center justify-center text-txt hover:bg-red-500/20 hover:text-red-500 active:bg-red-500/30"
          aria-label={t("close")}
        >
          <Icon name="x" size={14} />
        </button>
      </div>
    </div>
  )
}
