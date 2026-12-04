"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Button, Field, Icon, Input, Panel, toast } from "@boffmedia/ui"
import { useBoffSession } from "@/services/useBoffSession"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { ApiError } from "@/services/http/core"
import { useApiError } from "@/hooks/useApiError"

/**
 * Redeeming an invitation is the only way into a private event, and event
 * membership is what entitles the account to the event's pack — so this page is
 * the entry point for "I was given a code, get me the pack".
 */
export function RedeemInviteView() {
  const t = useTranslations("events.invite")
  const router = useRouter()
  const searchParams = useSearchParams()
  const { session } = useBoffSession()
  const apiError = useApiError()

  const [code, setCode] = React.useState(searchParams.get("code") ?? "")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const redeem = async () => {
    const trimmed = code.trim().toUpperCase()
    if (!trimmed) return
    setBusy(true)
    setError(null)
    try {
      const res = await EventsService.redeemEventInvite(trimmed)
      if (res.success && res.data) {
        toast.success(t("joined"))
        router.push(`/eventos/${res.data.eventId}`)
        return
      }
      // 409 = already a member: the invite has nothing to add, but the player
      // has what they came for — send them to the event, not to an error.
      if (res.statusCode === 409) {
        toast.success(t("alreadyMember"))
        const eventId = (res.data as { eventId?: number } | undefined)?.eventId
        router.push(eventId ? `/eventos/${eventId}` : "/eventos")
        return
      }
      // `res.error` is a machine code (HTTP_EXCEPTION…) — never shown. The
      // stable `code` resolves through the catalogue, then `userMessage`.
      setError(apiError(new ApiError(res), t("failed")))
    } catch {
      setError(t("failed"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="wrap pb-[5.625rem] pt-6">
      <div className="mx-auto max-w-[32.5rem]">
        <Panel title={t("title")}>
          <p className="mb-5 font-body text-15/[1.6] text-txt-muted text-pretty">{t("lead")}</p>

          {!session?.user ? (
            <Button variant="pri" icon="user" href="/entrar" className="w-full">
              {t("loginFirst")}
            </Button>
          ) : (
            <div className="grid gap-4">
              <Field label={t("codeLabel")} hint={t("codeHint")} error={error ?? undefined}>
                <Input
                  value={code}
                  placeholder={t("codePlaceholder")}
                  // Normalised as typed: the endpoint is throttled to 10/min, so a
                // pasted code with stray whitespace or lowercase used to burn
                // attempts and lock the user out for a minute.
                onChange={(e) =>
                  setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g, "").slice(0, 20))
                }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") redeem()
                  }}
                />
              </Field>
              <Button
                variant="pri"
                icon="check"
                loading={busy}
                disabled={!code.trim()}
                onClick={redeem}
                className="w-full"
              >
                {t("redeem")}
              </Button>
            </div>
          )}

          <p className="mt-5 inline-flex items-center gap-2 font-mono text-11/none uppercase tracking-caps text-txt-dim">
            <Icon name="info" size={13} /> {t("note")}
          </p>
        </Panel>
      </div>
    </main>
  )
}
