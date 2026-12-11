import type { IconName } from "../_components/ui/icons";
import type { SBTransaction } from "../_types";

export type CategoryId =
  | "league" | "shop" | "heal" | "transfer" | "reward" | "fee" | "subscription" | "other"
  | "market" | "fine";

export interface Category {
  id: CategoryId;
  /** Spanish fallback label — the showcase renders it without next-intl. Screens use `labelKey`. */
  label: string;
  /** Key inside the `starbank` namespace. */
  labelKey: string;
  icon: IconName;
  /** Raw hex — for SVG fills/strokes (data-driven, not expressible as a utility). */
  hex: string;
  /** Literal Tailwind class strings (kept static so JIT can see them). `text` is the
   *  per-theme label ink (readable on the 10% tint); `hex` stays the raw fill colour. */
  text: string;
  soft: string;
  dotBg: string;
}

export const CATEGORIES: Record<CategoryId, Category> = {
  league:       { id: "league",       label: "Liga",           labelKey: "categories.league",       icon: "trophy",  hex: "#2463eb", text: "text-sb-league-ink",       soft: "bg-sb-league/10",       dotBg: "bg-sb-league" },
  shop:         { id: "shop",         label: "Tienda",         labelKey: "categories.shop",         icon: "bag",     hex: "#06b6d4", text: "text-sb-shop-ink",         soft: "bg-sb-shop/10",         dotBg: "bg-sb-shop" },
  heal:         { id: "heal",         label: "Centro Pokémon", labelKey: "categories.heal",         icon: "heart",   hex: "#ec4899", text: "text-sb-heal-ink",         soft: "bg-sb-heal/10",         dotBg: "bg-sb-heal" },
  transfer:     { id: "transfer",     label: "Transferencia",  labelKey: "categories.transfer",     icon: "arrows",  hex: "#8b5cf6", text: "text-sb-transfer-ink",     soft: "bg-sb-transfer/10",     dotBg: "bg-sb-transfer" },
  reward:       { id: "reward",       label: "Recompensa",     labelKey: "categories.reward",       icon: "gift",    hex: "#10b981", text: "text-sb-reward-ink",       soft: "bg-sb-reward/10",       dotBg: "bg-sb-reward" },
  fee:          { id: "fee",          label: "Comisión",       labelKey: "categories.fee",          icon: "receipt", hex: "#94a3b8", text: "text-sb-fee-ink",          soft: "bg-sb-fee/10",          dotBg: "bg-sb-fee" },
  subscription: { id: "subscription", label: "Suscripción",    labelKey: "categories.subscription", icon: "cal",     hex: "#f59e0b", text: "text-sb-subscription-ink", soft: "bg-sb-subscription/10", dotBg: "bg-sb-subscription" },
  other:        { id: "other",        label: "Otros",          labelKey: "categories.other",        icon: "receipt", hex: "#64748b", text: "text-sb-other-ink",        soft: "bg-sb-other/10",        dotBg: "bg-sb-other" },
  // Wigglypop orders and auctions. Meaning colours (info / neg), so they stay readable in both themes.
  market:       { id: "market",       label: "Mercado",        labelKey: "categories.market",       icon: "bag",     hex: "#3b82f6", text: "text-sb-info",             soft: "bg-sb-info/10",         dotBg: "bg-sb-info" },
  fine:         { id: "fine",         label: "Multa",          labelKey: "categories.fine",         icon: "receipt", hex: "#dc2626", text: "text-sb-neg",              soft: "bg-sb-neg/10",          dotBg: "bg-sb-neg" },
};

/** The ledger's own TransactionType wins over any wording of the reason. */
const BY_TYPE: Record<string, CategoryId> = {
  TRANSFERENCIA: "transfer",
  DEPOSITO: "transfer",
  RETIRO: "transfer",
  COMPRA: "shop",
  VENTA: "shop",
  PREMIO: "reward",
  RECOMPENSA: "reward",
  DERROTA_ENTRENADOR: "reward",
  MULTA: "fine",
  TASA: "fee",
  SUBASTA: "market",
  MERCADO: "market",
  VENTA_P2P: "market",
  AJUSTE: "other",
};

const RULES: Array<[CategoryId, RegExp]> = [
  ["subscription", /suscrip|mensual|anual|pc\+/i],
  ["reward",       /premio|recompensa|salario|victoria|misi[oó]n|bonus/i],
  ["heal",         /curaci[oó]n|curar|cura |centro|revivir|pok[eé]mon center/i],
  ["shop",         /tienda|ball|bola|ultra|caja|booster|repelente|caramelo|\btm\d|compra|pok[eé]bola/i],
  ["league",       /liga|gimnasio|\bgym\b|frontier|pase|cuota|torneo/i],
  ["fee",          /comisi[oó]n|\bfee\b/i],
  ["transfer",     /transferencia|reembolso|apuesta|venta|mover|env[ií]o/i],
];

/** Category of a movement: ledger type first, then the reason wording, then "other"
 *  so the chip pattern always renders. */
export function resolveCategory(tx: Pick<SBTransaction, "reason"> & { type?: string }): Category {
  const byType = tx?.type ? BY_TYPE[tx.type] : undefined;
  if (byType) return CATEGORIES[byType];
  const reason = tx?.reason ?? "";
  for (const [id, re] of RULES) {
    if (re.test(reason)) return CATEGORIES[id];
  }
  return CATEGORIES.other;
}
