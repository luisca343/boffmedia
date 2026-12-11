"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid";
import { AccountAvatar, Ico, type IconName } from "./ui";
import useStarBank from "../_hooks/useStarBank";
import { useConnection, type ConnectionState } from "../_hooks/useConnection";
import { useMyInvites, usePendingFines, useRequests } from "../_hooks/queries";
import { incomingPending } from "../_utils/requests";
import { pendingInvites } from "../_utils/shared";
import { useStarBankStore } from "../_stores/useStarBankStore";
import { fmtTime } from "../_utils/format";

export const BASE = "/smartrotom/starbank";
export const LOGO = "/smartrotom/img/apps/starbank.webp";

/** The Cartera navy. The sidebar stays navy in light and dark: its inks are the white ramp. */
const NAVY = "bg-gradient-to-b from-sb-nav-1 via-sb-nav-2 to-sb-nav-3 text-white";

export type NavKey = "inicio" | "movimientos" | "cuentas" | "analisis";
export type PayKey = "pedir" | "dividir" | "mover";
export interface NavItem { key: NavKey; href: string; icon: IconName }

export const NAV: NavItem[] = [
  { key: "inicio", href: BASE, icon: "home" },
  { key: "movimientos", href: `${BASE}/transacciones`, icon: "list" },
  { key: "cuentas", href: `${BASE}/cuentas`, icon: "wallet" },
  { key: "analisis", href: `${BASE}/graficas`, icon: "chart" },
];

/** The Pagos group under "Tu dinero": Enviar is the big button, so only the other three are listed. */
export const PAY: Array<{ key: PayKey; href: string; icon: IconName }> = [
  { key: "pedir", href: `${BASE}/enviar?modo=pedir`, icon: "arrD" },
  { key: "dividir", href: `${BASE}/enviar?modo=dividir`, icon: "users" },
  { key: "mover", href: `${BASE}/enviar?modo=mover`, icon: "arrows" },
];

/** Which top-level destination the current URL belongs to ("calendario" folds into Movimientos). */
export function navKeyFor(pathname: string): NavKey | "enviar" {
  const seg = pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  switch (seg) {
    case "transacciones":
    case "calendario":
      return "movimientos";
    case "cuentas":
      return "cuentas";
    case "graficas":
      return "analisis";
    case "enviar":
      return "enviar";
    default:
      return "inicio";
  }
}

/** Everything the three shell surfaces (sidebar, rail, phone bars) show. One source so they never disagree. */
export function useShell() {
  const { uuid, accounts, main, count, isLoading } = useStarBank();
  const username = useRotomUsername();
  const conn = useConnection();
  const { data: fines } = usePendingFines(uuid);
  const { data: requests } = useRequests(uuid);
  const { data: invites } = useMyInvites(uuid);
  const hide = useStarBankStore((s) => s.hideBalances);
  const toggleHide = useStarBankStore((s) => s.toggleHideBalances);
  const pathname = usePathname();
  const modo = useSearchParams().get("modo");
  const here = navKeyFor(pathname);
  return {
    name: username ?? main?.name ?? "—",
    main,
    count,
    loadingAccounts: isLoading,
    hasAccounts: accounts.length > 0,
    // Bandeja items that wait for the player to act: fines, requests and invites addressed to them.
    pending: (fines?.length ?? 0) + incomingPending(requests ?? []).length + pendingInvites(invites ?? []).length,
    conn,
    hide,
    toggleHide,
    here,
    payActive: (here === "enviar" && (modo === "pedir" || modo === "dividir" || modo === "mover") ? modo : null) as PayKey | null,
  };
}
export type ShellData = ReturnType<typeof useShell>;

function PendingBadge({ n, className }: { n: number; className?: string }) {
  const t = useTranslations("starbank");
  if (n <= 0) return null;
  return (
    <>
      <span aria-hidden="true" className={cn("min-w-[1.125rem] rounded-full bg-sb-gold px-1.5 text-center text-[0.6875rem] font-extrabold leading-[1.125rem] text-sb-ink", className)}>{n}</span>
      <span className="sr-only">{t("shell.pendingSr", { count: n })}</span>
    </>
  );
}

