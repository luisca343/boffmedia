"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, LoadingState, Modal, Table, toast } from "@boffmedia/ui"
import { AvFrame } from "../../../_components/ui/av-frame"
import { AvAction, AvCell, AvRowActions } from "../../../_components/ui/av-kit"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import { RomUploadModal } from "./RomUploadModal"
import type { RandomizerRom } from "@/services/api/boffmedia/randomizer.types"

export function RomsView({
  frame,
  roms,
  onReload,
}: {
  /** Title and tabs of the section, shared by its three views. */
  frame: Pick<React.ComponentProps<typeof AvFrame>, "title" | "tabs">
  /** `null` while loading. */
  roms: RandomizerRom[] | null
  onReload: () => Promise<void>
}) {
  const t = useTranslations("randomizer.events")
  const [deleting, setDeleting] = useState<number | null>(null)
  const [romToDelete, setRomToDelete] = useState<RandomizerRom | null>(null)
  const [showUploadForm, setShowUploadForm] = useState(false)

  const handleDelete = async (romId: number) => {
    setRomToDelete(null)
    setDeleting(romId)
    try {
      const res = await RandomizerService.deleteRom(romId)
      if (res.success) {
        toast({ tone: "ok", title: t("romsDeleteSuccess") })
        await onReload()
      } else {
        toast({ tone: "bad", title: t("romsDeleteError"), msg: res.userMessage })
      }
    } catch (err) {
      toast({ tone: "bad", title: t("romsDeleteError"), msg: String(err) })
    } finally {
      setDeleting(null)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B"
    const k = 1024
    const sizes = ["B", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const truncateSha512 = (sha512: string): string => sha512.substring(0, 16) + "…"

  return (
    <AvFrame
      {...frame}
      meta={t("romsDesc")}
      actions={
        <Button variant="pri" icon="upload" onClick={() => setShowUploadForm(true)}>
          {t("romsUploadButton")}
        </Button>
      }
    >
      {roms === null ? (
        <LoadingState size="panel" title={t("romsLoading")} />
      ) : roms.length === 0 ? (
        <Empty size="panel" icon="cube" title={t("romsEmpty")} />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(row) => String(row.id)}
          columns={[
            { key: "rom", label: t("romsColName"), width: "46%", className: "max-w-0", fold: "title" },
            { key: "platform", label: t("romsColPlatform"), className: "whitespace-nowrap", fold: "meta" },
            { key: "size", label: t("romsColSize"), className: "whitespace-nowrap", fold: "meta" },
            { key: "uses", label: t("romsColUses"), className: "whitespace-nowrap", fold: "meta" },
            { key: "actions", label: t("delete"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={roms.map((rom) => ({
            id: String(rom.id),
            rom: <AvCell icon="cube" title={rom.name} sub={truncateSha512(rom.sha512)} />,
            platform: rom.gamePlatform.toUpperCase(),
            size: formatFileSize(rom.fileSize),
            uses: t("romsReferencedBy", { count: rom.referencedBy }),
            actions: (
              <AvRowActions>
                <AvAction
                  name="trash"
                  aria-label={t("romsDeleteTooltip")}
                  disabled={deleting === rom.id}
                  onClick={() => setRomToDelete(rom)}
                />
              </AvRowActions>
            ),
          }))}
        />
      )}

      <RomUploadModal
        open={showUploadForm}
        onClose={() => setShowUploadForm(false)}
        onUploaded={() => {
          setShowUploadForm(false)
          void onReload()
        }}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={romToDelete !== null}
        onClose={() => !deleting && setRomToDelete(null)}
        size="sm"
        title={t("romsDeleteConfirmTitle")}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setRomToDelete(null)}
              disabled={deleting !== null}
            >
              {t("cancel")}
            </Button>
            <Button
              variant="danger"
              icon="trash"
              onClick={() => romToDelete && handleDelete(romToDelete.id)}
              disabled={deleting !== null}
            >
              {t("delete")}
            </Button>
          </>
        }
      >
        <p className="text-14 leading-[1.5] text-txt-muted">
          {romToDelete && (
            <>
              {romToDelete.referencedBy > 0 ? (
                t("romsDeleteReferencedWarning", { name: romToDelete.name, count: romToDelete.referencedBy })
              ) : (
                t("romsDeleteConfirmMsg", { name: romToDelete.name })
              )}
            </>
          )}
        </p>
      </Modal>
    </AvFrame>
  )
}
