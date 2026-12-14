"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { rotomAuthedPOSTOrThrow, userMessageFrom, rotomAuthedGETOrThrow } from "@/services/boffAPI";
import { useApiError } from "@/hooks/useApiError"
import type { SendNotificationPayload } from "@/services/api/smartrotom/notificationsService"
import type { NotificationResponseDto } from "@boffmedia/shared"
import type { RotomApp as SmartRotomApp, RotomUser as SmartRotomUser } from "@boffmedia/shared"
import type { Lock } from "../../_utils/locks"
import { useLockText, useShell } from "../shell/ShellContext"

/**
 * Every write answers through the Boletín shell's one-line flash (`useShell().flash`), so these hooks
 * only run inside the shell. Jugadores, Apps de jugador and Notificaciones predate the Gobierno API and still talk
 * to the original SmartRotom endpoints directly — there is no /gobierno endpoint for the
 * player/app/notification catalog.
 */
export const adminKeys = {
  users: ["admin", "users"] as const,
  apps: ["admin", "apps"] as const,
  playerApps: (uuid: string) => ["admin", "apps", "player", uuid] as const,
}

export const useAdminUsers = () =>
  useQuery({
    queryKey: adminKeys.users,
    queryFn: () => rotomAuthedGETOrThrow<SmartRotomUser[]>("/users"),
  })

export const useAdminApps = () =>
  useQuery({
    queryKey: adminKeys.apps,
    queryFn: () => rotomAuthedGETOrThrow<SmartRotomApp[]>("/apps"),
  })

// The uuid goes in the BODY, not just the query key: `/apps/player*` takes the
// owner from the session unless the body names one, so without it every read and
// write here landed on the admin's own dock while the screen showed the selected
// player's name. Naming another player is admin-only server-side.
export const useAdminPlayerApps = (uuid: string | null) =>
  useQuery({
    queryKey: adminKeys.playerApps(uuid ?? ""),
    queryFn: () => rotomAuthedPOSTOrThrow<SmartRotomApp[]>("/apps/player", { uuid }),
    enabled: !!uuid,
  })

export const useAdminAddApp = () => {
  const t = useTranslations("boletin.admin.flash")
  const { flash } = useShell()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ uuid, id }: { uuid: string; id: number }) =>
      rotomAuthedPOSTOrThrow("/apps/player/add", { id, uuid }),
    onSuccess: (_d, { uuid }) => {
      qc.invalidateQueries({ queryKey: adminKeys.playerApps(uuid) })
      flash(t("appAdded"))
    },
    onError: (e: unknown) => flash(userMessageFrom(e, t("appAddFailed"))),
  })
}

export const useAdminRemoveApp = () => {
  const t = useTranslations("boletin.admin.flash")
  const { flash } = useShell()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ uuid, id }: { uuid: string; id: number }) =>
      rotomAuthedPOSTOrThrow("/apps/player/remove", { id, uuid }),
    onSuccess: (_d, { uuid }) => {
      qc.invalidateQueries({ queryKey: adminKeys.playerApps(uuid) })
      flash(t("appRemoved"))
    },
    onError: (e: unknown) => flash(userMessageFrom(e, t("appRemoveFailed"))),
  })
}

export const useSendNotification = () => {
  const t = useTranslations("boletin.admin.flash")
  const { flash } = useShell()
  return useMutation({
    mutationFn: (payload: SendNotificationPayload) =>
      rotomAuthedPOSTOrThrow<NotificationResponseDto>("/notifications/send", payload),
    onSuccess: () => flash(t("notifSent")),
    onError: (e: unknown) => flash(userMessageFrom(e, t("notifFailed"))),
  })
}

/**
 * Move a player to a taxi stop. A moderation action, not a trip: no fare, no ledger row, and it
 * never shows up in the player's passport. The API audits it and whispers the player.
 *
 * `rotomAuthedPOSTOrThrow`, not `rotomPOSTOrThrow`: the route is role-gated behind
 * JwtAuthGuard + RolesGuard, and the plain helper sends no Bearer.
 */
export const useAdminTeleport = () => {
  const t = useTranslations("boletin.admin.flash")
  const { flash } = useShell()
  const apiError = useApiError()
  return useMutation({
    mutationFn: (payload: { uuid: string; stopId: string; reason?: string }) =>
      rotomAuthedPOSTOrThrow<void>("/taxi/admin/teleport", payload),
    onSuccess: () => flash(t("teleported")),
    onError: (e: unknown) => flash(apiError(e, t("teleportFailed"))),
  })
}

/**
 * The sentence printed beside an Administración control that the shell has locked. An admin without a
 * linked Minecraft account is not asked to «hacer trámites»: the server needs that account to act, so
 * it says so.
 */
export const useAdminLockText = (): ((lock: Lock) => string | null) => {
  const t = useTranslations("boletin.admin.locks")
  const lockText = useLockText()
  return (lock) => (lock.reason === "identity" ? t("needsAccount") : lockText(lock))
}

/** The lock for an Administración action that does not need the admin's own Minecraft account: only the connection can switch it off. */
export const adminOfflineLock = (offline: boolean): Lock => (offline ? { off: true, reason: "offline", why: null } : { off: false, reason: null, why: null })

export type { SmartRotomApp, SmartRotomUser }
