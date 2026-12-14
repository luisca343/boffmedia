"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { reportBoundaryError } from "@/lib/sentry"

/**
 * In-app crash fallback (audit P5). A per-app `error.tsx` keeps the app's
 * layout — and with it the scope root — mounted, so only the app body is
 * replaced: the app crashed, the phone is fine. Deliberately unskinned:
 * everything rides on inherited color and typography from the scope root,
 * so it reads native inside any per-app design system without importing one.
 */
export function AppErrorFallback({
  appName,
  error,
  reset,
}: {
  appName: string
  error: Error
  reset: () => void
}) {
  const t = useTranslations("smartrotom.appError")

  // Error boundaries swallow the exception; without this the crash is invisible in the console.
  useEffect(() => {
    console.error(error)
    reportBoundaryError(error, {
      boundary: `smartrotom/${appName}`,
      digest: (error as Error & { digest?: string }).digest,
    })
  }, [error, appName])

  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 px-6 text-center text-current">
            <h2 className="text-xl font-semibold">{t("crashed")}</h2>
      <p className="max-w-sm text-sm opacity-70">{t("body", { app: appName })}</p>
      {error.message && (
        <details className="max-w-sm text-xs opacity-60">
          <summary className="cursor-pointer select-none">{t("details")}</summary>
          <p className="mt-2 break-words font-mono">{error.message}</p>
        </details>
      )}
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 items-center rounded-md border border-current px-4 text-sm hover:opacity-80"
        >
          {t("retry")}
        </button>
        <Link href="/smartrotom" className="inline-flex min-h-11 items-center px-2 text-sm opacity-70 hover:opacity-100">
          {t("backToMenu")}
        </Link>
      </div>
    </div>
  )
}