function ConnectionFoot({ conn, className }: { conn: ShellData["conn"]; className?: string }) {
  const t = useTranslations("starbank");
  const state: ConnectionState = conn.state;
  const text =
    state === "connected"
      ? t("shell.net.connected")
      : state === "connecting"
        ? t("shell.net.connecting")
        : conn.lastLoadedAt
          ? t("shell.net.offlineAt", { time: fmtTime(new Date(conn.lastLoadedAt)) })
          : t("shell.net.offline");
  return (
    <p className={cn("flex items-center gap-2 text-[0.75rem] text-white/75", className)} role="status">
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0 rounded-full", state === "connected" ? "bg-sb-pos-2 shadow-[0_0_0_3px_rgba(82,214,162,.2)]" : "bg-sb-gold shadow-[0_0_0_3px_rgba(248,184,48,.2)]")}
      />
      <span>{text}</span>
    </p>
  );
}

function HideToggle({ s, className }: { s: ShellData; className?: string }) {
  const t = useTranslations("starbank");
  const label = s.hide ? t("shell.show") : t("shell.hide");
  return (
    <button
      type="button"
      onClick={s.toggleHide}
      aria-pressed={s.hide}
      aria-label={label}
      title={label}
      className={cn("grid size-9 shrink-0 place-items-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white aria-pressed:bg-white/10 aria-pressed:text-white", className)}
    >
      <Ico name={s.hide ? "eye" : "eyeOff"} size={18} />
    </button>
  );
}

/** Full sidebar: >= 1280 px wide and a window that is not low. Shown by exclusive media queries (never by overriding `flex` with `hidden`), so class order cannot flip it. */
function WideSidebar({ s }: { s: ShellData }) {
  const t = useTranslations("starbank");
  return (
    <aside aria-label={t("shell.navLabel")} className={cn("relative z-[1] hidden h-full w-64 shrink-0 flex-col gap-0.5 overflow-y-auto px-3.5 pb-3.5 pt-[1.125rem] [@media(min-width:1280px)_and_(min-height:561px)]:flex", NAVY)}>
      <div className="mb-3.5 flex items-center gap-3 border-b border-white/10 px-2 pb-4 pt-1">
        <img src={LOGO} alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg" />
        <div className="font-sb-display text-[1.125rem] font-extrabold leading-[1.15] tracking-[-0.02em]">
          {t("shell.brand")}
          <span className="block text-[0.75rem] font-medium tracking-normal text-white/70">{t("shell.brandSub")}</span>
        </div>
      </div>

      <div className="mb-2 rounded-xl border border-white/10 bg-white/[0.05] p-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-[2.375rem] shrink-0 overflow-hidden rounded-[0.6875rem]"><AccountAvatar account={s.main ?? undefined} size={38} square /></span>
          <div className="min-w-0 flex-1 leading-tight">
            <b className="block truncate text-[0.875rem] font-bold">{s.name}</b>
            <span className="text-[0.75rem] text-white/70">{t("shell.accounts", { count: s.count })}</span>
          </div>
          <HideToggle s={s} />
        </div>
        <Link href={`${BASE}/enviar`} className="mt-3 flex h-10 items-center justify-center gap-2 rounded-lg bg-sb-cob text-[0.875rem] font-bold text-sb-ink transition-colors hover:bg-sb-cob-h">
          <Ico name="send" size={16} /> {t("shell.send")}
        </Link>
      </div>

      <p className="px-3 pb-1 pt-3 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-white/65">{t("shell.groups.money")}</p>
      {NAV.map((item) => {
        const active = s.here === item.key;
        return (
          <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("relative flex items-center gap-3 rounded-[0.625rem] px-3 py-[0.5625rem] text-[0.875rem] font-semibold transition-colors", active ? "bg-sb-cob/20 text-white" : "text-white/80 hover:bg-white/[0.07] hover:text-white")}>
            {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-sb-cob" />}
            <Ico name={item.icon} size={18} />
            <span className="flex-1">{t(`shell.nav.${item.key}`)}</span>
            {item.key === "inicio" && <PendingBadge n={s.pending} />}
          </Link>
        );
      })}

      <p className="px-3 pb-1 pt-4 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-white/65">{t("shell.groups.pay")}</p>
      {PAY.map((item) => {
        const active = s.payActive === item.key;
        return (
          <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("relative flex items-center gap-3 rounded-[0.625rem] px-3 py-[0.5625rem] text-[0.875rem] font-semibold transition-colors", active ? "bg-sb-cob/20 text-white" : "text-white/80 hover:bg-white/[0.07] hover:text-white")}>
            {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-sb-cob" />}
            <Ico name={item.icon} size={18} />
            <span className="flex-1">{t(`shell.pay.${item.key}`)}</span>
          </Link>
        );
      })}

      <ConnectionFoot conn={s.conn} className="mt-auto border-t border-white/10 px-2 pt-3" />
    </aside>
  );
}

