"use client"

import type { ComponentType } from "react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./ui"
import { IdlePane } from "./IdlePane"
import { ThreadPane } from "./ThreadPane"
import { ProfileView } from "./ProfileView"
import { FollowListPane } from "./FollowListPane"
import { Composer } from "./Composer"
import { DisplayPanel } from "./DisplayPanel"
import { EditProfilePane } from "./EditProfilePane"
import { ReportPane } from "./ReportPane"
import { usePane } from "../_hooks/usePane"
import { useComposeStore } from "../_stores/composeStore"
import type { Overlay } from "../_stores/paneStore"

/**
 * Overlays: the panes that have no URL (the composer, Pantalla, the profile editor, Denunciar),
 * each a title and a body drawn INSIDE the pane. The composer's title says whether it is
 * a reply. `paneHosts` tells the shell whether the pane (and its scrim) is open for one.
 */
type T = ReturnType<typeof useTranslations<"rooker">>
const OVERLAYS: Record<Overlay, { title: (t: T, replying: boolean) => string; View: ComponentType }> = {
  compose: { title: (t, replying) => (replying ? t("compose.dialogTitle.reply") : t("compose.dialogTitle.new")), View: Composer },
  pantalla: { title: (t) => t("display.title"), View: DisplayPanel },
  editar: { title: (t) => t("editProfile.title"), View: EditProfilePane },
  denuncia: { title: (t) => t("report.title"), View: ReportPane },
}

export const paneHosts = (overlay: Overlay | null): boolean => overlay !== null && overlay in OVERLAYS

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-9 w-9 flex-none place-items-center rounded-rk text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg rkq-phone:h-11 rkq-phone:w-11"
    >
      {children}
    </button>
  )
}

/**
 * The reading pane: what is open beside the column. Header (Volver when there is
 * somewhere to go back to, Cerrar), then the overlay if one is open, else the URL pane
 * (a thread, a profile or a follow list), else the idle pane.
 *
 * Wide it is the third grid column; at `rkq-sheet` it is a 520px sheet that slides over
 * the column from the right (the idle pane is simply not drawn there); on a phone it is
 * the whole screen. It is its own `rk-pane` size container.
 */
export function ReadingPane() {
  const t = useTranslations("rooker")
  const { pane, overlay, canBack, back, close } = usePane()
  // Explorar already carries Tendencias and A quién seguir in its own column: nothing idle repeats them.
  const onExplorar = usePathname().startsWith("/smartrotom/rooker/buscar")
  const replying = useComposeStore((s) => s.replyTo !== null)
  const hosted = paneHosts(overlay) ? OVERLAYS[overlay as Overlay] : undefined
  const idle = !pane && !hosted

  let title = t("idle.title")
  let body: React.ReactNode = onExplorar ? null : <IdlePane />
  if (hosted) {
    title = hosted.title(t, replying)
    body = <hosted.View />
  } else if (pane?.kind === "thread") {
    title = t("post.title")
    body = <ThreadPane id={pane.id} />
  } else if (pane?.kind === "profile") {
    title = t("profile.title")
    body = <ProfileView key={pane.handle} handle={pane.handle} variant="pane" />
  } else if (pane?.kind === "list") {
    title = t("followList.title", { handle: pane.handle })
    body = <FollowListPane key={`${pane.handle}:${pane.tab}`} handle={pane.handle} tab={pane.tab} />
  }

  return (
    <aside
      aria-label={title}
      className={cn(
        "rk-pane relative flex min-h-0 min-w-0 flex-col bg-rk-panel",
        "rkq-sheet:absolute rkq-sheet:inset-y-0 rkq-sheet:right-0 rkq-sheet:z-40 rkq-sheet:w-[min(520px,calc(100%-56px))]",
        "rkq-sheet:border-l rkq-sheet:border-rk-line-strong rkq-sheet:shadow-[-18px_0_44px_rgb(0_0_0/.45)]",
        "rkq-sheet:animate-[rk-in_.2s_cubic-bezier(.2,1,.3,1)] motion-reduce:rkq-sheet:animate-none",
        "rkq-phone:w-full rkq-phone:border-l-0 rkq-phone:shadow-none",
        idle && "rkq-sheet:hidden",
      )}
    >
      <div className="flex min-h-[3.375rem] flex-none items-center gap-1.5 border-b border-rk-line pl-rk-x pr-2.5 rkq-sheet:min-h-[2.875rem]">
        {canBack && (
          <IconBtn label={t("pane.back")} onClick={back}>
            <Icon name="back" size={20} />
          </IconBtn>
        )}
        <h2
          className={cn(
            "min-w-0 flex-1 truncate font-rk-display text-[1.125rem] font-extrabold leading-tight text-rk-fg",
            idle && onExplorar && "sr-only",
          )}
        >
          {title}
        </h2>
        {!idle && (
          <IconBtn label={t("pane.close")} onClick={close}>
            <Icon name="close" size={20} />
          </IconBtn>
        )}
      </div>
      <div className="rk-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full max-w-[45rem]">{body}</div>
      </div>
    </aside>
  )
}
