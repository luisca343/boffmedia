"use client"

import { useTranslations } from "next-intl"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { Panel, Tag } from "../_components/ui"
import { CabinaSection } from "./_components/CabinaSection"
import { CuentaSection } from "./_components/CuentaSection"

export default function AjustesPage() {
  const t = useTranslations("arcade")
  const username = useRotomUsername() ?? undefined

  return (
    <>
      <Panel tone="deep" tight className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="ar-chrom font-ar-display text-[1.25rem] leading-none text-ar-ink min-[1100px]:text-[1.5rem]">
            {t("ajustes.title")}
          </h1>
          {/* La identidad real es el usuario de SmartRotom de la sesión. */}
          <Tag variant="cyan" size="md">
            SmartRotom{username ? ` · ${username}` : ""}
          </Tag>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <CabinaSection />
        <CuentaSection />
      </div>
    </>
  )
}
