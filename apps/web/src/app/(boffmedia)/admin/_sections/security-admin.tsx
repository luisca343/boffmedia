"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  ErrorState,
  Field,
  Icon,
  type IconName,
  Input,
  LoadingState,
  TONE_STYLE,
  toast,
  type Tone,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import {
  TwoFactorService,
  type TwoFactorStatus,
} from "@/services/api/boffmedia/twoFactorService"
import { AvFrame } from "../_components/ui/av-frame"

const HEADING = "font-display font-bold not-italic normal-case leading-tight text-txt"

/** One fact about the account: what it is, and what it means for you. */
function Fact({ icon, tone = "neutral", title, children }: {
  icon: IconName
  tone?: Tone
  title: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <li className="flex items-center gap-3.5 border-b border-solid border-line py-3 last:border-b-0">
      <Icon name={icon} size={20} aria-hidden className={cn("shrink-0", TONE_STYLE[tone].fg)} />
      <span className="min-w-0 font-body">
        <span className="block text-15 font-semibold leading-snug text-txt">{title}</span>
        <span className={cn("block text-13 leading-snug", tone === "warn" ? TONE_STYLE.warn.ink : "text-txt-muted")}>
          {children}
        </span>
      </span>
    </li>
  )
}

/**
 * The account's own security state, inside the console the account already
 * lives in.
 *
 * There is no "enable" button and no "disable" button on purpose. Enrolment is
 * MANDATORY for an admin and happens at sign-in — `/auth/login` never mints a
 * session for an admin account without it — so by the time this page renders,
 * the factor exists. What is genuinely useful here is the one thing sign-in
 * cannot offer: printing a fresh set of backup codes when the old ones have been
 * spent or lost.
 */
export function SecurityAdmin() {
  const t = useTranslations("admin.twoFactor")
  const [status, setStatus] = React.useState<TwoFactorStatus | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [code, setCode] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [freshCodes, setFreshCodes] = React.useState<string[] | null>(null)

  const reload = React.useCallback(async () => {
    const res = await TwoFactorService.status()
    if (res.success && res.data) setStatus(res.data)
    setFailed(!res.success)
  }, [])

  React.useEffect(() => {
    void reload()
  }, [reload])

  const regenerate = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await TwoFactorService.regenerateBackupCodes({ code: code.trim() })
      if (!res.success || !res.data) {
        setError(res.userMessage ?? t("invalidCode"))
        return
      }
      // Shown once. Regenerating invalidated every previous code, so an admin
      // who navigates away without copying these has to regenerate again.
      setFreshCodes(res.data.backup_codes)
      setCode("")
      toast({ tone: "ok", title: t("codesRegenerated") })
      await reload()
    } finally {
      setBusy(false)
    }
  }

  const left = status?.backup_codes_remaining ?? 0
  const low = Boolean(status?.enrolled) && left <= 2

  return (
    <AvFrame title={t("sectionTitle")} meta={<span>{t("sectionDesc")}</span>}>
      {!status ? (
        failed ? (
          <ErrorState size="panel" title={t("loadFailed")} onRetry={() => void reload()} />
        ) : (
          <LoadingState size="panel" />
        )
      ) : (
        <div className="max-w-[50.25rem] pt-1">
          <h3 className={cn(HEADING, "border-b border-solid border-line pb-2.5 text-22")}>{t("twoStep")}</h3>
          <ul className="m-0 list-none p-0">
            {status.enrolled ? (
              <Fact icon="shieldCheck" tone="ok" title={t("enrolled")}>{t("enrolledLead")}</Fact>
            ) : (
              <Fact icon="alert" tone={status.required ? "warn" : "neutral"} title={t("notEnrolled")}>
                {t(status.required ? "notEnrolledWarning" : "notEnrolledLead")}
              </Fact>
            )}
            {status.required && <Fact icon="lock" title={t("required")}>{t("requiredLead")}</Fact>}
            {status.enrolled && (
              <Fact icon="key" tone={low ? "warn" : "neutral"} title={t("backupCodes", { count: left })}>
                {t(low ? "lowBackupCodes" : "backupCodesLead")}
              </Fact>
            )}
          </ul>

          <section className="mt-6 border border-solid border-line bg-panel px-[1.375rem] py-5 max-md:px-4">
            <h3 className={cn(HEADING, "text-22")}>{t("regenerateTitle")}</h3>
            <p className="mt-1.5 max-w-[74ch] font-body text-14 leading-normal text-txt-muted">
              {left > 0 ? t("regenerateLead", { count: left }) : t("regenerateLeadNone")}
            </p>
            <form onSubmit={regenerate} className="mt-4 flex flex-wrap items-start gap-3">
              <Field label={t("codeLabel")} error={error ?? undefined} className="w-[11.875rem]">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  className="font-mono tracking-spread"
                />
              </Field>
              <Button
                type="submit"
                variant="pri"
                icon="refresh"
                className="mt-[1.125rem]"
                disabled={busy || !status.enrolled || code.trim().length !== 6}
              >
                {t("regenerateSubmit")}
              </Button>
            </form>

            {freshCodes && (
              <div className="mt-5">
                <Banner tone="warn" title={t("codesTitle")}>{t("codesLead")}</Banner>
                <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 font-mono text-15 text-txt sm:grid-cols-5">
                  {freshCodes.map((c) => (
                    <li key={c} className="border border-solid border-line-2 bg-base px-3 py-2 text-center">
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </AvFrame>
  )
}
