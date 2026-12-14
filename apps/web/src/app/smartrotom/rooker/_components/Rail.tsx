"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, Button, Icon, RookerMark, type IconName } from "./ui"
import { useMe, useRookerUuid, useUnreadBadge } from "../_hooks/queries"
import { signInHere } from "../_hooks/useRequireSignIn"
import { useComposeStore } from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"

const ROOT = "/smartrotom/rooker"

/** Nido is exact; the other columns own their sub-paths. */
const isOn = (pathname: string, href: string) => (href === ROOT ? pathname === ROOT : pathname.startsWith(href))

/** The unread badge on the bell: the server's count of unread Rooker rows, capped at 99+. */
export function UnreadBadge({ className }: { className?: string }) {
  const t = useTranslations("rooker")
  const { count } = useUnreadBadge()
  if (!count) return null
  const label = count > 99 ? "99+" : String(count)
  return (
    <span
      aria-label={t("nav.unread", { count })}
      className={cn(
        "grid h-[1.375rem] min-w-[1.375rem] place-items-center rounded-full bg-rk-bad px-1.5 text-[0.75rem] font-bold leading-none text-white",
        className,
      )}
    >
      {label}
    </span>
  )
}

interface RailLink {
  key: string
  href: string
  icon: IconName
  label: string
}

/**
 * The left rail: the logo once, the four columns, Pantalla, Trinar and the reader's own
 * chip. Wide it carries labels; at `rkq-mid` it folds to a 72px icon strip (labels hide,
 * the unread badge moves onto the glyph); at `rkq-sheet` it tightens to 56px; at
 * `rkq-phone` it is gone and the TabBar takes over.
 *
 * The active column is a filled accent block in Plumaje and just heavier type in
 * Clásico, as in the design.
 */
export function Rail() {
  const t = useTranslations("rooker")
  const pathname = usePathname()
  const uuid = useRookerUuid()
  const username = useRotomUsername()
  const { data: me } = useMe()
  const openOverlay = usePaneStore((s) => s.openOverlay)
  const startNew = useComposeStore((s) => s.startNew)

  const links: RailLink[] = [
    { key: "nido", href: ROOT, icon: "home", label: t("nav.nido") },
    { key: "explorar", href: `${ROOT}/buscar`, icon: "compass", label: t("nav.explorar") },
    { key: "avisos", href: `${ROOT}/notificaciones`, icon: "bell", label: t("nav.notificaciones") },
    { key: "guardados", href: `${ROOT}/guardados`, icon: "bookmark", label: t("nav.guardados") },
  ]

  const myHref = me?.handle ? `${ROOT}/${me.handle}` : null
  const meUser = me
    ? { uuid: me.uuid, username: me.username, partnerPokemonId: me.partnerPokemonId }
    : uuid
      ? { uuid, username: username ?? "", partnerPokemonId: null }
      : null

  const item =
    "relative flex h-[2.875rem] w-full items-center gap-[0.8125rem] rounded-rk px-3 text-[0.96875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-elevated " +
    "rkq-mid:w-12 rkq-mid:justify-center rkq-mid:px-0 rkq-sheet:h-10"
  const itemOn =
    "bg-rk-accent font-bold text-rk-accent-fg hover:bg-rk-accent [.rk-app[data-style='clasico']_&]:bg-transparent [.rk-app[data-style='clasico']_&]:font-extrabold [.rk-app[data-style='clasico']_&]:text-rk-fg [.rk-app[data-style='clasico']_&]:hover:bg-rk-elevated"

  return (
    <nav
      aria-label={t("nav.rail")}
      className={cn(
        "rk-rail flex min-h-0 flex-col gap-1 overflow-y-auto border-r border-rk-line px-3 py-3.5",
        "rkq-mid:items-center rkq-mid:px-2.5 rkq-mid:py-3",
        "rkq-sheet:gap-0.5 rkq-sheet:px-1 rkq-sheet:py-2",
        "rkq-phone:hidden",
      )}
    >
      <Link
        href={ROOT}
        aria-label={t("shell.homeAriaLabel")}
        className={cn(
          "mb-2 flex h-11 items-center gap-2.5 rounded-rk px-2.5 text-rk-accent-ink",
          "rkq-mid:w-12 rkq-mid:justify-center rkq-mid:px-0 rkq-sheet:mb-0.5 rkq-sheet:h-9",
        )}
      >
        <RookerMark size={32} />
        <b className="font-rk-display text-[1.4375rem] font-extrabold leading-none tracking-[-.01em] text-rk-fg rkq-mid:hidden">
          Rooker
        </b>
      </Link>

      {links.map((l) => {
        const on = isOn(pathname, l.href)
        return (
          <Link
            key={l.key}
            href={l.href}
            aria-label={l.label}
            aria-current={on ? "page" : undefined}
            className={cn(item, on && itemOn)}
          >
            <Icon name={l.icon} size={20} fill={false} stroke={on ? 2.3 : 1.9} />
            <span className="rkq-mid:hidden">{l.label}</span>
            {l.key === "avisos" && uuid && (
              <UnreadBadge className="ml-auto rkq-mid:absolute rkq-mid:right-0 rkq-mid:top-0.5 rkq-mid:ml-0 rkq-mid:h-[1.125rem] rkq-mid:min-w-[1.125rem] rkq-mid:px-1 rkq-mid:text-[0.6875rem]" />
            )}
          </Link>
        )
      })}

      <button
        type="button"
        onClick={() => openOverlay("pantalla")}
        aria-label={t("nav.pantalla")}
        className={item}
      >
        <Icon name="sliders" size={20} />
        <span className="rkq-mid:hidden">{t("nav.pantalla")}</span>
      </button>

      {uuid ? (
        <Button
          variant="accent"
          size="lg"
          onClick={() => {
            startNew()
            openOverlay("compose")
          }}
          aria-label={t("nav.trinar")}
          className="mt-3 w-full rkq-mid:w-12 rkq-mid:px-0 rkq-sheet:mt-1 rkq-sheet:h-10"
        >
          <Icon name="feather" size={18} />
          <span className="rkq-mid:hidden">{t("nav.trinar")}</span>
        </Button>
      ) : (
        <Button
          variant="accent"
          size="md"
          onClick={signInHere}
          aria-label={t("nav.signIn")}
          className="mt-3 w-full rkq-mid:w-12 rkq-mid:px-0 rkq-sheet:mt-1"
        >
          <Icon name="user" size={18} />
          <span className="rkq-mid:hidden">{t("nav.signIn")}</span>
        </Button>
      )}

      {meUser && myHref && (
        <Link
          href={myHref}
          aria-label={t("shell.yourProfileAriaLabel")}
          aria-current={pathname === myHref ? "page" : undefined}
          className={cn(
            "mt-auto flex w-full items-center gap-2.5 rounded-rk-card p-2 transition-colors hover:bg-rk-elevated",
            pathname === myHref && "bg-rk-elevated",
            "rkq-mid:w-auto rkq-mid:justify-center rkq-mid:p-1",
          )}
        >
          <Avatar user={meUser} size={36} className="rkq-sheet:!h-8 rkq-sheet:!w-8" />
          <span className="flex min-w-0 flex-col leading-tight rkq-mid:hidden">
            <b className="truncate font-bold text-rk-fg">{me?.displayName || me?.username}</b>
            <span className="truncate text-[0.8125rem] text-rk-fg-muted">@{me?.handle}</span>
          </span>
        </Link>
      )}
    </nav>
  )
}
