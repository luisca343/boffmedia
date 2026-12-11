import * as React from "react";
import { cn } from "@/lib/utils";
import type { Category } from "../../_utils/categories";

type Variant = "accent" | "ok" | "warn" | "bad" | "info" | "neutral" | "gold";

const VARIANT: Record<Variant, string> = {
  neutral: "bg-sb-surface-3 text-sb-fg-2 border-sb-border",
  accent: "bg-sb-acc-soft text-sb-acc border-transparent",
  gold: "bg-sb-gold-soft text-sb-goldt border-transparent",
  ok: "bg-sb-pos-soft text-sb-pos border-transparent",
  bad: "bg-sb-neg-soft text-sb-neg border-transparent",
  warn: "bg-sb-warn-soft text-sb-warn border-transparent",
  info: "bg-sb-info-soft text-sb-info border-transparent",
};

const BASE = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 font-semibold";

export function Chip({ variant = "neutral", lg = false, dot = false, className, children }: { variant?: Variant; lg?: boolean; dot?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn(BASE, lg ? "h-7 text-[0.78125rem] px-3" : "h-6 text-[0.71875rem]", VARIANT[variant], className)}>
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** Category chip — the reusable tint-at-10% pattern (table, detail, legends). */
export function CategoryChip({ category, label, className }: { category: Category; /** Localised label; falls back to the catalogue label. */ label?: string; className?: string }) {
  return (
    <span className={cn(BASE, "h-6 text-[0.71875rem] border-transparent", category.soft, category.text, className)}>
      <span className={cn("size-1.5 rounded-full", category.dotBg)} />
      {label ?? category.label}
    </span>
  );
}
