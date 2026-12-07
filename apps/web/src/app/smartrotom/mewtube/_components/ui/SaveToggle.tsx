"use client"

import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { useSavedState, useToggleSaved, type SavedKind } from "../../_hooks/queries"
import { Button } from "./Button"
import { CheckIcon, ClockIcon, HeartIcon } from "./icons"
import { useSignInGate } from "./SignInPrompt"

/**
 * "Ver más tarde" and "Me gusta" (D-48): an icon and the word, `aria-pressed`,
 * no count (our like is Boffmedia's own and nobody counts it). The change is
 * optimistic; each one raises the toast with "Deshacer", which sends the
 * inverse write. Without a player the press opens the sign-in dialog.
 */
export function SaveToggle({ videoId, kind, className }: { videoId: string; kind: SavedKind; className?: string }) {
  const t = useTranslations("mewtube.library")
  const errorText = useApiError()
  const gate = useSignInGate()
  const state = useSavedState(videoId)
  const toggle = useToggleSaved(kind)

  const on = state.data?.[kind] ?? false

  const change = (next: boolean, withUndo: boolean) => {
    toggle.mutate(
      { videoId, on: next },
      {
        onSuccess: () => {
          if (!withUndo) return
          showToast({
            message: kind === "later" ? t(next ? "laterOn" : "laterOff") : t(next ? "likedOn" : "likedOff"),
            action: { label: t("undo"), run: () => change(!next, false) },
          })
        },
        onError: (error) => showToast({ message: errorText(error, t("saveError")) }),
      },
    )
  }

  const icon =
    kind === "later" ? (
      on ? <CheckIcon size={16} /> : <ClockIcon size={16} />
    ) : (
      <HeartIcon size={16} filled={on} />
    )

  return (
    <>
      <Button
        variant={on ? "on" : "outline"}
        aria-pressed={on}
        onClick={() => gate.run(() => change(!on, true))}
        className={className}
      >
        {icon}
        {t(kind === "later" ? "later" : "liked")}
      </Button>
      {gate.dialog}
    </>
  )
}
