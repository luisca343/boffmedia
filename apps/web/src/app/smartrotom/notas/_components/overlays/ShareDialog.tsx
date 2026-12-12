"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { Document, NoteHolder, NotePlayer } from "@boffmedia/shared";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { useRotomRequest, useRotomRequestGated } from "@/hooks/useRotomRequest";
import { DocumentsService, type NoteRole } from "@/services/api/smartrotom/documentsService";
import type { NotesActions } from "../../_hooks/useNotesData";
import type { NoteVM } from "../../_types";
import { Button, Icon, IconButton, MODAL_PANEL, Overlay, PlayerHead, toast } from "../ui";

// Compartir (RF-31, RF-34): the owner picks players by name (a Minecraft head, never a uuid), gives each
// «Puede ver» or «Puede editar», changes or removes them, and turns the public link on or off. Anyone who
// holds the note can open it to see who has access; only the owner can change it. Roles are native
// selects: they work from the keyboard and need no second layer on top of this dialog.

const FIELD =
  "h-10 min-w-0 rounded-lg border border-nt-line2 bg-nt-raise px-3 text-nt-ink placeholder:text-nt-ink3 disabled:cursor-not-allowed disabled:opacity-50 m-phone:h-11";
// The closed control is drawn here (nt tokens, local chevron); the list it opens stays the browser's.
const SELECT =
  "h-8 w-full appearance-none rounded-[8px] border border-nt-line2 bg-nt-raise pl-2.5 pr-7 text-[13px] font-semibold text-nt-ink [[data-theme=dark]_&]:[color-scheme:dark] disabled:cursor-not-allowed disabled:opacity-50 m-phone:h-11";

function RoleSelect({ className = "", children, ...rest }: React.ComponentProps<"select">) {
  return (
    <span className={`relative inline-flex flex-none ${className}`}>
      <select {...rest} className={SELECT}>
        {children}
      </select>
      <Icon
        name="chevron-down"
        size={14}
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-nt-ink3"
      />
    </span>
  );
}
const ROW = "flex min-h-[46px] items-center gap-2.5 rounded-[9px] px-2.5 py-1.5";

type Actions = Pick<
  NotesActions,
  "addHolder" | "setHolderRole" | "removeHolder" | "enablePublicLink" | "disablePublicLink"
>;

type Found =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; list: NotePlayer[] };

