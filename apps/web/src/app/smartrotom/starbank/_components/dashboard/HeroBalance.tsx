"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AccountAvatar, Button, Ico, Sparkline } from "../ui";
import { fmtInt, formatMoney } from "../../_utils/format";
import { displayName } from "../../_utils/account";
import type { SBAccount } from "../../_types";

const BASE = "/smartrotom/starbank";
const HERO_BG =
  "radial-gradient(600px 280px at 100% 0%, rgba(96,165,250,.35), transparent 70%)," +
  "radial-gradient(800px 400px at -10% 110%, rgba(36,99,235,.5), transparent 60%)," +
  "linear-gradient(135deg, #0b1638, #1e3a8a 55%, #2463eb)";
const GRID_OVERLAY =
  "linear-gradient(transparent 95%, rgba(255,255,255,.18) 95%)," +
  "linear-gradient(90deg, transparent 95%, rgba(255,255,255,.12) 95%)";

export function HeroBalance({ account, series, weekDelta }: { account: SBAccount; series: number[]; weekDelta?: { amount: number; pct: number } }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const [hide, setHide] = React.useState(false);

  return (
    <div
      className="relative grid grid-cols-1 gap-7 overflow-hidden rounded-sb-xl p-6 text-white shadow-sb-brand md:grid-cols-[1.2fr_1fr] md:items-stretch md:p-7"
      style={{ background: HERO_BG }}
    >
      <span
        className="pointer-events-none absolute inset-0 opacity-35"
        aria-hidden
        style={{
          backgroundImage: GRID_OVERLAY,
          backgroundSize: "28px 28px",
          WebkitMaskImage: "radial-gradient(ellipse at 20% 30%, black 0%, transparent 70%)",
          maskImage: "radial-gradient(ellipse at 20% 30%, black 0%, transparent 70%)",
        }}
      />

      {/* Left */}
      <div className="relative flex flex-col gap-3.5">
        <div className="inline-flex self-start items-center gap-2 rounded-full border border-white/[0.18] bg-white/[0.12] py-[0.3125rem] pl-[0.3125rem] pr-[0.6875rem] text-[0.75rem] font-medium backdrop-blur-[8px]">
          <span className="size-[1.375rem] overflow-hidden rounded-full">
            <AccountAvatar account={account} size={22} />
          </span>
          <span>{t("accounts.main")} · {displayName(account.name)}</span>
        </div>

        <div className="text-[0.75rem] uppercase tracking-[0.15em] text-white/85">{t("heroBalance.availableBalance")}</div>

        <div className="inline-flex items-baseline gap-1.5 font-sb-display text-[clamp(2.5rem,6vw,4rem)] font-bold leading-none tracking-[-0.03em] tabular-nums">
          {hide ? "•••••• " : fmtInt(account.balance, locale)}
          <span className="text-[0.42em] font-semibold text-sb-300">¥</span>
          <Button
            variant="glass"
            size="sm"
            iconOnly
            onClick={() => setHide((v) => !v)}
            aria-pressed={hide}
            aria-label={hide ? t("heroBalance.showBalance") : t("heroBalance.hideBalance")}
            className="ml-3 self-center"
          >
            <Ico name={hide ? "eye" : "eyeOff"} size={18} />
          </Button>
        </div>

        {weekDelta && (
          <div className="inline-flex items-center gap-1.5 text-[0.8125rem] text-white/85">
            <span className={weekDelta.pct >= 0 ? "rounded-sb-pill bg-[#0b1638]/70 px-2 py-0.5 font-semibold text-[#6ee7b7]" : "rounded-sb-pill bg-[#0b1638]/70 px-2 py-0.5 font-semibold text-[#fca5a5]"}>
              {weekDelta.pct >= 0 ? "▲" : "▼"} {formatMoney(Math.abs(weekDelta.amount))} ({weekDelta.pct.toFixed(1)}%)
            </span>
            <span className="text-white/85">{t("heroBalance.last7days")}</span>
          </div>
        )}

        <div className="mt-1.5 flex flex-wrap gap-2.5">
          <Button variant="solid" size="md" href={`${BASE}/enviar`} className="backdrop-blur-[8px]"><Ico name="send" size={14} /> {t("common.send")}</Button>
          <Button variant="glass" size="md"><Ico name="qrcode" size={14} /> {t("heroBalance.request")}</Button>
          <Button variant="glass" size="md" href={`${BASE}/cuentas`}><Ico name="plus" size={14} /> {t("heroBalance.moveBetween")}</Button>
          <Button variant="glass" size="md" href={`${BASE}/graficas`}><Ico name="chart" size={14} /> {t("heroBalance.insights")}</Button>
        </div>
      </div>

      {/* Right — sparkline */}
      <div className="relative min-h-[10.625rem]">
        <div className="absolute inset-0 px-2 pb-2 pt-5">
          <div className="mb-1.5 flex justify-between text-[0.6875rem] text-white/85">
            <span>{t("heroBalance.movementsAgo", { count: series.length })}</span>
            <span>{t("heroBalance.today")}</span>
          </div>
          <div className="absolute inset-x-2 bottom-2 top-11 overflow-hidden rounded-xl">
            <Sparkline data={series} height={170} color="#93c5fd" fillFrom="rgba(147,197,253,0.35)" fillTo="rgba(147,197,253,0)" strokeWidth={2.5} />
          </div>
        </div>
      </div>
    </div>
  );
}
