"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { useTranslations } from "next-intl"
import {
  Button,
  ConfirmDialog,
  Empty,
  Field,
  Input,
  LoadingState,
  Select,
  StatusTag,
  Table,
  Textarea,
  toast,
} from "@boffmedia/ui"
import type { DesktopReleaseEntity } from "@/services/api/boffmedia/desktopReleasesService"

import {
  DesktopReleasesService,
  type DesktopTarget,
} from "@/services/api/boffmedia/desktopReleasesService"
import { AV_FORM, AvFormActions, AvFrame, AvSidePanel, AvToolbar } from "../_components/ui/av-frame"
import { AvAction, AvAlert, AvCell, AvMoreMenu, AvProgressBar, AvRowActions, formatAdminDate } from "../_components/ui/av-kit"
import { AvFilePick, formatBytes } from "../_components/ui/av-file-pick"
import { RELEASE_TAG, type ReleaseState } from "../_components/ui/av-status"
import { useStepUp } from "../_components/hooks/useStepUp"

const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

const TARGETS: { value: DesktopTarget; labelKey: string }[] = [
  { value: "windows-x86_64", labelKey: "windows" },
  { value: "linux-x86_64", labelKey: "linux" },
  { value: "darwin-x86_64", labelKey: "macIntel" },
  { value: "darwin-aarch64", labelKey: "macApple" },
]

function releaseState(release: DesktopReleaseEntity): ReleaseState {
  if (!release.published) return "draft"
  if (release.paused) return "paused"
  return release.rolloutPercent < 100 ? "rolling" : "published"
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : ""
}

