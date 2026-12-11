import { intlLocale } from "@boffmedia/ui/locale";

export { formatMoney } from "@boffmedia/ui/format";

/** Plain integer with the viewer's locale grouping, no currency (for the hero split ¥). */
export function fmtInt(n: number, locale?: string | null): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(Math.round(n || 0));
}

/** Signed money: "+ 1.234 ¥" / "− 1.234 ¥". Amounts in our data are positive;
 *  pass a signed number or use `sign` to force the prefix. */
export function fmtSigned(n: number, locale?: string | null): string {
  const abs = Math.abs(n);
  const prefix = n < 0 ? "− " : "+ ";
  return prefix + fmtInt(abs, locale) + " ¥";
}

/** A typed amount ("1.234,56") → whole ¥. es-ES writes "." for thousands and "," for
 *  decimals, so both are normalised before Number() ever sees the string. */
export function parseAmount(input: string): number {
  const normalised = input.replace(/\./g, "").replace(",", ".");
  return Math.round(Number(normalised) || 0);
}

function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

export function fmtDate(iso: string | Date, mode: "short" | "long" | "rel" = "short", locale?: string | null): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const tag = intlLocale(locale);
  if (mode === "rel") {
    const diff = Math.floor((Date.now() - d.getTime()) / 86_400_000);
    if (diff >= 0 && diff < 7) {
      const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto", style: "narrow" });
      return capitalize(rtf.format(-diff, "day"));
    }
    return d.toLocaleDateString(tag, { day: "numeric", month: "short" });
  }
  return d.toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    year: mode === "long" ? "numeric" : undefined,
  });
}

export function fmtTime(iso: string | Date, locale?: string | null): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit" });
}

// ─────────────────────────────────────────────────────────────────────────────
// «Cartera» money. ₽ is the Pokédollar symbol the design uses; the platform-wide
// `formatMoney` (¥) stays for the screens that still call it.
// ─────────────────────────────────────────────────────────────────────────────

/** Shown instead of any amount while "Ocultar saldos" is on. */
export const MASKED_MONEY = "••••• ₽";

const THIN = "\u202f"; // narrow no-break space: groups thousands without a line break
const MINUS = "\u2212";

/** Whole number with a thin-space thousands separator, always (also from 4 digits). */
export function fmtGrouped(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0);
  const digits = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  return (v < 0 ? MINUS : "") + digits;
}

/** "12 480 ₽", or the mask when balances are hidden. */
export function fmtMoney(n: number, hidden = false): string {
  return hidden ? MASKED_MONEY : `${fmtGrouped(n)}\u00a0₽`;
}

/** "+ 12 480 ₽" / "− 12 480 ₽" (zero has no sign); masked when hidden. */
export function fmtMoneySigned(n: number, hidden = false): string {
  if (hidden) return MASKED_MONEY;
  if (n === 0) return fmtMoney(0);
  return `${n < 0 ? MINUS : "+"}\u00a0${fmtGrouped(Math.abs(n))}\u00a0₽`;
}

export type DayLabel = { kind: "today" } | { kind: "yesterday" } | { kind: "date"; text: string };

/** "Hoy" / "Ayer" / "mié 3 dic" — the caller translates today/yesterday. */
export function dayLabel(date: string | Date, now: number = Date.now(), locale?: string | null): DayLabel {
  const d = new Date(date);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(new Date(now)) - start(d)) / 86_400_000);
  if (diff === 0) return { kind: "today" };
  if (diff === 1) return { kind: "yesterday" };
  return { kind: "date", text: d.toLocaleDateString(intlLocale(locale), { weekday: "short", day: "numeric", month: "short" }) };
}

/** "hace 2 h" / "2 h ago": how long ago, at the coarsest sensible unit. */
export function fmtAgo(iso: string | Date, now: number = Date.now(), locale?: string | null): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "";
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: "always", style: "narrow" });
  const mins = Math.max(0, Math.round((now - t) / 60_000));
  if (mins < 60) return rtf.format(-Math.max(1, mins), "minute");
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}
