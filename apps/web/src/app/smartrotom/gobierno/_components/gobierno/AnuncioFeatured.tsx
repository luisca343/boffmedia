"use client"

import { PlayerLink } from "../seguridad/PlayerLink"
import { useTranslations } from "next-intl"
import { Badge, Button, Card, Icon } from "../ui"
import { getAnuncioKindMeta } from "./anuncioMeta"
import { fmtDateTime, townName } from "../../_utils/format"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useOfficer } from "../../_hooks/useOfficer"
import type { Anuncio } from "../../_types"

export function AnuncioFeatured({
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
    <Card dep="gold" edgeGold className="mb-4 overflow-hidden p-0">
      <div className="grid grid-cols-1 sm:[grid-template-columns:11.25rem_1fr]">
        <div
          className="grid min-h-[9.375rem] place-items-center border-b border-gt-line sm:border-b-0 sm:border-r"
          style={{
            background:
              "repeating-linear-gradient(45deg, rgb(var(--gt-paper-2)) 0 12px, rgb(var(--gt-paper-1)) 12px 24px)",
          }}
        >
          <Icon name={km.icon} size={42} className="text-gt-ink-400" />
        </div>
        <div className="p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant={km.tone} icon={km.icon}>
              {km.label}
            </Badge>
            <Badge variant="neutral" dot>
              {t("anuncios.fijado")}
            </Badge>
            <span className="ml-auto flex items-center gap-1 font-gt-mono text-[0.6875rem] text-gt-ink-400">
              <Icon name="calendar" size={11} />
              {fmtDateTime(anuncio.publishedAt, intlLocale)}
            </span>
          </div>
          <h2 className="mb-2 font-gt-display text-2xl leading-tight text-gt-ink-900">{anuncio.title}</h2>
          <p className="max-w-[40rem] text-sm leading-relaxed text-gt-ink-600">{anuncio.body}</p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5 border-t border-gt-line-soft pt-3">
            <PlayerLink
              player={anuncio.author}
              size={26}
              className="gap-2"
              nameClassName="text-xs font-normal text-gt-ink-600"
              label={t("anuncios.publica", { username: anuncio.author.username })}
            />
            {anuncio.town && (
              <Badge variant="neutral" icon="mapPin">
                {townName(anuncio.town)}
              </Badge>
            )}
            {canManage && (
              <div className="ml-auto flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={onEdit}>
                  {t("anuncios.editar")}
                </Button>
                <Button variant="ghost" size="sm" icon="trash" onClick={onDelete} disabled={deleting} aria-label={t("anuncios.retirar")} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
