"use client";

import { useTranslations } from "next-intl";

import { Button } from "../../_components/ui";

/**
 * The inline failure row every Redacción save uses: an `alert` with the reason
 * and «Reintentar», shown where the action was, never as a toast. The edits stay
 * in the form, so retrying is one press. Shared by the article editor and the
 * weekly poll card (its second use).
 */
export function SaveFailureRow({
  reason,
  onRetry,
  busy = false,
  className,
}: {
  reason: string;
  onRetry: () => void;
  busy?: boolean;
  className?: string;
}) {
  const t = useTranslations("furrettoday.editor");
  return (
    <div
      role="alert"
      className={[
        "flex flex-wrap items-center gap-3 rounded-ft-md border-2 border-ft-bad bg-ft-pink-soft px-3.5 py-2.5",
        className ?? "",
      ].join(" ")}
    >
      <p className="min-w-0 flex-1 text-sm font-bold leading-snug text-ft-bad">
        {t("failedPrefix")} {reason}
      </p>
      <Button variant="bad" size="sm" onClick={onRetry} disabled={busy}>
        {t("retry")}
      </Button>
    </div>
  );
}
