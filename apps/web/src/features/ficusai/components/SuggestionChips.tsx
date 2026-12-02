"use client";
import { useTranslations } from "next-intl";
import { ArrowRight, MapPin, Shield, Swords, type IconGlyph } from "@boffmedia/ui";
import { cn } from "@/lib/utils";

// Each card is a query Profesor Ficus already answers (spawns, learnsets, typing).
const SUGGESTIONS: { key: "where" | "moves" | "type"; icon: IconGlyph }[] = [
  { key: "where", icon: MapPin },
  { key: "moves", icon: Swords },
  { key: "type", icon: Shield },
];

export default function SuggestionChips({ onPick, disabled }: { onPick: (text: string) => void; disabled?: boolean }) {
  const t = useTranslations("smartrotom.ficus");
  return (
    <div className="w-full max-w-md">
      <p className="mb-2.5 text-sm text-sr-txt-muted">{t("suggestions.title")}</p>
      <ul className="flex flex-col gap-2">
        {SUGGESTIONS.map(({ key, icon: Icon }) => (
          <li key={key}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(t(`suggestions.${key}`))}
              className={cn(
                "group flex w-full items-center gap-3 border border-sr-line bg-sr-panel py-2.5 pl-2.5 pr-4 text-left",
                "cut cut-edge-slant [--cut:10px] [--cut-line:var(--sr-line)]",
                "transition-colors hover:border-sr-accent-line hover:bg-sr-panel-2 hover:[--cut-line:var(--sr-accent-line)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent disabled:pointer-events-none disabled:opacity-45",
              )}
            >
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center bg-sr-bg text-sr-txt-muted transition-colors group-hover:text-sr-accent">
                <Icon size={18} />
              </span>
              <span className="flex-1 font-display text-base font-semibold leading-tight text-sr-txt">
                {t(`suggestions.${key}`)}
              </span>
              <ArrowRight size={16} aria-hidden className="text-sr-txt-dim transition-transform group-hover:translate-x-0.5 group-hover:text-sr-accent" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
