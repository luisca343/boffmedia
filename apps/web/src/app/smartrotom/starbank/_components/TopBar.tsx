"use client";
import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AccountAvatar, Ico } from "./ui";
import { BASE, LOGO, NAV, useShell } from "./Sidebar";

/** Phone (< 700 px) top bar: brand, Ocultar saldos, the player's face. */
export function TopBar() {
  const t = useTranslations("starbank");
  const s = useShell();
  const label = s.hide ? t("shell.show") : t("shell.hide");
  return (
    <header className="relative z-[2] flex h-[3.25rem] shrink-0 items-center gap-2.5 bg-gradient-to-r from-sb-nav-1 to-sb-nav-3 px-4 text-white min-[700px]:hidden">
      <img src={LOGO} alt="" width={30} height={30} className="size-[1.875rem] rounded-md" />
      <span className="mr-auto font-sb-display text-[1.0625rem] font-extrabold tracking-[-0.02em]">{t("shell.brand")}</span>
      <button type="button" onClick={s.toggleHide} aria-pressed={s.hide} aria-label={label} title={label}
        className="grid size-10 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white aria-pressed:bg-white/10 aria-pressed:text-white">
        <Ico name={s.hide ? "eye" : "eyeOff"} size={19} />
      </button>
      <span className="inline-flex size-8 overflow-hidden rounded-[0.5rem]"><AccountAvatar account={s.main ?? undefined} size={32} square /></span>
    </header>
  );
}

/** Phone bottom tab bar: Inicio, Movimientos, a round Enviar, Cuentas, Análisis. Pinned (its column has min-height 0). */
export function TabBar() {
  const t = useTranslations("starbank");
  const s = useShell();
  const [inicio, movimientos, cuentas, analisis] = NAV;
  const tab = (item: (typeof NAV)[number]) => {
    const active = s.here === item.key;
    return (
      <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined}
        className={cn("relative flex min-w-0 flex-1 flex-col items-center gap-0.5 pb-0.5 pt-1 text-[0.6875rem] font-semibold", active ? "text-sb-fg" : "text-sb-fg-muted")}>
        <span className={cn("relative grid h-7 w-12 place-items-center rounded-2xl transition-colors", active && "bg-sb-acc-soft text-sb-acc")}>
          <Ico name={item.icon} size={20} />
          {item.key === "inicio" && s.pending > 0 && (
            <>
              <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 min-w-[1.0625rem] rounded-full bg-sb-gold px-1 text-center text-[0.6875rem] font-bold leading-[1.0625rem] text-sb-ink">{s.pending}</span>
              <span className="sr-only">{t("shell.pendingSr", { count: s.pending })}</span>
            </>
          )}
        </span>
        <span className="truncate">{t(`shell.nav.${item.key}`)}</span>
      </Link>
    );
  };
  return (
    <nav aria-label={t("shell.navLabel")} className="relative z-[2] flex shrink-0 items-end gap-0 border-t border-sb-border bg-sb-surface px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 min-[700px]:hidden">
      {tab(inicio)}
      {tab(movimientos)}
      <Link href={`${BASE}/enviar`} aria-label={t("shell.send")} className="relative -mt-5 flex w-16 shrink-0 flex-col items-center gap-0.5 text-[0.6875rem] font-bold text-sb-fg">
        <span className="grid size-[3.25rem] place-items-center rounded-full bg-sb-cob text-sb-ink shadow-sb-3 ring-4 ring-sb-surface"><Ico name="send" size={22} /></span>
        <span>{t("shell.send")}</span>
      </Link>
      {tab(cuentas)}
      {tab(analisis)}
    </nav>
  );
}