/** Narrow rail: 700-1279 px wide, or any window under 561 px high. */
function Rail({ s }: { s: ShellData }) {
  const t = useTranslations("starbank");
  return (
    <nav aria-label={t("shell.navLabel")} className={cn("relative z-[1] hidden h-full w-[5.75rem] shrink-0 flex-col items-center gap-0.5 overflow-y-auto px-0 pb-3 pt-4 [scrollbar-width:none] [@media(min-width:700px)_and_(max-width:1279px)]:flex sb-low:min-[700px]:flex sb-low:w-[4.875rem] sb-low:gap-0 sb-low:pb-2 sb-low:pt-2", NAVY)}>
      <img src={LOGO} alt="" width={40} height={40} className="mb-3 size-10 rounded-lg sb-low:mb-1 sb-low:size-7" />
      <span className="sr-only">{t("shell.brand")}</span>

      <Link href={`${BASE}/enviar`} className="group mb-3 flex flex-col items-center gap-1.5 text-[0.75rem] font-bold text-white sb-low:mb-1 sb-low:gap-0.5 sb-low:text-[0.6875rem]">
        <span className="grid size-14 place-items-center rounded-[1.125rem] bg-sb-cob text-sb-ink transition-colors group-hover:bg-sb-cob-h sb-low:size-11 sb-low:rounded-[0.875rem]"><Ico name="send" size={22} /></span>
        {t("shell.send")}
      </Link>

      {NAV.map((item) => {
        const active = s.here === item.key;
        return (
          <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("group relative flex w-[4.75rem] flex-col items-center gap-1 pb-[0.4375rem] pt-1.5 text-[0.71875rem] font-semibold sb-low:gap-0.5 sb-low:pb-1 sb-low:pt-0.5 sb-low:text-[0.65625rem]", active ? "text-white" : "text-white/75 hover:text-white")}>
            <span className={cn("relative grid h-8 w-14 place-items-center rounded-2xl transition-colors sb-low:h-7 sb-low:w-12", active ? "bg-sb-cob/25 text-[#7ccff7]" : "group-hover:bg-white/10")}>
              <Ico name={item.icon} size={20} />
              {item.key === "inicio" && s.pending > 0 && <PendingBadge n={s.pending} className="absolute -right-1 -top-1" />}
            </span>
            <span>{t(`shell.nav.${item.key}`)}</span>
          </Link>
        );
      })}

      {PAY.map((item) => {
        const active = s.payActive === item.key;
        return (
          <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("group relative flex w-[4.75rem] flex-col items-center gap-1 pb-[0.4375rem] pt-1.5 text-[0.71875rem] font-semibold sb-low:gap-0.5 sb-low:pb-1 sb-low:pt-0.5 sb-low:text-[0.65625rem]", active ? "text-white" : "text-white/75 hover:text-white")}>
            <span className={cn("grid h-8 w-14 place-items-center rounded-2xl transition-colors sb-low:h-7 sb-low:w-12", active ? "bg-sb-cob/25 text-[#7ccff7]" : "group-hover:bg-white/10")}><Ico name={item.icon} size={20} /></span>
            <span>{t(`shell.pay.${item.key}`)}</span>
          </Link>
        );
      })}

      <span className="flex-1" />
      <HideToggle s={s} className="mb-1" />
      <span className="mb-2 inline-flex size-[2.375rem] overflow-hidden rounded-[0.6875rem] sb-low:hidden"><AccountAvatar account={s.main ?? undefined} size={38} square /></span>
      <span title={s.conn.state === "connected" ? t("shell.net.connected") : s.conn.state === "connecting" ? t("shell.net.connecting") : t("shell.net.offline")}
        className={cn("mb-1 size-2 rounded-full", s.conn.state === "connected" ? "bg-sb-pos-2 shadow-[0_0_0_3px_rgba(82,214,162,.2)]" : "bg-sb-gold shadow-[0_0_0_3px_rgba(248,184,48,.2)]")} />
      <span className="sr-only" role="status">{s.conn.state === "connected" ? t("shell.net.connected") : s.conn.state === "connecting" ? t("shell.net.connecting") : t("shell.net.offline")}</span>
    </nav>
  );
}

/** The desktop navigation: the wide sidebar and the rail, one of them visible by CSS. */
export function Sidebar() {
  const s = useShell();
  return (
    <>
      <WideSidebar s={s} />
      <Rail s={s} />
    </>
  );
}
