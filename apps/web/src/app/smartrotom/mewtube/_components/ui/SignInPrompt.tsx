"use client"

import { useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useMediaIdentity, type MediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { Button } from "./Button"
import { StatePanel } from "./StatePanel"

type PromptKind = Exclude<MediaIdentity["kind"], "player">

/** Back to this screen after signing in. */
function useCallbackUrl(): string {
  const pathname = usePathname()
  return typeof window === "undefined" ? pathname : `${pathname}${window.location.search}`
}

/**
 * What a visitor without a player is told when a library control needs one
 * (follow, save, account history). Signed out: sign in with the Boffmedia
 * account. Account without a player: a plain sentence saying so, with no
 * action that could not help.
 */
export function SignInPrompt({ kind, compact, className }: { kind: PromptKind; compact?: boolean; className?: string }) {
  const t = useTranslations("mewtube.library")
  const callbackUrl = useCallbackUrl()
  return (
    <StatePanel
      kind="unavailable"
      compact={compact}
      className={className}
      title={kind === "signed-out" ? t("signInTitle") : t("playerOnlyTitle")}
      body={kind === "signed-out" ? t("signInBody") : t("playerOnlyBody")}
      actions={
        kind === "signed-out" ? (
          <Button variant="accent" onClick={() => void signIn("boffmedia", { callbackUrl })}>
            {t("signIn")}
          </Button>
        ) : undefined
      }
    />
  )
}

/** The same prompt in a dialog, for a control that was pressed without a player. */
export function SignInDialog({ open, kind, onClose }: { open: boolean; kind: PromptKind; onClose: () => void }) {
  const t = useTranslations("mewtube.library")
  if (!open) return null
  return (
    <ModalShell
      onClose={onClose}
      label={kind === "signed-out" ? t("signInTitle") : t("playerOnlyTitle")}
      scope="mtb-app"
      scrimClassName="z-50 grid place-items-center bg-black/60 p-4"
      className="w-full max-w-[460px] rounded-mtb-2xl font-mtb text-mtb-ink"
    >
      <SignInPrompt kind={kind} compact />
      <div className="mt-2 flex justify-end">
        <Button variant="quiet" onClick={onClose}>
          {t("notNow")}
        </Button>
      </div>
    </ModalShell>
  )
}

/**
 * Gate for a control that needs a player. `run(action)` runs the action for a
 * player and opens the sign-in dialog for anyone else; render `dialog` once
 * next to the control.
 */
export function useSignInGate(): { run: (action: () => void) => void; dialog: ReactNode; isPlayer: boolean } {
  const { kind } = useMediaIdentity()
  const [open, setOpen] = useState(false)
  return {
    isPlayer: kind === "player",
    run: (action) => (kind === "player" ? action() : setOpen(true)),
    dialog: kind === "player" ? null : <SignInDialog open={open} kind={kind} onClose={() => setOpen(false)} />,
  }
}
