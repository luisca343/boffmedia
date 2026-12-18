import { useState } from "react"
import { Button, Modal, toast } from "@boffmedia/ui"
import { useT } from "../../i18n"
import { catalogProject, curseforgeProject } from "../../runtime"
import { savePreference, type ModPreference } from "../../services/modVersions"
import { compatibleVersions, type ContentRow } from "./usePackContent"

export function ModSourceDialog({ row, slug, minecraft, loader, close, saved }: {
  row: ContentRow
  slug: string
  minecraft: string
  loader: string | null
  close: () => void
  saved: () => void
}) {
  const t = useT("content")
  const [provider, setProvider] = useState<"modrinth" | "curseforge">(row.kind === "curseforge" ? "curseforge" : "modrinth")
  const [input, setInput] = useState(row.projectId ?? "")
  const [busy, setBusy] = useState(false)
  const [project, setProject] = useState<{id: string; name: string; files: Awaited<ReturnType<typeof compatibleVersions>>}>()
  function save(value?: ModPreference) {
    if (!row.lockId) return
    try {
      savePreference(slug, row.lockId, value)
      saved()
    } catch { toast.error(t("lockFailed")) }
  }
  async function lookup() {
    const id = input.trim()
    if (!(provider === "curseforge" ? /^[1-9][0-9]{0,9}$/ : /^[a-zA-Z0-9_-]+$/).test(id)) {
      toast.error(t("invalidProject"))
      return
    }
    setBusy(true)
    setProject(undefined)
    try {
      const result = await (provider === "curseforge" ? curseforgeProject(id) : catalogProject(id))
      if (!result) throw Error()
      const files = await compatibleVersions({...row, kind:provider, projectId:result.projectId}, minecraft, loader)
      setProject({id:result.projectId, name:result.name, files})
    } catch { toast.error(t("invalidProject")) }
    finally { setBusy(false) }
  }
  return <Modal open onClose={close} title={t("modSource")}>
    <p className="mb-3 break-all font-mono text-13">{row.fileName}</p>
    <p className="mb-3 text-13 text-txt-muted">{t("sourceHint")}</p>
    <div className="mb-4 flex flex-wrap gap-2">
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => save()}>{t("automatic")}</Button>
      <Button size="sm" disabled={busy} onClick={() => save("local")}>{t("localOnly")}</Button>
    </div>
    <form className="flex flex-wrap gap-2 border-t border-line pt-4" onSubmit={e=>{ e.preventDefault(); void lookup() }}>
      <select aria-label={t("modSource")} className="bg-panel-2 p-2 text-13" disabled={busy} value={provider}
        onChange={e=>{setProvider(e.target.value === "curseforge" ? "curseforge" : "modrinth"); setProject(undefined); setInput("")}}>
        <option value="modrinth">{t("kinds.modrinth")}</option>
        <option value="curseforge">{t("kinds.curseforge")}</option>
      </select>
      <input className="min-w-0 flex-1 border border-line bg-panel-2 px-2 text-13" disabled={busy} value={input}
        aria-label={t("projectId")} placeholder={t("projectId")} onChange={e=>{setInput(e.target.value); setProject(undefined)}}/>
      <Button type="submit" size="sm" loading={busy} disabled={!input.trim() || busy}>{t("lookup")}</Button>
    </form>
    {project && <div className="mt-4">
      <strong>{project.name}</strong>
      <p className="my-2 text-13 text-txt-muted">{t(project.files.length ? "linkHint" : "noCompatible")}</p>
      <div className="scroll max-h-[32vh]">{project.files.map(file=>
        <div key={file.fileId} className="flex items-center justify-between gap-2 border-t border-line py-2">
          <span className="break-all font-mono text-12">{file.fileName}</span>
          <Button size="sm" onClick={()=>save({provider,projectId:project.id,versionId:file.fileId,restricted:file.downloadable===false})}>{t("linkVersion")}</Button>
        </div>)}</div>
    </div>}
  </Modal>
}
