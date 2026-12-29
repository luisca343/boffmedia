"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import {
  Avatar,
  Button,
  ConfirmDialog,
  Empty,
  Field,
  Icon,
  Input,
  SearchInput,
  Select,
  StatusTag,
  Table,
  Toggle,
  toast,
  type MenuItem,
  type TableColumn,
} from "@boffmedia/ui"
import { AV_FORM, AvFormActions, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame"
import { AvAction, AvMoreMenu, AvRowActions, AvStateIcon } from "../../_components/ui/av-kit"
import { UsersService } from "@/services/api/boffmedia/usersService"
import {
  TournamentsService,
  type TnCompetitorApi,
  type TournamentDetailApi,
} from "@/services/api/boffmedia/tournamentsService"
import { PARTICIPANT_STATUS } from "./constants"
import { TeamsheetViewButton } from "@/app/(boffmedia)/torneos/_components/TeamsheetEditor"
import { fieldStats, isPreStart } from "./lifecycle"
import { Group } from "./parts"

interface PickUser {
  id: number
  username: string
  profilePicture?: string | null
}

/**
 * The entrant list as a working table: seed and status change in place, and
 * only an entry that is missing something says so in words.
 */
export function EntrantsPanel({
  detail,
  adding,
  onAdd,
  onChange,
}: {
  detail: TournamentDetailApi
  /** The side panel that adds entrants is open. */
  adding: boolean
  onAdd: () => void
  onChange: () => void
}) {
  const t = useTranslations("tournaments")
  const fs = fieldStats(detail)
  const pre = isPreStart(detail)
  const isLb = detail.format === "leaderboard"
  const showEntry = !isLb && pre
  const [toRemove, setToRemove] = useState<TnCompetitorApi | null>(null)
  const [removing, setRemoving] = useState(false)

  const remove = async () => {
    if (!toRemove) return
    setRemoving(true)
    const r = await TournamentsService.removeParticipant(detail.id, Number(toRemove.id))
    setRemoving(false)
    setToRemove(null)
    if (r.error) toast.error(r.error); else onChange()
  }
  const updateP = async (pid: string, body: Record<string, unknown>) => {
    const r = await TournamentsService.updateParticipant(detail.id, Number(pid), body)
    if (r.error) toast.error(r.error); else onChange()
  }
  // Readmit rather than flipping the status Select back to `active`: the
  // endpoint refuses once a bracket exists, which hand-editing silently would not.
  const readmit = async (pid: string) => {
    const r = await TournamentsService.readmit(detail.id, Number(pid))
    if (r.error) toast.error(r.error); else { toast.success(t("readmitted")); onChange() }
  }

  const columns: TableColumn[] = [
    ...(!isLb ? [{ key: "seed", label: t("colSeed"), width: "84px", fold: "meta" as const }] : []),
    { key: "who", label: t("colParticipant"), className: "max-w-0", width: "34%", fold: "title" as const },
    ...(showEntry ? [{ key: "entry", label: t("colEntry"), fold: "status" as const }] : []),
    ...(isLb
      ? [
          { key: "score", label: t("score"), width: "130px", fold: "meta" as const },
          { key: "verified", label: t("colVerified"), width: "150px", fold: "meta" as const },
        ]
      : [{ key: "status", label: t("colStatus"), width: "190px", fold: "meta" as const }]),
    { key: "actions", label: t("colActions"), align: "right" as const, srOnly: true, fold: "value" as const },
  ]

  const entry = (p: TnCompetitorApi) => {
    if (p.status !== "active") return <span className="text-txt-dim">—</span>
    const gaps = p.entryGaps ?? []
    if (gaps.length === 0) return <AvStateIcon icon="check" label={t("entryDone")} />
    return (
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {gaps.includes("check-in") && <StatusTag tone="warn" icon="clock">{t("gapCheckIn")}</StatusTag>}
        {gaps.includes("teamsheet") && <StatusTag tone="warn" icon="list">{t("gapTeamsheet")}</StatusTag>}
      </span>
    )
  }

  const rows = detail.participants.map((p) => {
    const out = p.status !== "active"
    const canReadmit = p.status === "dropped" && pre && !detail.phases?.some(ph => ph.status === "live")
    const menu: MenuItem[] = [
      ...(canReadmit ? [{ label: t("readmit"), icon: "refresh" as const, onSelect: () => void readmit(p.id) }] : []),
      { label: t("remove"), icon: "trash", danger: true, onSelect: () => setToRemove(p) },
    ]
    return {
      id: p.id,
      seed: <NumberCell value={p.seed} onCommit={(v) => updateP(p.id, { seed: v })} label={t("seedOf", { name: p.name })} className="w-14 text-center" />,
      who: (
        <span className="flex min-w-0 items-center gap-2.5 py-1.5">
          <Avatar size="sm" src={p.avatar} alt="">{p.name.slice(0, 1)}</Avatar>
          <span className={cn("truncate font-body text-14 font-semibold", out ? "text-txt-dim line-through" : "text-txt")}>{p.name}</span>
          {p.flag && <span>{p.flag}</span>}
        </span>
      ),
      entry: entry(p),
      score: <NumberCell value={p.score} onCommit={(v) => updateP(p.id, { score: v })} label={t("scoreOf", { name: p.name })} className="w-24" />,
      verified: (
        <Toggle
          checked={p.verified}
          onChange={(v) => updateP(p.id, { verified: v })}
          aria-label={t("verifiedOf", { name: p.name })}
        />
      ),
      status: (
        <Select
          size="sm"
          value={p.status}
          options={PARTICIPANT_STATUS.map((s) => ({ value: s.value, label: t(s.labelKey) }))}
          onChange={(v) => updateP(p.id, { status: v })}
          aria-label={t("statusOf", { name: p.name })}
        />
      ),
      actions: (
        <AvRowActions>
          {(p.teamsheet?.length ?? 0) > 0 && <TeamsheetViewButton sheet={p.teamsheet} name={p.name} compact />}
          <span className="flex items-center gap-0.5 max-lg:hidden">
            {canReadmit && <Button size="sm" className="mr-1.5" onClick={() => readmit(p.id)}>{t("readmit")}</Button>}
            <AvAction name="trash" aria-label={t("remove")} onClick={() => setToRemove(p)} />
          </span>
          <span className="lg:hidden">
            <AvMoreMenu items={menu} />
          </span>
        </AvRowActions>
      ),
    }
  })

  return (
    <>
      <AvToolbar>
        {/* The same numbers the overview shows, so the list and the summary can
            never disagree about who is in. */}
        <span className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1.5 font-body text-14 text-txt-muted max-md:flex-none max-md:basis-full">
          {showEntry && (
            <>
              <span>{t("enteredN", { entered: fs.entered, active: fs.active })}</span>
              {fs.missingCheckIn > 0 && <span>{t("missingCheckInN", { count: fs.missingCheckIn })}</span>}
              {fs.missingTeamsheet > 0 && <span>{t("missingTeamN", { count: fs.missingTeamsheet })}</span>}
              {fs.dropped > 0 && <span>{t("droppedN", { count: fs.dropped })}</span>}
            </>
          )}
        </span>
        {pre && <Button icon="userPlus" disabled={adding} onClick={onAdd}>{t("addEntrant")}</Button>}
      </AvToolbar>

      {rows.length === 0 ? (
        <Empty size="panel" icon="users" title={t("noEntrants")} />
      ) : (
        <Table dense foldBelow="lg" columns={columns} rows={rows} rowKey={(r) => r.id as string} />
      )}

      <ConfirmDialog
        open={toRemove !== null}
        tone="bad"
        busy={removing}
        title={t("confirmRemoveTitle", { name: toRemove?.name ?? "" })}
        body={t("confirmRemove")}
        confirmLabel={t("remove")}
        onClose={() => setToRemove(null)}
        onConfirm={() => void remove()}
      />
    </>
  )
}

/** Adds a registered user by search, or a guest by hand. It stays open: entrants come in runs. */
export function AddEntrantPanel({
  detail,
  onClose,
  onChange,
}: {
  detail: TournamentDetailApi
  onClose: () => void
  onChange: () => void
}) {
  const t = useTranslations("tournaments")
  const isLb = detail.format === "leaderboard"
  const [name, setName] = useState("")
  const [seed, setSeed] = useState<number | "">("")
  const [country, setCountry] = useState("")
  const [score, setScore] = useState<number | "">("")
  const [busy, setBusy] = useState(false)

  const [userQuery, setUserQuery] = useState("")
  const [allUsers, setAllUsers] = useState<PickUser[]>([])
  const [usersLoaded, setUsersLoaded] = useState(false)
  const [usersReady, setUsersReady] = useState(false)
  const ensureUsers = async () => {
    if (usersLoaded) return
    setUsersLoaded(true)
    const r = await UsersService.getUsers(2000)
    const list = ((r.data as { users?: PickUser[] } | undefined)?.users ?? []) as PickUser[]
    setUsersReady(true)
    setAllUsers(list.map((u) => ({ id: u.id, username: u.username, profilePicture: u.profilePicture })))
  }

  const existing = new Set(detail.participants.map((p) => p.name.toLowerCase()))
  const matches =
    userQuery.trim().length >= 1
      ? allUsers
          .filter(
            (u) =>
              u.username.toLowerCase().includes(userQuery.trim().toLowerCase()) &&
              !existing.has(u.username.toLowerCase()),
          )
          .slice(0, 8)
      : []

  const addUser = async (u: PickUser) => {
    const r = await TournamentsService.addParticipant(detail.id, { userId: u.id, name: u.username })
    if (r.error) toast.error(r.error)
    else { setUserQuery(""); toast.success(t("entrantAdded", { name: u.username })); onChange() }
  }
  const addGuest = async () => {
    if (!name.trim()) return toast.error(t("nameRequired"))
    const body: Record<string, unknown> = { name: name.trim() }
    if (seed !== "") body.seed = seed
    if (country.trim()) body.country = country.trim().toUpperCase()
    if (isLb && score !== "") body.score = score
    setBusy(true)
    const r = await TournamentsService.addParticipant(detail.id, body)
    setBusy(false)
    if (r.error) toast.error(r.error)
    else { toast.success(t("entrantAdded", { name: name.trim() })); setName(""); setSeed(""); setCountry(""); setScore(""); onChange() }
  }

  return (
    <AvSidePanel open onClose={onClose} title={t("addEntrant")}>
      <form className={AV_FORM} onSubmit={(e) => { e.preventDefault(); void addGuest() }}>
        {!isLb && (
          <Group title={t("addRegisteredUser")} className="mb-3">
            <div className="pt-4" onFocus={ensureUsers}>
              <SearchInput
                value={userQuery}
                onChange={(v) => { void ensureUsers(); setUserQuery(v) }}
                placeholder={t("searchByUsername")}
              />
              {userQuery.trim() !== "" && usersReady && matches.length === 0 && (
                <p className="pt-3 font-body text-13 text-txt-muted">{t("noUserFound")}</p>
              )}
              {matches.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => addUser(u)}
                  className="focus-inset flex w-full items-center gap-2.5 border-b border-solid border-line py-2.5 text-left transition-colors last:border-b-0 hover:bg-panel-2"
                >
                  <Avatar size="sm" src={u.profilePicture} alt="">{u.username.slice(0, 1)}</Avatar>
                  <span className="min-w-0 flex-1 truncate font-body text-14 text-txt">{u.username}</span>
                  <Icon name="plus" size={15} aria-hidden className="shrink-0 text-txt-muted" />
                </button>
              ))}
            </div>
          </Group>
        )}

        <Group title={isLb ? t("guestEntry") : t("guestTitle")}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 pt-4">
            <Field label={t("name")} className="col-span-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            {isLb ? (
              <Field label={t("score")}>
                <Input type="number" value={score} onChange={(e) => setScore(e.target.value === "" ? "" : +e.target.value)} />
              </Field>
            ) : (
              <Field label={t("seed")}>
                <Input type="number" value={seed} onChange={(e) => setSeed(e.target.value === "" ? "" : +e.target.value)} />
              </Field>
            )}
            <Field label={t("country")}>
              <Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="ES" maxLength={2} className="uppercase" />
            </Field>
          </div>
        </Group>
        <AvFormActions submitLabel={t("add")} submitting={busy} onCancel={onClose} />
      </form>
    </AvSidePanel>
  )
}

/**
 * An inline number that commits on blur or Enter — seed, score. Uncontrolled
 * and keyed by its value: the table paints every cell twice, and the hidden
 * copy must follow what the visible one saved.
 */
function NumberCell({
  value,
  onCommit,
  label,
  className,
}: {
  value: number | null
  onCommit: (next: number | null) => void
  label: string
  className?: string
}) {
  const commit = (raw: string) => {
    const next = raw === "" ? null : +raw
    if (next !== (value ?? null)) onCommit(next)
  }
  return (
    <Input
      key={value ?? "none"}
      size="sm"
      type="number"
      defaultValue={value ?? ""}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      placeholder="—"
      aria-label={label}
      className={cn("tabular-nums", className)}
    />
  )
}
