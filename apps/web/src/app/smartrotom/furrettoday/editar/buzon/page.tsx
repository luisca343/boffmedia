"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Chip } from "../../_components/ui";
import { useBuzonPending, useIssue } from "../../_hooks/queries";
import { NewsroomHeader } from "../_components/NewsroomHeader";
import { CartasTab } from "./_components/CartasTab";
import { FotosTab } from "./_components/FotosTab";

type Tab = "fotos" | "cartas";

/**
 * Redacción › Buzón: what readers sent for the latest issue, one tab per kind
 * (each with its own pending count and its own empty state). The role gate is
 * `../layout.tsx`.
 */
export default function EditarBuzonPage() {
  const t = useTranslations("furrettoday.buzon");
  const th = useTranslations("furrettoday.newsroomHeader");
  const { data: issue } = useIssue("latest");
  const pending = useBuzonPending();
  const [tab, setTab] = useState<Tab>("fotos");

  return (
    <div>
      <NewsroomHeader zone="buzon" trailing={issue ? th("issueCounts", { issue: issue.issue }) : ""} />

      <main className="ft-wrap pb-12 pt-4">
        <div role="group" aria-label={t("tabsLabel")} className="mb-4 flex flex-wrap gap-2">
          <Chip active={tab === "fotos"} onClick={() => setTab("fotos")}>
            {t("tabFotos", { count: pending.fotos })}
          </Chip>
          <Chip active={tab === "cartas"} onClick={() => setTab("cartas")}>
            {t("tabCartas", { count: pending.cartas })}
          </Chip>
        </div>
        {tab === "fotos" ? <FotosTab /> : <CartasTab />}
      </main>
    </div>
  );
}
