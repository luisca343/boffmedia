"use client"

import { useTranslations } from "next-intl"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { Tag } from "../_components/ui"
import { CabinaSection } from "./_components/CabinaSection"
import { CuentaSection } from "./_components/CuentaSection"

export default function AjustesPage() {
  const t = useTranslations("arcade")
  const username = useRotomUsername() ?? undefined

  return (
    <div className="mx-auto max-w-[64rem]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="font-ar-display text-[28px] font-normal leading-none text-ar-ink arq-699:text-[22px]">
          {t("ajustes.title")}
        </h1>
        {/* La identidad real es el usuario de SmartRotom de la sesion. */}
        <Tag variant="cyan" size="md">
          SmartRotom{username ? ` · ${username}` : ""}
        </Tag>
      </div>

      <div className="grid gap-4 arw-1100:grid-cols-2">
        <CabinaSection />
        <CuentaSection />
      </div>
    </div>
  )
}
