"use client"
import { useMutation, useQuery } from "@tanstack/react-query"
import { rotomAuthedGETOrThrow, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"
import { isMinecraft } from "@/services/mcef/mcefHelper";
import { env } from "@/config/env.public";
import { useBoffSession } from "@/services/useBoffSession";
import { signIn, signOut } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { SmartRotomButton, SrSegmented } from "@/components/smartrotom/ui";
import { Copy, Check, ChevronRight, Gamepad2, LogIn, LogOut, Monitor, User } from "@boffmedia/ui";
import LanguageSwitcher from "@/components/smartrotom/chrome/LanguageSwitcher";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { PICKABLE_THEMES } from "@/components/smartrotom/theme/rotomTheme";
import { useRotomMode, useRotomThemeStore } from "@/components/smartrotom/theme/useRotomTheme";
import { useTranslations } from "next-intl";
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus";

const isDev = env.NODE_ENV === "development";

const ROW = "grid grid-cols-1 items-center gap-x-8 gap-y-3 border-b border-sr-line py-5 first:pt-1 sm:grid-cols-[1fr_16rem]";
const ROW_LABEL = "font-display text-lg font-bold leading-none text-sr-txt";
const ROW_HINT = "mt-1.5 max-w-prose text-sm text-sr-txt-muted";

export function SettingsPage() {
  const { session, status } = useBoffSession();
  const [copied, setCopied] = useState(false);
  const theme = useRotomThemeStore((s) => s.theme);
  const setTheme = useRotomThemeStore((s) => s.setTheme);
  const mode = useRotomMode();
  const t = useTranslations("smartrotom");
  const uuid = useRotomUuid();
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Development only. A bearer token on the system clipboard is readable by the
  // next page that asks for a paste, and this panel is reachable in-game through
  // MCEF and in a normal browser — including on a stream, since MewTwitch users
  // broadcast this app.
  const canCopyToken = process.env.NODE_ENV !== "production";

  const copyToken = () => {
    if (canCopyToken && session?.user?.accessToken) {
      navigator.clipboard.writeText(session.user.accessToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  /**
   * The session with its credentials masked.
   *
   * The panel used to render `JSON.stringify(session)` verbatim, which put a live
   * bearer token in plain text on a screen a player can be sharing. The shape stays
   * identical so the panel remains useful for "am I signed in, as whom, with which
   * roles" — only the values that grant access are replaced.
   */
  const redactedSession = useMemo(() => {
    if (!session) return session;
    const SECRET_KEYS = /^(accessToken|refreshToken|token|idToken|challengeToken)$/;
    const mask = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(mask);
      if (value && typeof value === "object") {
        return Object.fromEntries(
          Object.entries(value as Record<string, unknown>).map(([k, v]) => [
            k,
            SECRET_KEYS.test(k) && typeof v === "string" ? `[redacted, ${v.length} chars]` : mask(v),
          ]),
        );
      }
      return value;
    };
    return mask(session);
  }, [session]);

  const playerName = session?.user?.name ?? "";
  const inGame = isMinecraft();

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[19rem_1fr]">
      {/* Player card — who this phone belongs to */}
      <section
        aria-label={t("settings.account")}
        className="relative flex flex-col gap-5 self-start border border-sr-line bg-sr-panel-2 p-5 pl-6 cut-corner cut-corner-edge [--cut-lg:18px] [--cut-line:var(--sr-line)]"
      >
        <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-sr-accent" />
        {status === "loading" ? (
          <div className="h-[8.5rem]" />
        ) : session ? (
          <>
            <div className="flex items-center gap-4">
              <div className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center border border-sr-line-2 bg-sr-bg p-1">
                {uuid && !avatarFailed ? (
                  <img
                    src={`https://mc-heads.net/avatar/${uuid}`}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 [image-rendering:pixelated]"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <User size={28} aria-hidden="true" className="text-sr-txt-muted" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-2xl font-bold leading-none text-sr-txt">{playerName}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-sr-txt-muted">
                  {inGame ? <Gamepad2 size={14} aria-hidden="true" /> : <Monitor size={14} aria-hidden="true" />}
                  {inGame ? t("settings.inGame") : t("settings.inBrowser")}
                </p>
              </div>
            </div>
            <SmartRotomButton onClick={() => signOut()} variant="neutral" size="sm" className="gap-2 self-start">
              <LogOut size={14} aria-hidden="true" />
              {t("settings.signOut")}
            </SmartRotomButton>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center border border-sr-line-2 bg-sr-bg">
                <User size={28} aria-hidden="true" className="text-sr-txt-muted" />
              </div>
              <p className="text-sm text-sr-txt-muted">{t("settings.signedOut")}</p>
            </div>
            <SmartRotomButton onClick={() => signIn("boffmedia")} variant="accent" size="sm" className="gap-2 self-start">
              <LogIn size={14} aria-hidden="true" />
              {t("settings.signIn")}
            </SmartRotomButton>
          </>
        )}
      </section>

      {/* Preferences — one row per setting: what it is on the left, the control on the right */}
      <div className="flex flex-col">
        <div className={ROW}>
          <div>
            <h3 className={ROW_LABEL}>{t("settings.theme")}</h3>
            <p className={ROW_HINT}>
              {t("settings.themeHint")}{" "}
              <strong className="font-medium text-sr-txt">{mode === "dark" ? t("settings.dark") : t("settings.light")}</strong>.
            </p>
          </div>
          <SrSegmented
            label={t("settings.theme")}
            className="w-full"
            value={theme}
            onChange={(id) => setTheme(id)}
            options={PICKABLE_THEMES.map((th) => ({
              value: th.id,
              label: th.label,
            }))}
          />
        </div>

        <div className={ROW}>
          <div>
            <h3 className={ROW_LABEL}>{t("settings.language")}</h3>
            <p className={ROW_HINT}>{t("settings.languageHint")}</p>
          </div>
          <LanguageSwitcher variant="segmented" groupLabel={t("settings.language")} />
        </div>

        {uuid && <MyApps key={uuid} uuid={uuid} />}

        {/* Debug (dev only) */}
        {isDev && session && (
          <details className="group border-b border-sr-line py-4">
            <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 ${SR_FOCUS_RING} [&::-webkit-details-marker]:hidden`}>
              <span className="flex items-center gap-2 font-mono text-xs text-sr-txt-muted">
                <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open:rotate-90" />
                Debug · session.json
              </span>
              {canCopyToken && session?.user?.accessToken && (
                <SmartRotomButton
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    copyToken();
                  }}
                  variant={copied ? "accent" : "ghost"}
                  size="sm"
                  className="gap-1.5"
                >
                  {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                  {copied ? t("settings.copied") : t("settings.token")}
                </SmartRotomButton>
              )}
            </summary>
            <pre className="mt-3 max-h-48 overflow-auto border border-sr-line bg-sr-bg p-3 font-mono text-[0.6875rem] leading-relaxed text-sr-txt whitespace-pre-wrap break-all scrollbar-thin">
              {JSON.stringify(redactedSession, null, 2)}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}

type OwnedApp = { id: number; name: string; installed: number; essential: boolean }

function MyApps({ uuid }: { uuid: string }) {
  const t = useTranslations("smartrotom.settings")
  const apps = useQuery({
    queryKey: ["reward-apps", uuid],
    queryFn: () => rotomAuthedGETOrThrow<OwnedApp[]>("/recompensas/apps"),
    retry: false,
  })
  const { refetch } = apps
  useEffect(() => {
    const refresh = () => { void refetch() }
    window.addEventListener("rotom:apps-changed", refresh)
    return () => window.removeEventListener("rotom:apps-changed", refresh)
  }, [refetch])
  const change = useMutation({
    mutationFn: (app: OwnedApp) => rotomAuthedPOSTOrThrow(
      app.installed ? "/apps/player/remove" : "/apps/player/add", { id: app.id }),
    onSuccess: () => {
      window.dispatchEvent(new Event("rotom:apps-changed"))
    },
  })
  if (!apps.isError && !apps.data?.length) return null
  return (
    <section className="border-b border-sr-line py-5">
      <h3 className={ROW_LABEL}>{t("myApps")}</h3>
      <p className={ROW_HINT}>{t("myAppsHint")}</p>
      {apps.isError && <button type="button" className={SR_FOCUS_RING} onClick={() => void apps.refetch()}>{t("retryApps")}</button>}
      {change.isError && <p role="alert" className={ROW_HINT}>{t("changeError")}</p>}
      {apps.data?.map(app => (
        <div key={app.id} className="flex items-center justify-between gap-4 py-2 text-sm text-sr-txt">
          <span>{app.name}</span>
          {app.installed && app.essential ? <span className="text-sr-txt-muted">{t("essential")}</span> :
            <button type="button" className={cn("rounded-lg border border-sr-line px-3 py-2 font-semibold disabled:opacity-50", SR_FOCUS_RING)}
              disabled={change.isPending} onClick={() => change.mutate(app)}>
              {app.installed ? t("removeApp") : t("installApp")}
            </button>}
        </div>
      ))}
    </section>
  )
}
