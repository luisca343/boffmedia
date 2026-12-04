"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button, ErrorState } from "@boffmedia/ui";
import { FloatingBackground } from "./_components/layout/FloatingBackground";
import { reportBoundaryError } from "@/lib/sentry";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const t = useTranslations("common");

  useEffect(() => {
    console.error(error);
    reportBoundaryError(error, { boundary: "boffmedia", digest: error.digest });
  }, [error]);

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-base">
      <FloatingBackground hue={30} />

      <div className="relative z-10 w-full max-w-2xl px-4">
        <ErrorState title={t("error.title")} lead={t("error.body")} onRetry={reset} className="pb-8">
          <Button variant="ghost" icon="home" href="/">
            {t("error.home")}
          </Button>
        </ErrorState>

        <dl className="mx-auto mb-6 grid max-w-md gap-3 border border-line bg-panel/80 p-4 text-left backdrop-blur-sm">
          <div>
            <dt className="font-mono text-11 uppercase tracking-caps text-txt-muted">{t("error.messageLabel")}</dt>
            <dd className="mt-1 break-words font-mono text-13 leading-relaxed text-txt">
              {error.message || t("error.unknown")}
            </dd>
          </div>
          {error.digest && (
            <div>
              <dt className="font-mono text-11 uppercase tracking-caps text-txt-muted">{t("error.trackingId")}</dt>
              <dd className="mt-1 select-all font-mono text-12 text-txt">{error.digest}</dd>
            </div>
          )}
        </dl>

        <p className="text-center text-12 text-txt-muted">
          {t("error.helpText")}{" "}
          <a
            href="https://discord.com/invite/R7MEDDSM5C"
            className="text-accent-bright underline underline-offset-2 hover:text-txt focus-ring"
          >
            {t("error.discordLink")}
          </a>
        </p>
      </div>
    </div>
  );
}
