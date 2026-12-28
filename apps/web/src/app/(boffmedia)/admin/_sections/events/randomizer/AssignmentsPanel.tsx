"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, LoadingState, Modal, StatusTag, Table, toast } from "@boffmedia/ui"
import { AvStateIcon } from "../../../_components/ui/av-kit"
import { ASSIGNMENT_TAG, UNKNOWN_TAG } from "../../../_components/ui/av-status"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import type { RandomizerAssignment } from "@/services/api/boffmedia/randomizer.types"

const STATUS_KEY: Record<RandomizerAssignment["status"], string> = {
  pending: "statusPending",
  claimed: "statusClaimed",
  patched: "statusPatched",
  verified: "statusVerified",
}

interface AssignmentsPanelProps {
  configId: string
}

export function AssignmentsPanel({ configId }: AssignmentsPanelProps) {
  const t = useTranslations("randomizer.eventPanel.assignments")
  const [assignments, setAssignments] = useState<RandomizerAssignment[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [loadingLogId, setLoadingLogId] = useState<number | null>(null)

  useEffect(() => {
    loadAssignments()
  }, [configId])

  const loadAssignments = async () => {
    setLoading(true)
    try {
      const res = await RandomizerService.listConfigAssignments(configId)
      setAssignments(res.success ? res.data || [] : [])
    } catch (err) {
      toast({ tone: "bad", title: t("errorLoading"), msg: String(err) })
      setAssignments([])
    } finally {
      setLoading(false)
    }
  }

  const handleViewLog = async (assignment: RandomizerAssignment) => {
    setLoadingLogId(assignment.id)
    try {
      const res = await RandomizerService.readConfigLog(configId, String(assignment.id))
      // `!= null` rather than truthy: an empty log is a real (if odd) answer,
      // and reporting it as "could not load the log" sends you looking for a
      // network problem that is not there.
      if (res.success && res.data != null) {
        setSelectedLog(res.data)
      } else {
        toast({
          tone: "bad",
          title: t("errorLoadingLog"),
          msg: res.userMessage || t("unknownError"),
        })
      }
    } catch (err) {
      toast({ tone: "bad", title: t("errorLoadingLog"), msg: String(err) })
    } finally {
      setLoadingLogId(null)
    }
  }

  if (loading && !assignments) {
    return <LoadingState size="panel" title={t("loading")} />
  }

  if ((assignments ?? []).length === 0) {
    return <Empty size="panel" title={t("empty")} description={t("emptyDesc")} icon="users" />
  }

  return (
    <>
      <Table
        dense
        foldBelow="lg"
        rowKey={(_, i) => assignments?.[i]?.id ?? i}
        columns={[
          { key: "participant", label: t("colParticipant"), width: "34%", fold: "title" },
          { key: "status", label: t("colStatus"), className: "whitespace-nowrap", fold: "status" },
          { key: "hash", label: t("colOutputHash"), fold: "meta" },
          { key: "actions", label: t("colActions"), srOnly: true, align: "right", fold: "value" },
        ]}
        rows={(assignments ?? []).map((assignment) => ({
          participant: (
            <span className="inline-flex items-center gap-2 font-semibold">
              {assignment.displayName}
              {assignment.seedSealed && <AvStateIcon icon="lock" label={t("colSealed")} />}
            </span>
          ),
          status: (
            <StatusTag {...(ASSIGNMENT_TAG[assignment.status] ?? UNKNOWN_TAG)}>
              {t(STATUS_KEY[assignment.status] ?? "statusPending")}
            </StatusTag>
          ),
          hash: assignment.outputSha512 ? (
            <code className="font-mono text-12 text-txt-muted">{assignment.outputSha512.slice(0, 16)}…</code>
          ) : (
            <span className="text-txt-dim">—</span>
          ),
          actions: (
            <Button size="sm" onClick={() => handleViewLog(assignment)} loading={loadingLogId === assignment.id}>
              {t("viewLog")}
            </Button>
          ),
        }))}
      />

      <Modal
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        size="lg"
        title={t("judgeLog")}
        footer={
          <Button onClick={() => setSelectedLog(null)}>{t("close")}</Button>
        }
      >
        {/* A spoiler log runs to thousands of lines; without a capped height the
            modal grows past the viewport and the close button goes with it. */}
        <pre className="bg-panel-2 p-4 text-12/4 max-h-[60vh] overflow-auto whitespace-pre-wrap break-words">
          {selectedLog}
        </pre>
      </Modal>
    </>
  )
}
