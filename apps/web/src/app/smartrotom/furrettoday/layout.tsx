import type { ReactNode } from "react";
import { CatalogScope } from "@/i18n/CatalogScope";

import { AppQueryProvider as FurretQueryProvider } from "@/components/smartrotom/behavior/QueryProvider";
import { FurretHeader } from "./_components/FurretHeader";
import { FurretFooter } from "./_components/FurretFooter";
import { ToastHost } from "./_components/ui";

/**
 * The `ft-*` scope root. Light-only by design — the warm
 * newsprint paper IS the product — so unlike Starbank/ChatApp/Notas there is no
 * `data-theme` here and the app does not read `useRotomMode()`; Pokédex, Arcade
 * and Misiones do the same. The dark "ink" cover is a section, not a theme.
 */
export default function FurretTodayLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CatalogScope prefix="/smartrotom/furrettoday">
      <FurretQueryProvider>
        <div className="ft-app ft-cq font-ft ft-scroll min-h-full overflow-auto text-ft-ink">
          <FurretHeader />
          <main>{children}</main>
          <FurretFooter />
          <ToastHost />
        </div>
      </FurretQueryProvider>
    </CatalogScope>
  );
}