export function DesktopReleasesAdmin() {
  const t = useTranslations("admin.releases")
  // Uploading and publishing both change what runs on someone else's machine,
  // so both ask for a fresh code rather than riding the admin session alone.
  const { requestStepUp, stepUpDialog } = useStepUp()
  const [rows, setRows] = useState<DesktopReleaseEntity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState("")
  const [target, setTarget] = useState<DesktopTarget>("windows-x86_64")
  const [notes, setNotes] = useState("")
  const [artifact, setArtifact] = useState<File | null>(null)
  const [signatureFile, setSignatureFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmPublish, setConfirmPublish] = useState<DesktopReleaseEntity | null>(null)
  const [panel, setPanel] = useState<"upload" | number | null>(null)
  const [platform, setPlatform] = useState("all")
  const [status, setStatus] = useState("all")
  const [editingRollout, setEditingRollout] = useState<string>("")
  const [rolloutLoading, setRolloutLoading] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await DesktopReleasesService.list()
      if (!response.success) {
        setError(response.userMessage ?? t("loadFailed"))
        return
      }
      setRows(response.data ?? [])
    } catch {
      setError(t("loadFailed"))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void reload()
  }, [reload])

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cleanVersion = version.trim()

    if (!VERSION_RE.test(cleanVersion)) {
      toast({ tone: "bad", title: t("uploadFailed"), msg: t("versionInvalid") })
      return
    }
    if (!artifact || !signatureFile) {
      toast({ tone: "bad", title: t("uploadFailed"), msg: t("filesRequired") })
      return
    }

    setUploading(true)
    try {
      const signature = await signatureFile.text()
      if (!signature.trim()) {
        toast({ tone: "bad", title: t("uploadFailed"), msg: t("signatureEmpty") })
        return
      }

      const stepUpToken = await requestStepUp()
      if (!stepUpToken) return

      const response = await DesktopReleasesService.upload(
        { version: cleanVersion, target, notes },
        artifact,
        signature,
        stepUpToken,
      )
      if (!response.success || !response.data) {
        toast({ tone: "bad", title: t("uploadFailed"), msg: response.userMessage ?? t("tryAgain") })
        return
      }

      toast({ tone: "ok", title: t("uploaded"), msg: t("draftCreated") })
      setVersion("")
      setNotes("")
      setArtifact(null)
      setSignatureFile(null)
      setPanel(null)
      await reload()
    } catch {
      toast({ tone: "bad", title: t("uploadFailed"), msg: t("tryAgain") })
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmPublish = async () => {
    if (!confirmPublish) return
    setBusyId(confirmPublish.id)
    try {
      const stepUpToken = await requestStepUp()
      if (!stepUpToken) return

      const response = confirmPublish.published
        ? await DesktopReleasesService.unpublish(confirmPublish.id, stepUpToken)
        : await DesktopReleasesService.publish(confirmPublish.id, stepUpToken)
      if (!response.success) {
        toast({
          tone: "bad",
          title: confirmPublish.published ? t("unpublishFailed") : t("publishFailed"),
          msg: response.userMessage ?? t("tryAgain"),
        })
        return
      }
      toast({ tone: "ok", title: confirmPublish.published ? t("unpublished") : t("published") })
      setConfirmPublish(null)
      await reload()
    } catch {
      toast({
        tone: "bad",
        title: confirmPublish.published ? t("unpublishFailed") : t("publishFailed"),
        msg: t("tryAgain"),
      })
    } finally {
      setBusyId(null)
    }
  }

  const togglePublished = (release: DesktopReleaseEntity) => {
    setConfirmPublish(release)
  }

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash)
      toast({ tone: "ok", title: t("hashCopied") })
    } catch {
      toast({ tone: "bad", title: t("hashCopyFailed") })
    }
  }

  const handleTogglePause = async (release: DesktopReleaseEntity) => {
    setBusyId(release.id)
    try {
      const stepUpToken = await requestStepUp()
      if (!stepUpToken) {
        setBusyId(null)
        return
      }

      const response = release.paused
        ? await DesktopReleasesService.resume(release.id, stepUpToken)
        : await DesktopReleasesService.pause(release.id, stepUpToken)
      if (!response.success) {
        toast({
          tone: "bad",
          title: release.paused ? t("resumeFailed") : t("pauseFailed"),
          msg: response.userMessage ?? t("tryAgain"),
        })
        return
      }
      toast({ tone: "ok", title: release.paused ? t("resumed") : t("paused") })
      await reload()
    } catch {
      toast({
        tone: "bad",
        title: release.paused ? t("resumeFailed") : t("pauseFailed"),
        msg: t("tryAgain"),
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleRolloutChange = async (release: DesktopReleaseEntity) => {
    const percent = Number.parseInt(editingRollout, 10)
    if (Number.isNaN(percent) || percent < 0 || percent > 100) {
      toast({ tone: "bad", title: t("rolloutFailed"), msg: t("rolloutInvalid") })
      return
    }

    setRolloutLoading(true)
    try {
      const stepUpToken = await requestStepUp()
      if (!stepUpToken) {
        setRolloutLoading(false)
        return
      }

      const response = await DesktopReleasesService.setRollout(release.id, percent, stepUpToken)
      if (!response.success) {
        toast({
          tone: "bad",
          title: t("rolloutFailed"),
          msg: response.userMessage ?? t("tryAgain"),
        })
        return
      }
      toast({ tone: "ok", title: t("rolloutUpdated") })
      setPanel(null)
      setEditingRollout("")
      await reload()
    } catch {
      toast({ tone: "bad", title: t("rolloutFailed"), msg: t("tryAgain") })
    } finally {
      setRolloutLoading(false)
    }
  }

  const openRollout = (release: DesktopReleaseEntity) => {
    setEditingRollout(String(release.rolloutPercent))
    setPanel(release.id)
  }

  const targetLabel = (target: string) => {
    const known = TARGETS.find((option) => option.value === target)
    return known ? t(`targets.${known.labelKey}`) : target
  }

  const rowActions = (release: DesktopReleaseEntity) => {
    const pauseLabel = release.paused ? t("resume") : t("pause")
    const pauseIcon = release.paused ? "play" : "pause"
    return (
      <AvRowActions>
        {release.published ? (
          <AvAction
            name={pauseIcon}
            aria-label={pauseLabel}
            disabled={busyId === release.id}
            onClick={() => void handleTogglePause(release)}
          />
        ) : (
          <Button size="sm" className="mr-1.5" loading={busyId === release.id} onClick={() => togglePublished(release)}>
            {t("publish")}
          </Button>
        )}
        <AvMoreMenu
          items={[
            { label: t("changeRollout"), icon: "sliders", onSelect: () => openRollout(release) },
            { label: t("copyHash"), icon: "copy", onSelect: () => void copyHash(release.artifactSha512) },
            release.published
              ? { label: t("unpublish"), icon: "x", danger: true, onSelect: () => togglePublished(release) }
              : { label: pauseLabel, icon: pauseIcon, onSelect: () => void handleTogglePause(release) },
          ]}
        />
      </AvRowActions>
    )
  }

  const visible = useMemo(
    () =>
      rows.filter(
        (release) =>
          (platform === "all" || release.target === platform) && (status === "all" || releaseState(release) === status),
      ),
    [rows, platform, status],
  )

  const latest = rows
    .filter((release) => release.published)
    .reduce<DesktopReleaseEntity | null>(
      (best, release) => (!best || asText(release.publishedAt) > asText(best.publishedAt) ? release : best),
      null,
    )
  const drafts = rows.filter((release) => !release.published).length
  const selected = rows.find((release) => release.id === panel) ?? null

  return (
    <>
      {stepUpDialog}
      <AvFrame
        title={t("title")}
        meta={
          <>
            {latest && <span>{t("latest", { version: latest.version })}</span>}
            {drafts > 0 && (
              <StatusTag icon="edit" tone="warn">
                {t("draftCount", { count: drafts })}
              </StatusTag>
            )}
            <StatusTag icon="shield">{t("stepUpNote")}</StatusTag>
          </>
        }
        actions={
          <>
            <AvAction name="refresh" aria-label={t("refresh")} onClick={() => void reload()} disabled={loading} />
            <Button variant={panel === null ? "pri" : "default"} icon="upload" onClick={() => setPanel("upload")}>
              {t("uploadTitle")}
            </Button>
          </>
        }
        side={
          <>
            <AvSidePanel
              open={panel === "upload"}
              onClose={() => setPanel(null)}
              title={t("uploadTitle")}
              description={t("securityLead")}
            >
              <form className={AV_FORM} onSubmit={(event) => void upload(event)}>
                <Field label={t("version")} hint={t("versionHint")}>
                  <Input
                    value={version}
                    onChange={(event) => setVersion(event.target.value)}
                    placeholder="0.0.2"
                    autoComplete="off"
                    disabled={uploading}
                  />
                </Field>
                <Select
                  label={t("target")}
                  value={target}
                  onChange={(value) => setTarget(value as DesktopTarget)}
                  disabled={uploading}
                  options={TARGETS.map((option) => ({ value: option.value, label: t(`targets.${option.labelKey}`) }))}
                />
                <AvFilePick
                  label={t("artifact")}
                  hint=".msi, .exe, .zip, .tar.gz"
                  accept=".msi,.exe,.zip,.tar.gz,.AppImage.tar.gz,.app.tar.gz"
                  icon="cube"
                  file={artifact}
                  disabled={uploading}
                  onChange={setArtifact}
                />
                <AvFilePick
                  label={t("signature")}
                  hint=".sig, .txt"
                  accept=".sig,.txt"
                  icon="shield"
                  file={signatureFile}
                  disabled={uploading}
                  onChange={setSignatureFile}
                />
                <Field label={t("notes")} hint={t("notesHint")}>
                  <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} disabled={uploading} />
                </Field>
                <AvFormActions submitLabel={t("upload")} submitting={uploading} onCancel={() => setPanel(null)} />
              </form>
            </AvSidePanel>

            <AvSidePanel
              key={selected?.id}
              open={selected !== null}
              onClose={() => setPanel(null)}
              title={selected ? `${selected.version} · ${targetLabel(selected.target)}` : ""}
            >
              {selected && (
                <form
                  className={AV_FORM}
                  onSubmit={(event) => {
                    event.preventDefault()
                    void handleRolloutChange(selected)
                  }}
                >
                  <Field label={t("rolloutPercent")} hint={t("rolloutHint")}>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={editingRollout}
                      onChange={(event) => setEditingRollout(event.target.value)}
                      disabled={rolloutLoading}
                    />
                  </Field>
                  <dl className="grid gap-3 font-body text-14 text-txt">
                    <div>
                      <dt className="text-13 text-txt-muted">{t("colArtifact")}</dt>
                      <dd className="break-all">{selected.artifactName}</dd>
                    </div>
                    <div>
                      <dt className="text-13 text-txt-muted">SHA-512</dt>
                      <dd className="break-all font-mono text-12 text-txt-muted">{selected.artifactSha512}</dd>
                    </div>
                  </dl>
                  <AvFormActions submitLabel={t("apply")} submitting={rolloutLoading} onCancel={() => setPanel(null)} />
                </form>
              )}
            </AvSidePanel>
          </>
        }
      >
        <AvToolbar>
          <Select
            aria-label={t("target")}
            className="w-auto max-w-full"
            value={platform}
            onChange={setPlatform}
            options={[
              { value: "all", label: t("allTargets") },
              ...TARGETS.map((option) => ({ value: option.value, label: t(`targets.${option.labelKey}`) })),
            ]}
          />
          <Select
            aria-label={t("colStatus")}
            className="w-auto max-w-full"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: t("allStates") },
              ...(Object.keys(RELEASE_TAG) as ReleaseState[]).map((state) => ({ value: state, label: t(`state.${state}`) })),
            ]}
          />
        </AvToolbar>

        {error ? (
          <AvAlert tone="bad" title={t("loadFailed")}>
            {error}
          </AvAlert>
        ) : loading && rows.length === 0 ? (
          <LoadingState size="panel" />
        ) : visible.length === 0 ? (
          <Empty
            size="panel"
            icon="download"
            title={rows.length === 0 ? t("emptyTitle") : t("noMatchTitle")}
            description={rows.length === 0 ? t("emptyLead") : t("noMatchLead")}
          />
        ) : (
          <Table
            dense
            foldBelow="lg"
            rowKey={(row) => String(row.id)}
            isCurrent={(row) => selected !== null && row.id === String(selected.id)}
            columns={[
              { key: "version", label: t("version"), className: "whitespace-nowrap font-semibold tabular-nums", fold: "meta" },
              { key: "artifact", label: t("colArtifact"), width: "36%", className: "max-w-0", fold: "title" },
              { key: "status", label: t("colStatus"), className: "whitespace-nowrap", fold: "status" },
              { key: "rollout", label: t("colRollout"), className: "whitespace-nowrap", fold: "meta" },
              // The side panel takes the room of the least useful column.
              ...(panel === null
                ? [{ key: "date", label: t("colPublished"), className: "whitespace-nowrap", fold: "hide" as const }]
                : []),
              { key: "actions", label: t("colActions"), srOnly: true, align: "right", fold: "value" },
            ]}
            rows={visible.map((release) => {
              const state = releaseState(release)
              const publishedAt = asText(release.publishedAt)
              return {
                id: String(release.id),
                version: release.version,
                artifact: (
                  <AvCell
                    icon={release.target.startsWith("linux") ? "code" : "monitor"}
                    title={targetLabel(release.target)}
                    sub={`${formatBytes(release.sizeBytes)} · ${release.artifactSha512.slice(0, 12)}…`}
                  />
                ),
                status: <StatusTag {...RELEASE_TAG[state]}>{t(`state.${state}`)}</StatusTag>,
                rollout: release.published ? (
                  <span className="inline-flex items-center gap-2.5">
                    <AvProgressBar
                      className="w-16"
                      value={release.rolloutPercent}
                      tone={release.paused ? "warn" : release.rolloutPercent === 100 ? "ok" : "accent"}
                    />
                    <span className="tabular-nums">{release.rolloutPercent} %</span>
                  </span>
                ) : (
                  <span className="text-txt-muted">{t("notPublished")}</span>
                ),
                date: publishedAt ? formatAdminDate(publishedAt) : "",
                actions: rowActions(release),
              }
            })}
          />
        )}
      </AvFrame>

      <ConfirmDialog
        open={confirmPublish !== null}
        title={confirmPublish?.published ? t("confirmUnpublish") : t("confirmPublish")}
        body={confirmPublish ? t(confirmPublish.published ? "confirmUnpublishLead" : "confirmPublishLead", { version: confirmPublish.version }) : ""}
        tone={confirmPublish?.published ? "bad" : "warn"}
        onClose={() => setConfirmPublish(null)}
        onConfirm={() => void handleConfirmPublish()}
      />
    </>
  )
}