export function ShareDialog({
  note,
  offline,
  actions,
  onClose,
}: {
  note: NoteVM;
  offline: boolean;
  actions: Actions;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const me = useRotomUuid();
  const owner = note.role === "owner";
  const canChange = owner && !offline;
  const ownerName = note.ownerName ?? "";

  const holdersReq = useRotomRequest<NoteHolder[]>(DocumentsService.getHolders, note.id);
  const holders = holdersReq.data ?? [];
  // Only the owner is told the token. A note made public from here comes back with it in `enablePublicLink`.
  const docReq = useRotomRequestGated<Document>(owner, DocumentsService.getDocument, note.id);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const activeToken = token !== undefined ? token : (docReq.data?.publicToken ?? null);
  const isPublic = owner ? !!activeToken : !!note.public;
  const [pubBusy, setPubBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const urlField = useRef<HTMLInputElement>(null);

  const [q, setQ] = useState("");
  const [newRole, setNewRole] = useState<NoteRole>("viewer");
  const [found, setFound] = useState<Found>({ state: "idle" });
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  // Name search: 2..32 characters, after a short pause.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || !canChange) {
      setFound({ state: "idle" });
      return;
    }
    let alive = true;
    setFound({ state: "loading" });
    const timer = window.setTimeout(async () => {
      try {
        const res = await DocumentsService.searchPlayers(term);
        if (!alive) return;
        setFound(res.success ? { state: "ready", list: res.data ?? [] } : { state: "error" });
      } catch {
        if (alive) setFound({ state: "error" });
      }
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [q, canChange]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const heldBy = new Set(holders.map((h) => h.uuid));
  const matches = found.state === "ready" ? found.list.filter((p) => !heldBy.has(p.uuid)) : [];
  const roleLabel = (r: NoteRole) => t(r === "editor" ? "share.canEdit" : "share.canView");

  const add = async (p: NotePlayer) => {
    setBusy(p.uuid);
    const ok = await actions.addHolder(note.id, p.uuid, newRole);
    setBusy(null);
    if (!ok) return;
    setQ("");
    await holdersReq.refetch();
    toast(t(newRole === "editor" ? "share.addedEdit" : "share.addedView", { name: p.name }), "success");
    input.current?.focus();
  };

  const changeRole = async (h: NoteHolder, role: NoteRole) => {
    setBusy(h.uuid);
    const ok = await actions.setHolderRole(note.id, h.uuid, role);
    setBusy(null);
    if (ok) await holdersReq.refetch();
  };

  const remove = async (h: NoteHolder) => {
    setBusy(h.uuid);
    const ok = await actions.removeHolder(note.id, h.uuid);
    setBusy(null);
    if (!ok) return;
    await holdersReq.refetch();
    const role: NoteRole = h.role === "editor" ? "editor" : "viewer";
    toast(t("share.removed", { name: h.name }), "info", 6000, {
      action: {
        label: t("share.undo"),
        onAction: () =>
          void actions.addHolder(note.id, h.uuid, role).then((back) => {
            if (back) void holdersReq.refetch();
          }),
      },
    });
  };

  const togglePublic = async () => {
    if (!canChange || pubBusy) return;
    setPubBusy(true);
    setCopied(false);
    if (isPublic) {
      if (await actions.disablePublicLink(note.id)) setToken(null);
    } else {
      const made = await actions.enablePublicLink(note.id);
      if (made) setToken(made);
    }
    setPubBusy(false);
  };

  const url =
    activeToken && typeof window !== "undefined" ? `${window.location.origin}/smartrotom/notas/p/${activeToken}` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      urlField.current?.focus();
      urlField.current?.select();
      toast(t("share.copyManual"), "info");
    }
  };

  // Down from the box moves into the results; Up/Down walk them; Up from the first returns to the box.
  const walk = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(results.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[Math.min(items.length - 1, at + 1)]?.focus();
    } else if (at >= 0) {
      e.preventDefault();
      (at === 0 ? input.current : items[at - 1])?.focus();
    }
  };

  const title = t("share.title", { title: note.title || t("list.untitled") });
  const heading = (text: string) => (
    <h3 className="m-0 mb-1.5 mt-[18px] font-nt-display text-sm font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">{text}</h3>
  );

  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[560px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>

        <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-3.5">
          {offline && (
            <div
              role="status"
              className="mb-3.5 flex items-center gap-2.5 rounded-[10px] bg-nt-bad-soft px-3.5 py-2 text-[13.5px] font-[550] text-nt-bad"
            >
              <Icon name="wifi-off" size={18} />
              <span className="min-w-0 flex-1">{t("share.offline")}</span>
            </div>
          )}

          {canChange && (
            <div>
              <label htmlFor="nt-share-q" className="mb-1.5 block text-[13px] font-semibold text-nt-ink2">
                {t("share.addLabel")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={input}
                  id="nt-share-q"
                  type="text"
                  value={q}
                  maxLength={32}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t("share.searchPlaceholder")}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={walk}
                  className={`${FIELD} flex-1`}
                />
                <RoleSelect
                  aria-label={t("share.roleForNew")}
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as NoteRole)}
                  className="self-stretch [&>select]:h-10 m-phone:[&>select]:h-11"
                >
                  <option value="viewer">{roleLabel("viewer")}</option>
                  <option value="editor">{roleLabel("editor")}</option>
                </RoleSelect>
              </div>
              <div ref={results} onKeyDown={walk} className="mt-2">
                {matches.map((p) => (
                  <button
                    key={p.uuid}
                    type="button"
                    disabled={busy === p.uuid}
                    onClick={() => void add(p)}
                    aria-label={t("share.addNamed", { name: p.name, role: roleLabel(newRole) })}
                    className={`${ROW} w-full text-left hover:bg-nt-hover-strong disabled:opacity-50`}
                  >
                    <PlayerHead uuid={p.uuid} name={p.name} size={28} decorative />
                    <b className="min-w-0 flex-1 truncate">{p.name}</b>
                    <span className="inline-flex h-6 flex-none items-center gap-1 rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2">
                      <Icon name="plus" size={12} />
                      {t("share.add")}
                    </span>
                  </button>
                ))}
              </div>
              <p role="status" className="m-0 mt-1 px-2.5 text-[12.5px] text-nt-ink3">
                {found.state === "loading"
                  ? t("share.searching")
                  : found.state === "error"
                    ? t("share.searchFailed")
                    : found.state === "ready"
                      ? matches.length
                        ? t("share.resultCount", { count: matches.length })
                        : t("share.noMatch")
                      : ""}
              </p>
            </div>
          )}

          {!owner && (
            <div className="flex items-center gap-2.5 rounded-[10px] bg-nt-pen-soft px-3.5 py-2 text-[13.5px] font-[550] text-nt-pen">
              <Icon name="eye" size={18} />
              <span className="min-w-0 flex-1">{t("share.cantManage", { name: ownerName })}</span>
            </div>
          )}

          {heading(t("share.whoHas"))}
          {holdersReq.isLoading && holders.length === 0 && (
            <p role="status" className="m-0 px-2.5 py-2 text-nt-ink3">
              {t("common.loading")}
            </p>
          )}
          {holdersReq.error && holders.length === 0 && (
            <div className="flex items-center gap-2 px-2.5 py-2 text-nt-bad">
              <Icon name="alert" size={16} />
              <span className="min-w-0 flex-1">{t("share.peopleFailed")}</span>
              <Button variant="neutral" size="sm" onClick={() => void holdersReq.refetch()}>
                {t("common.retry")}
              </Button>
            </div>
          )}
          {holders.map((h) => {
            const isOwner = h.role === "owner";
            const label = h.uuid === me ? t("share.you", { name: h.name }) : h.name;
            const editable = canChange && !isOwner;
            return (
              <div key={h.uuid} className={ROW}>
                <PlayerHead uuid={h.uuid} name={h.name} size={28} decorative />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{label}</b>
                  {isOwner && <span className="block text-[12.5px] text-nt-ink3">{t("share.ownerSub")}</span>}
                </span>
                {editable ? (
                  <>
                    <RoleSelect
                      aria-label={t("share.roleOf", { name: h.name })}
                      value={h.role === "editor" ? "editor" : "viewer"}
                      disabled={busy === h.uuid}
                      onChange={(e) => void changeRole(h, e.target.value as NoteRole)}
                    >
                      <option value="viewer">{roleLabel("viewer")}</option>
                      <option value="editor">{roleLabel("editor")}</option>
                    </RoleSelect>
                    <IconButton
                      size="sm"
                      disabled={busy === h.uuid}
                      onClick={() => void remove(h)}
                      aria-label={t("share.removeNamed", { name: h.name })}
                      title={t("share.remove")}
                    >
                      <Icon name="x" size={16} />
                    </IconButton>
                  </>
                ) : (
                  <span className="inline-flex h-6 flex-none items-center gap-1 rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2">
                    <Icon name={isOwner ? "star" : h.role === "editor" ? "pencil" : "eye"} size={12} />
                    {isOwner ? t("share.ownerRole") : roleLabel(h.role === "editor" ? "editor" : "viewer")}
                  </span>
                )}
              </div>
            );
          })}

          {heading(t("share.publicTitle"))}
          <div className="flex items-center gap-3 px-2.5">
            <span className="min-w-0 flex-1">
              <b className="block">{t("share.publicBody")}</b>
              <span className="block text-[12.5px] text-nt-ink3">{t("share.publicSub")}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              aria-label={t("share.publicSwitch")}
              disabled={!canChange || pubBusy}
              onClick={() => void togglePublic()}
              className={`relative h-[22px] w-[38px] flex-none rounded-[11px] transition-colors before:absolute before:-inset-x-0.5 before:-inset-y-[3px] before:content-[''] m-phone:before:-inset-x-[3px] m-phone:before:-inset-y-[11px] after:absolute after:left-[3px] after:top-[3px] after:size-4 after:rounded-full after:bg-white after:shadow-[0_1px_2px_rgba(0,0,0,.3)] after:transition-transform after:content-[''] motion-reduce:transition-none motion-reduce:after:transition-none disabled:cursor-not-allowed disabled:opacity-50 ${
                isPublic
                  ? "bg-nt-btn after:translate-x-4 [[data-theme=dark]_&]:after:bg-[#101217]"
                  : "bg-nt-ink3 [[data-theme=dark]_&]:bg-nt-line2 [[data-theme=dark]_&]:shadow-[inset_0_0_0_1.5px_rgb(var(--nt-ink3))]"
              }`}
            />
          </div>
          {owner && isPublic && url && (
            <div className="mt-2.5 px-2.5">
              <div className="flex items-center gap-2 rounded-[10px] border border-nt-line2 bg-nt-hover-strong py-1.5 pl-3 pr-1.5">
                <Icon name="globe" size={16} />
                <input
                  ref={urlField}
                  readOnly
                  value={url}
                  aria-label={t("share.urlLabel")}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 truncate bg-transparent font-nt-mono text-[12.5px] text-nt-ink"
                />
                <Button variant="accent" size="sm" onClick={() => void copy()}>
                  {copied ? t("share.copied") : t("share.copy")}
                </Button>
              </div>
              <p role="status" className="sr-only">
                {copied ? t("share.copied") : ""}
              </p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex h-[30px] items-center gap-[7px] rounded-[8px] px-2.5 text-[13px] font-semibold text-nt-ink hover:bg-nt-hover-strong m-phone:h-9"
              >
                <Icon name="external" size={15} />
                {t("share.preview")}
              </a>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="accent" onClick={onClose}>
            {t("share.done")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
