"use client"

import { useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useMediaIdentity, type MediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { Button } from "./Button"
import { Panel } from "./Panel"
import { cx } from "./cx"

type PromptKind = Exclude<MediaIdentity["kind"], "player">

/**
 * What a visitor without a player is told when a library control needs one
 * (follow, account history). Signed out: sign in with the Boffmedia account.
 * Account without a player: a plain sentence, with no action that could not
 * help. Drawn as a Panel in the pending tone.
 */
export function SignInPrompt({ kind, className }: { kind: PromptKind; className?: string }) {
  const t = useTranslations("mewtwitch.library")
  const pathname = usePathname()
  const callbackUrl = typeof window === "undefined" ? pathname : `${pathname}${window.location.search}`
  return (
    <Panel as="section" tone="pending" className={cx("flex flex-col items-start gap-3 p-5", className)}>
      <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">
        {kind === "signed-out" ? t("signInTitle") : t("playerOnlyTitle")}
      </h2>
      <p className="m-0 max-w-[560px] font-mtw text-mtw-body text-mtw-ink-2">
        {kind === "signed-out" ? t("signInBody") : t("playerOnlyBody")}
      </p>
      {kind === "signed-out" && (
        <Button variant="primary" onClick={() => void signIn("boffmedia", { callbackUrl })}>
          {t("signIn")}
        </Button>
      )}
    </Panel>
  )
}

/** The same prompt in a dialog, for a control pressed without a player. */
export function SignInDialog({ open, kind, onClose }: { open: boolean; kind: PromptKind; onClose: () => void }) {
  const t = useTranslations("mewtwitch.library")
  if (!open) return null
  return (
    <ModalShell
      onClose={onClose}
      label={kind === "signed-out" ? t("signInTitle") : t("playerOnlyTitle")}
      scope="mtw-app"
      scrimClassName="z-50 grid place-items-center bg-black/60 p-4"
      className="w-full max-w-[460px] font-mtw text-mtw-ink"
    >
      <SignInPrompt kind={kind} />
      <div className="mt-2 flex justify-end">
        <Button variant="outline" onClick={onClose}>
          {t("notNow")}
        </Button>
      </div>
    </ModalShell>
  )
}

/** `run(action)` runs the action for a player and opens the sign-in dialog for anyone else; render `dialog` once. */
export function useSignInGate(): { run: (action: () => void) => void; dialog: ReactNode; isPlayer: boolean } {
  const { kind } = useMediaIdentity()
  const [open, setOpen] = useState(false)
  return {
    isPlayer: kind === "player",
    run: (action) => (kind === "player" ? action() : setOpen(true)),
    dialog: kind === "player" ? null : <SignInDialog open={open} kind={kind} onClose={() => setOpen(false)} />,
  }
}
