"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { USER_ROLES } from "@boffmedia/shared/roles";
import { useBoffSession } from "@/services/useBoffSession";

const BASE = "/smartrotom/furrettoday";

/**
 * The masthead bar. Sticky everywhere except Redacción (`/editar*`), where the
 * editor needs the whole height. «Redacción» shows only to staff; the role is a
 * UI hint, the API guards are the real control. At 640px of container width it
 * becomes two rows and the nav scrolls sideways instead of clipping.
 */
export function FurretHeader() {
  const t = useTranslations("furrettoday.nav");
  const pathname = usePathname() ?? "";
  const { hasRole } = useBoffSession();

  const inNewsroom = pathname.startsWith(`${BASE}/editar`);
  const isStaff = hasRole([USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET]);

  const items = [
    { href: BASE, label: t("home") },
    { href: `${BASE}/secciones`, label: t("sections") },
    { href: `${BASE}/quiosco`, label: t("kiosk") },
    ...(isStaff ? [{ href: `${BASE}/editar`, label: t("newsroom") }] : []),
  ];

  const isActive = (href: string) =>
    href === BASE ? pathname === BASE : pathname.startsWith(href);

  return (
    <header
      className={[
        "z-40 border-x-0 border-t-0 border-b-4 border-ft-yellow bg-ft-ink text-ft-paper",
        inNewsroom ? "relative" : "sticky top-0",
      ].join(" ")}
    >
      <div
        className={[
          inNewsroom ? "ft-desk" : "ft-wrap",
          "flex flex-wrap items-center gap-x-3 gap-y-1 py-1 ftc-640:px-3",
        ].join(" ")}
      >
        <Link
          href={BASE}
          aria-label={t("coverLabel")}
          className="font-ft-display inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-2xl leading-none text-ft-yellow"
        >
          FURRET<span aria-hidden="true" className="text-ft-pink">·</span>TODAY
        </Link>

        <nav
          aria-label={t("label")}
          className="ft-scroll ml-auto flex min-w-0 gap-1.5 overflow-x-auto ftc-640:order-3 ftc-640:ml-0 ftc-640:w-full"
        >
          {items.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "font-ft-ui border-ft inline-flex min-h-11 shrink-0 items-center whitespace-nowrap",
                  "rounded-ft-pill border-ft-paper px-4 text-sm font-bold",
                  active
                    ? "bg-ft-yellow text-ft-ink"
                    : "bg-transparent text-ft-paper hover:bg-ft-paper/10",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href={`${BASE}/secciones?focus=search`}
          className="font-ft-ui border-ft inline-flex min-h-11 shrink-0 items-center rounded-ft-pill border-ft-yellow bg-white px-4 text-sm font-semibold text-ft-ink ftc-640:ml-auto"
        >
          {t("search")}
        </Link>
      </div>
    </header>
  );
}
