"use client"

import { PlayerLink } from "../seguridad/PlayerLink"
import { useTranslations } from "next-intl"
import { Badge, Button, Card } from "../ui"
import { getAnuncioKindMeta } from "./anuncioMeta"
import { fmtDate, townName } from "../../_utils/format"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useOfficer } from "../../_hooks/useOfficer"
import type { Anuncio } from "../../_types"

export function AnuncioCard({
  anuncio,
  onEdit,
  onDelete,
  deleting = false,
}: {
  anuncio: Anuncio
  onEdit: () => void
  onDelete: () => void
  deleting?: boolean
}) {
  const t = useTranslations("gobierno")
  const { intlLocale } = useFormat()
  const officer = useOfficer()
  const kindMeta = getAnuncioKindMeta(t)
  const km = kindMeta[anuncio.kind]
  const canManage = officer.isAdmin || officer.uuid === anuncio.author.uuid

  return (
    <Card className="p-[0.9375rem]">
      <div className="mb-2 flex items-center gap-2">
        <Badge variant={km.tone} icon={km.icon}>
          {km.label}
        </Badge>
        <span className="ml-auto font-gt-mono text-[0.6875rem] text-gt-ink-400">{fmtDate(anuncio.publishedAt, intlLocale)}</span>
      </div>
      <h3 className="mb-1.5 font-gt-display text-[1.0625rem] leading-tight text-gt-ink-900">{anuncio.title}</h3>
      <p className="line-clamp-4 text-[0.78125rem] leading-relaxed text-gt-ink-600">{anuncio.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gt-line-soft pt-2.5">
        <PlayerLink
          player={anuncio.author}
          size={22}
          className="gap-2"
          nameClassName="text-[0.71875rem] font-normal text-gt-ink-500"
        />
        {anuncio.town && (
          <span className="ml-auto font-gt-mono text-[0.6875rem] text-gt-ink-400">{townName(anuncio.town)}</span>
        )}
        {canManage && (
          <div className={`flex items-center gap-1 ${anuncio.town ? "" : "ml-auto"}`}>
            <Button variant="ghost" size="sm" onClick={onEdit}>
              {t("anuncios.editar")}
            </Button>
            <Button variant="ghost" size="sm" icon="trash" onClick={onDelete} disabled={deleting} aria-label={t("anuncios.retirar")} />
          </div>
        )}
      </div>
    </Card>
  )
}
