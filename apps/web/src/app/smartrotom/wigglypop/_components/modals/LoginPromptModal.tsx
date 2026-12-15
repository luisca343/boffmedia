"use client"

import { create } from "zustand"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { Button, Modal, ModalHead } from "../ui"

/**
 * The «inicia sesión» prompt. Every action that needs a player (Vender, Comprar, Seguir,
 * Tratos) calls `useLoginPrompt().ask()` when signed out instead of failing or hiding
 * the control: the control is always there, the dialog says why it did nothing.
 * `LoginPromptHost` (mounted once in the shell) renders it.
 */
interface LoginPromptState {
  open: boolean
  ask: () => void
  close: () => void
}

export const useLoginPrompt = create<LoginPromptState>((set) => ({
  open: false,
  ask: () => set({ open: true }),
  close: () => set({ open: false }),
}))

export function LoginPromptModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations("wigglypop")
  return (
    <Modal onClose={onClose} label={t("login.title")} className="max-w-[26rem]">
      <ModalHead title={t("login.title")} onClose={onClose} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4">
        <p className="font-wp text-[0.875rem] font-medium leading-relaxed text-wp-ink-2">
          {t("login.body")}
        </p>
        <div className="flex gap-2">
          <Button variant="neutral" className="flex-1" onClick={onClose}>
            {t("login.notNow")}
          </Button>
          <Button
            variant="accent"
            className="flex-1"
            onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}
          >
            {t("login.signIn")}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function LoginPromptHost() {
  const open = useLoginPrompt((s) => s.open)
  const close = useLoginPrompt((s) => s.close)
  return open ? <LoginPromptModal onClose={close} /> : null
}
