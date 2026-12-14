"use client"

import { useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { userMessageFrom } from "@/services/boffAPI"
import { useNpcSkins } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { NpcSkin } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { BackButton, Button, DetailPane, Dialog, Empty, LoadError, Skeleton, Split, Tag, TextField, AreaField, Why } from "../boletin"
import { citizenLock, useShell } from "../shell/ShellContext"
import { useAdminLockText } from "../admin/adminApi"

const FLAGS = ["src", "face", "head", "body"] as const
type Flag = (typeof FLAGS)[number]
const NEW = "new"

const npcsOf = (s: NpcSkin): string[] => s.npcs ?? []
const parseNpcs = (raw: string): string[] => [...new Set(raw.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))]
const doneCount = (s: Pick<NpcSkin, Flag>) => FLAGS.filter((f) => Boolean(s[f])).length

/**
 * Administración › Skins de NPC: which skin each NPC wears and which renders of it are ready. Pick a
 * skin (`?skin=`) to change who wears it or to mark its renders; moving NPCs onto or off a skin asks
 * first, because players see the change in the world. Saved through the existing npc-skins routes,
 * which write the audit row.
 */
export function Skins() {
  const t = useTranslations("boletin.admin.skins")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const skins = useNpcSkins()
  const key = params.get("skin")
  const list = skins.data ?? []
  const open = key === NEW ? NEW : (list.find((s) => s.skin === key) ?? null)
  const pending = list.filter((s) => doneCount(s) < FLAGS.length).length
  const go = (next: string | null) => router.push(next ? `${pathname}?skin=${encodeURIComponent(next)}` : pathname, { scroll: false })

  return (
    <Split
      open={Boolean(key)}
      listLabel={t("label")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{skins.data ? t("sub", { skins: list.length, pending }) : t("subLoading")}</p>
          <div className="hstack" style={{ marginTop: 12, justifyContent: "space-between" }}>
            <span className="hint">{t("hint")}</span>
            <Button size="sm" tone="pri" icon="plus" onClick={() => go(NEW)}>
              {t("newSkin")}
            </Button>
          </div>
        </>
      }
      list={
        skins.isLoading ? (
          <Skeleton />
        ) : skins.isError ? (
          <LoadError onRetry={() => void skins.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} action={{ label: t("newSkin"), onClick: () => go(NEW) }} />
        ) : (
          <div role="group" aria-label={t("label")}>
            {list.map((s) => (
              <button
                key={s.id}
                type="button"
                className="line"
                style={{ width: "100%", gridTemplateColumns: "minmax(0, 1fr) auto", textAlign: "left" }}
                aria-current={s.skin === key ? "true" : undefined}
                onClick={() => go(s.skin)}
              >
                <span className="ell">
                  <span className="gb-b mono">{s.skin}</span>
                  <br />
                  <span className="mut" style={{ fontSize: 12.5 }}>
                    {npcsOf(s).length > 0 ? npcsOf(s).join(" · ") : t("noNpcs")}
                  </span>
                </span>
                <Tag tone={doneCount(s) === FLAGS.length ? "ok" : "pend"}>{t("renders", { done: doneCount(s), total: FLAGS.length })}</Tag>
              </button>
            ))}
          </div>
        )
      }
      detail={
        open ? (
          <Editor key={open === NEW ? NEW : open.skin} skin={open === NEW ? null : open} all={list} onBack={() => go(null)} onCreated={(name) => go(name)} />
        ) : (
          <main className="det">
            <Empty title={key ? t("goneTitle") : t("noneTitle")} body={key ? t("goneBody") : t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function Editor({ skin, all, onBack, onCreated }: { skin: NpcSkin | null; all: NpcSkin[]; onBack: () => void; onCreated: (name: string) => void }) {
  const t = useTranslations("boletin.admin.skins")
  const shell = useShell()
  const lockText = useAdminLockText()
  const qc = useQueryClient()
  const { me } = useGobMe()
  const [name, setName] = useState(skin?.skin ?? "")
  const [npcs, setNpcs] = useState(skin ? npcsOf(skin).join(", ") : "")
  const [flags, setFlags] = useState<Record<Flag, boolean>>({ src: Boolean(skin?.src), face: Boolean(skin?.face), head: Boolean(skin?.head), body: Boolean(skin?.body) })
  const [nameError, setNameError] = useState<string | null>(null)
  const lock = citizenLock(me, { offline: shell.offline, money: true })
  const why = lockText(lock)

  const before = skin ? npcsOf(skin) : []
  const after = parseNpcs(npcs)
  const added = after.filter((n) => !before.includes(n))
  const removed = before.filter((n) => !after.includes(n))
  const dirty = !skin || added.length > 0 || removed.length > 0 || FLAGS.some((f) => flags[f] !== Boolean(skin[f]))

  const save = useMutation({
    mutationFn: () => {
      const body = { npcs: after, src: Number(flags.src), face: Number(flags.face), head: Number(flags.head), body: Number(flags.body) }
      return (skin ? GobiernoService.updateNpcSkin(skin.skin, body) : GobiernoService.upsertNpcSkin({ skin: name.trim(), ...body })) as Promise<NpcSkin>
    },
    onSuccess: (s) => {
      ;[["gob", "npc-skins"], ["gob", "auditoria"]].forEach((queryKey) => qc.invalidateQueries({ queryKey }))
      shell.flash(t(skin ? "flashSaved" : "flashCreated", { skin: s.skin ?? name.trim() }))
      if (!skin) onCreated(s.skin ?? name.trim())
    },
    onError: (e: unknown) => shell.flash(userMessageFrom(e, t("saveFailed"))),
  })

  const submit = () => {
    if (!skin && !name.trim()) {
      setNameError(t("nameRequired"))
      return
    }
    setNameError(null)
    // Who wears the skin changes in the world: confirm it. Marking renders alone does not.
    if (skin && (added.length > 0 || removed.length > 0)) {
      const taken = added.flatMap((n) => all.filter((s) => s.skin !== skin.skin && npcsOf(s).includes(n)).map((s) => ({ npc: n, skin: s.skin })))
      shell.openDialog((close) => <ConfirmSwap skin={skin.skin} added={added} removed={removed} taken={taken} onOk={() => save.mutate()} onClose={close} />)
      return
    }
    save.mutate()
  }

  return (
    <DetailPane
      bar={
        <>
          <Button tone="pri" icon="check" disabled={lock.off || !dirty} loading={save.isPending} onClick={submit}>
            {skin ? t("save") : t("create")}
          </Button>
          {why && <Why>{why}</Why>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <div className="kick">{skin ? t("editKicker") : t("newKicker")}</div>
      <h2 className="h2 mono" style={{ marginTop: 4 }}>
        {skin ? skin.skin : t("newTitle")}
      </h2>
      <div className="cols c2" style={{ marginTop: 18, gap: 28 }}>
        <div className="vstack" style={{ gap: 14 }}>
          {!skin && <TextField label={t("skinName")} value={name} onChange={setName} placeholder={t("skinNamePlaceholder")} error={nameError} maxLength={64} />}
          <AreaField label={t("npcs")} value={npcs} onChange={setNpcs} placeholder={t("npcsPlaceholder")} hint={t("npcsHint")} />
        </div>
        <div className="vstack" style={{ gap: 0 }}>
          <span className="lbl">{t("rendersLabel", { done: FLAGS.filter((f) => flags[f]).length, total: FLAGS.length })}</span>
          {FLAGS.map((f) => (
            <div key={f} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) auto", padding: "8px 0" }}>
              <span>
                <span className="gb-b">{t(`flags.${f}`)}</span>
                <span className="hint" style={{ display: "block" }}>
                  {t(`flagHints.${f}`)}
                </span>
              </span>
              <button type="button" className="sw" aria-pressed={flags[f]} aria-label={t(`flags.${f}`)} onClick={() => setFlags((s) => ({ ...s, [f]: !s[f] }))} />
            </div>
          ))}
        </div>
      </div>
    </DetailPane>
  )
}

/** «Cambiar quién la lleva»: lists the NPCs that start and stop wearing the skin, and the ones taken from another skin. */
function ConfirmSwap({ skin, added, removed, taken, onOk, onClose }: { skin: string; added: string[]; removed: string[]; taken: Array<{ npc: string; skin: string }>; onOk: () => void; onClose: () => void }) {
  const t = useTranslations("boletin.admin.skins.confirm")
  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title", { skin })}
      intro={t("intro")}
      okLabel={t("ok")}
      onOk={() => {
        onOk()
        onClose()
      }}
      onClose={onClose}
    >
      {added.length > 0 && (
        <p>
          <span className="gb-b">{t("added")}</span> {added.join(", ")}
        </p>
      )}
      {removed.length > 0 && (
        <p>
          <span className="gb-b">{t("removed")}</span> {removed.join(", ")}
        </p>
      )}
      {taken.map((x) => (
        <p key={x.npc} className="hint">
          {t("taken", { npc: x.npc, skin: x.skin })}
        </p>
      ))}
    </Dialog>
  )
}
