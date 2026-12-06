"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, Empty, Icon, LoadingState, Modal, Spinner, Table, toast } from "@boffmedia/ui"
import { AvPanel } from "../../../_components/ui/av-kit"
import { RANDOMLOCKE_STATUS, statusBadge } from "@/components/boffmedia/ui/events/status-map"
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
    return (
      <AvPanel>
        <LoadingState size="panel" title={t("loading")} />
      </AvPanel>
    )
  }

  if ((assignments ?? []).length === 0) {
    return <Empty size="panel" title={t("empty")} description={t("emptyDesc")} icon="users" />
  }

  return (
    <>
      <AvPanel>
        <Table
          dense
          rowKey={(_, i) => assignments?.[i]?.id ?? i}
          columns={[
            { key: "participant", label: t("colParticipant"), fold: "title" },
            { key: "status", label: t("colStatus"), fold: "status" },
            { key: "sealed", label: t("colSealed"), fold: "meta" },
            { key: "hash", label: t("colOutputHash"), fold: "meta" },
            { key: "actions", label: t("colActions"), fold: "value" },
          ]}
          rows={(assignments ?? []).map((assignment) => ({
            participant: <span className="font-medium">{assignment.displayName}</span>,
            status: (
              <Badge {...statusBadge(RANDOMLOCKE_STATUS[assignment.status])}>
                {assignment.status === "verified" && <Icon name="check" size={12} aria-hidden />}
                {t(STATUS_KEY[assignment.status] ?? "statusPending")}
              </Badge>
            ),
            sealed: assignment.seedSealed ? (
              <Icon name="lock" size={16} className="text-txt-muted" />
            ) : (
              <span className="text-txt-dim text-12/4">—</span>
            ),
            hash: assignment.outputSha512 ? (
              <code className="text-12/4 bg-panel-2 px-2 py-1 rounded">
                {assignment.outputSha512.slice(0, 16)}…
              </code>
            ) : (
              <span className="text-txt-dim text-12/4">—</span>
            ),
            actions: (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleViewLog(assignment)}
                disabled={loadingLogId === assignment.id}
              >
                {loadingLogId === assignment.id ? (
                  <Spinner size={14} />
                ) : (
                  <Icon name="message" size={14} />
                )}
                {t("viewLog")}
              </Button>
            ),
          }))}
        />
      </AvPanel>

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
