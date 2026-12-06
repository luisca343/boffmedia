"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AccountAvatar, Button, Ico, Input } from "./ui";
import { formatMoney } from "../_utils/format";
import { displayName } from "../_utils/account";
import type { SBAccount } from "../_types";

const SEG_TO_TITLE: Record<string, string> = {
  starbank: "sidebar.nav.general",
  cuentas: "sidebar.nav.accounts",
  transacciones: "sidebar.nav.transactions",
  enviar: "sidebar.nav.sendMoney",
  graficas: "sidebar.nav.charts",
  calendario: "sidebar.nav.calendar",
};

const SEG_TO_CRUMBS: Record<string, string[]> = {
  starbank: ["sidebar.groups.personal", "sidebar.nav.general"],
  cuentas: ["sidebar.groups.personal", "sidebar.nav.accounts"],
  transacciones: ["sidebar.groups.personal", "sidebar.nav.transactions"],
  enviar: ["sidebar.groups.personal", "sidebar.nav.sendMoney"],
  graficas: ["sidebar.groups.analysis", "sidebar.nav.charts"],
  calendario: ["sidebar.groups.analysis", "sidebar.nav.calendar"],
};

export function TopBar({ currentPage, account, accounts, onSelectAccount, onOpenAccounts }: {
  currentPage: string;
  account?: SBAccount | null;
  accounts?: SBAccount[];
  onSelectAccount: (id: number) => void;
  onOpenAccounts: () => void;
}) {
  const t = useTranslations("starbank");
  const titleKey = SEG_TO_TITLE[currentPage] ?? SEG_TO_TITLE.starbank;
  const crumbs = SEG_TO_CRUMBS[currentPage] ?? SEG_TO_CRUMBS.starbank;
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const list = accounts ?? [];

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-sb-border bg-sb-surface/85 px-4 py-3 backdrop-blur-[10px] backdrop-saturate-[1.4] md:px-7 md:py-3.5">
      <div>
        <div className="text-[0.75rem] text-sb-fg-muted">
          {crumbs.map((c, i) => (
            <span key={i}>{i > 0 ? " / " : ""}<strong className="font-semibold text-sb-fg-2">{t(c)}</strong></span>
          ))}
        </div>
        <div className="font-sb-display text-[1.125rem] font-semibold tracking-[-0.01em]">{t(titleKey)}</div>
      </div>

      <div className="relative hidden max-w-[26.25rem] flex-1 md:block">
        <Ico name="search" size={16} className="absolute left-[0.6875rem] top-1/2 -translate-y-1/2 text-sb-fg-subtle" />
        <Input
          placeholder={t("topBar.searchPlaceholder")}
          aria-label={t("common.search")}
          className="bg-sb-surface-2 pl-9 pr-12 focus:bg-sb-surface"
        />
        <span aria-hidden="true" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-sb-border bg-sb-surface px-1.5 py-0.5 text-[0.6875rem] text-sb-fg-subtle">⌘K</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <Button variant="neutral" size="md" iconOnly aria-label={t("topBar.notifications")}>
          <Ico name="bell" size={16} />
          <span className="absolute right-[0.5625rem] top-2 size-2 rounded-full bg-sb-neg-2 shadow-[0_0_0_2px_rgb(var(--sb-surface))]" aria-hidden />
        </Button>

        <div className="relative" ref={ref}>
          {/* Visible name + balance are the accessible name (no aria-label hiding them). */}
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={open}
            className="flex items-center gap-2.5 rounded-sb-pill border border-sb-border bg-sb-surface py-1 pl-1 pr-2.5 transition-colors hover:bg-sb-surface-2"
          >
            <span className="size-[1.875rem] overflow-hidden rounded-full">
              <AccountAvatar account={account ?? undefined} size={30} />
            </span>
            <div className="hidden leading-[1.15] sm:block">
              <div className="text-[0.78125rem] font-semibold">{account ? displayName(account.name) : "—"}</div>
              <div className="text-[0.6875rem] tabular-nums text-sb-fg-muted">{formatMoney(account?.balance ?? 0)}</div>
            </div>
            <Ico name="arrD" size={14} className={cn("transition-transform", open && "rotate-180")} />
          </button>

          {open && (
            <div role="menu" aria-label={t("sidebar.switchAccount")} className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-sb-md border border-sb-border bg-sb-surface shadow-sb-3">
              <div className="border-b border-sb-border px-4 py-2.5">
                <div className="text-[0.6875rem] uppercase tracking-[0.1em] text-sb-fg-subtle">{t("sidebar.switchAccount")}</div>
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {list.length === 0 ? (
                  <div className="px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("topBar.noAccounts")}</div>
                ) : (
                  list.map((acc) => {
                    const active = account?.id === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => { onSelectAccount(acc.id); setOpen(false); }}
                        className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-sb-surface-2", active && "bg-sb-50")}
                      >
                        <AccountAvatar account={acc} size={32} square />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[0.8125rem] font-semibold">{displayName(acc.name)}</div>
                          <div className="text-[0.71875rem] tabular-nums text-sb-fg-muted">{formatMoney(acc.balance)}</div>
                        </div>
                        {active && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-sb-pos-2" />}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="border-t border-sb-border">
                <button type="button" role="menuitem" onClick={() => { setOpen(false); onOpenAccounts(); }} className="w-full px-4 py-2.5 text-left text-[0.8125rem] font-medium text-sb-info transition-colors hover:bg-sb-info-soft">
                  {t("topBar.manageAccounts")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
