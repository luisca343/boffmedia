"use client";
import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card, Chip, Money } from "../ui";
import type { MarketItem } from "../../_utils/market";

const ORDERS_BUY = "/smartrotom/wigglypop/compras";

/**
 * The player's open Wigglypop orders: what they paid that sits in escrow (compras) and what
 * they still have to deliver or be paid for (ventas). The note says where the money is.
 */
export function Mercado({ items, sellerHref }: { items: readonly MarketItem[]; sellerHref: string }) {
  const t = useTranslations("starbank");
  if (items.length === 0) return null;
  return (
    <section id="sb-mercado" aria-label={t("mercado.title")} className="flex min-w-0 scroll-mt-4 flex-col gap-3">
      <h2 className="m-0 font-sb-display text-[1.0625rem] font-bold text-sb-fg">{t("mercado.title")}</h2>
      <Card>
        {items.map((it) => (
          <div key={it.key} className="flex items-start justify-between gap-3 border-b border-sb-border px-4 py-3 last:border-b-0">
            <div className="min-w-0">
              <b className="block truncate text-[0.875rem] text-sb-fg">
                {it.title}
                {it.more > 0 && <span className="font-medium text-sb-fg-muted"> · {t("mercado.more", { count: it.more })}</span>}
              </b>
              <span className="block text-[0.78125rem] text-sb-fg-muted">
                {it.role === "compra" ? t("mercado.buy") : t("mercado.sell")}
                {it.counterparty ? ` · ${t("mercado.with", { name: it.counterparty })}` : ""}
              </span>
              <Link href={it.role === "compra" ? ORDERS_BUY : sellerHref} className="text-[0.78125rem] font-semibold text-sb-acc hover:underline">
                {t("mercado.order", { code: it.code })}
              </Link>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
              <Money value={it.amount} className="text-[0.9375rem] font-extrabold text-sb-fg" />
              <Chip variant={it.state === "ventaPorEntregar" ? "warn" : "neutral"} className="h-auto whitespace-normal py-0.5 text-left">{t(`mercado.state.${it.state}`)}</Chip>
            </div>
          </div>
        ))}
        <p className="m-0 px-4 pb-4 pt-2 text-[0.78125rem] text-sb-fg-muted">{t("mercado.note")}</p>
      </Card>
    </section>
  );
}
