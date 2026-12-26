"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { USER_ROLES } from "@boffmedia/shared/roles";
import { useBoffSession } from "@/services/useBoffSession";

import { EmptyState, Skeleton } from "../_components/ui";

/**
 * The single gate for Redacción (`/editar*`). While the session loads it shows a
 * placeholder; without a staff role it shows the no-permission screen IN PLACE
 * (no redirect) and never mounts the children, so no staff request is fired.
 * This is a UI courtesy only: the API's role guards are the real control.
 */
export default function EditarLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("furrettoday.access");
  const { hasRole, status } = useBoffSession();
  const canManageNews = hasRole([USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET]);

  if (status === "loading") {
    return (
      <div aria-busy="true" className="ft-desk py-10">
        <Skeleton className="h-[8rem] w-full" />
        <div className="mt-6 grid grid-cols-[22.5rem_minmax(0,1fr)] gap-6 ftc-1000:grid-cols-1">
          <Skeleton className="h-[24rem] w-full" />
          <Skeleton className="h-[24rem] w-full" />
        </div>
      </div>
    );
  }

  if (!canManageNews) {
    return (
      <div className="ft-desk py-16">
        <EmptyState
          title={t("deniedTitle")}
          message={t("deniedMessage")}
        />
        <p className="mt-4 text-center">
          <Link
            href="/smartrotom/furrettoday"
            className="font-ft-ui border-ft inline-flex min-h-11 items-center rounded-ft-pill border-ft-ink bg-ft-pink px-5 text-sm font-extrabold uppercase tracking-[0.06em] shadow-ft-pop-sm"
          >
            {t("backToCover")}
          </Link>
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
