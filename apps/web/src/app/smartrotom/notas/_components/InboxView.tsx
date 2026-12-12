"use client";

import { useCallback, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CreateNoteCaptureDto, NoteCapture } from "@boffmedia/shared";
import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { readPlayerPosition } from "@/services/mcef/mcefApi";
import { isMinecraft } from "@/services/mcef/mcefHelper";
import { CaptureBox } from "./CaptureBox";
import { ErrorState, ListSkeleton } from "./StateViews";
import { Button, Icon, IconButton, Kbd, MODAL_PANEL, Overlay, toast } from "./ui";
import { timeAgo, toMs } from "../_utils/format";
import type { NoteVM } from "../_types";

// Bandeja (RF-60, RF-61): captures that wait to be sorted. A capture is typed on Inicio, in the
// Bandeja or (in the game) over any screen, and ends as a note (Convertir en nota), as a paragraph at
// the end of a note the player can edit (Añadir a una nota…) or nowhere (Descartar). The list is
// fetched once per load and again after each action: there is no polling. The server deletes a
// capture only when its action succeeded, so a failed call leaves it where it was.

// The server takes a dimension id of this shape; anything else is dropped rather than rejected.
// How long Deshacer stays on offer before the capture is really deleted.
const DISCARD_UNDO_MS = 6000;

const DIMENSION_RE = /^[A-Za-z0-9_.:/-]+$/;

export interface UseInbox {
  list: NoteCapture[];
  status: "loading" | "error" | "ready";
  count: number;
  reload: () => void;
  /** Ids with a call in flight: their three buttons stay off until it answers. */
  busy: ReadonlySet<number>;
  /** Stores a capture (source follows where the page runs). Resolves false when it was not saved. */
  add: (text: string, withLocation: boolean) => Promise<boolean>;
  /** Builds the note; resolves its id, or null when the capture was kept. */
  convert: (c: NoteCapture) => Promise<number | null>;
  append: (c: NoteCapture, documentId: number) => Promise<"ok" | "conflict" | "error">;
  discard: (c: NoteCapture) => Promise<boolean>;
}

export function useInbox(): UseInbox {
  const t = useTranslations("notas");
  const req = useRotomRequest<NoteCapture[]>(DocumentsService.getCaptures);
  const { refetch } = req;
  // Captures the player discarded and may still undo: hidden at once, deleted once the toast lapses.
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const pendingDiscard = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const all = req.data ?? [];
  const list = useMemo(() => all.filter((c) => !hidden.has(c.id)), [all, hidden]);
  const status: UseInbox["status"] =
    req.isLoading && list.length === 0 ? "loading" : req.error && list.length === 0 ? "error" : "ready";
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set());
  // The ref answers a second click in the same tick, before the state has re-rendered.
  const inFlight = useRef(new Set<number>());

  const reload = useCallback(() => void refetch(), [refetch]);

  const guard = useCallback(
    async <T,>(c: NoteCapture, fallback: T, fn: () => Promise<T>): Promise<T> => {
      if (inFlight.current.has(c.id)) return fallback;
      inFlight.current.add(c.id);
      setBusy(new Set(inFlight.current));
      try {
        return await fn();
      } finally {
        inFlight.current.delete(c.id);
        setBusy(new Set(inFlight.current));
      }
    },
    [],
  );

  const add = useCallback(
    async (text: string, withLocation: boolean) => {
      const inGame = isMinecraft();
      // The generated DTO types `source` as its own enum; the wire value is the plain string.
      const dto: CreateNoteCaptureDto = {
        text: text.trim(),
        source: (inGame ? "juego" : "web") as CreateNoteCaptureDto["source"],
      };
      if (inGame && withLocation) {
        const pos = await readPlayerPosition();
        const p = pos.data;
        // No world, an older mod or a failed read: the capture still goes, without a place.
        if (!pos.error && p && [p.x, p.y, p.z].every((n) => Number.isFinite(n))) {
          dto.x = Math.floor(p.x);
          dto.y = Math.floor(p.y);
          dto.z = Math.floor(p.z);
          if (typeof p.dimension === "string" && p.dimension.length <= 64 && DIMENSION_RE.test(p.dimension)) {
            dto.dimension = p.dimension;
          }
        }
      }
      try {
        const res = await DocumentsService.createCapture(dto);
        if (!res?.success) throw new Error(res?.userMessage ?? t("capture.saveFailed"));
        await refetch();
        return true;
      } catch (e) {
        toast(e instanceof Error && e.message ? e.message : t("capture.saveFailed"), "error");
        return false;
      }
    },
    [refetch, t],
  );

  const convert = useCallback(
    (c: NoteCapture) =>
      guard<number | null>(c, null, async () => {
        try {
          const res = await DocumentsService.convertCapture(c.id);
          const id = res?.data?.id;
          if (!res?.success || id == null) throw new Error(res?.userMessage ?? t("inbox.convertFailed"));
          await refetch();
          return id;
        } catch (e) {
          toast(e instanceof Error && e.message ? e.message : t("inbox.convertFailed"), "error");
          return null;
        }
      }),
    [guard, refetch, t],
  );

  const append = useCallback(
    (c: NoteCapture, documentId: number) =>
      guard<"ok" | "conflict" | "error">(c, "error", async () => {
        try {
          const res = await DocumentsService.appendCapture(c.id, { documentId });
          if (res?.success) {
            await refetch();
            return "ok";
          }
          // The note moved under the append: the capture is still here, so the player can retry.
          if (res?.statusCode === 409) {
            toast(res.userMessage ?? t("inbox.appendConflict"), "error");
            await refetch();
            return "conflict";
          }
          throw new Error(res?.userMessage ?? t("inbox.appendFailed"));
        } catch (e) {
          toast(e instanceof Error && e.message ? e.message : t("inbox.appendFailed"), "error");
          return "error";
        }
      }),
    [guard, refetch, t],
  );

  const unhide = useCallback((id: number) => {
    setHidden((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Descartar is undoable: the row leaves the list now, the DELETE goes out when the toast lapses
  // unless Deshacer was pressed. A failed DELETE puts the row back with an error toast.
  const discard = useCallback(
    async (c: NoteCapture) => {
      if (pendingDiscard.current.has(c.id) || inFlight.current.has(c.id)) return false;
      setHidden((prev) => new Set(prev).add(c.id));
      const timer = setTimeout(async () => {
        try {
          const res = await DocumentsService.deleteCapture(c.id);
          if (!res?.success) throw new Error(res?.userMessage ?? t("inbox.discardFailed"));
          await refetch();
        } catch (e) {
          toast(e instanceof Error && e.message ? e.message : t("inbox.discardFailed"), "error");
        } finally {
          pendingDiscard.current.delete(c.id);
          unhide(c.id);
        }
      }, DISCARD_UNDO_MS);
      pendingDiscard.current.set(c.id, timer);
      toast(t("inbox.discarded"), "info", DISCARD_UNDO_MS, {
        action: {
          label: t("inbox.undo"),
          onAction: () => {
            const pending = pendingDiscard.current.get(c.id);
            if (pending === undefined) return;
            clearTimeout(pending);
            pendingDiscard.current.delete(c.id);
            unhide(c.id);
          },
        },
      });
      return true;
    },
    [refetch, t, unhide],
  );

  return { list, status, count: list.length, reload, busy, add, convert, append, discard };
}

/** «x, y, z · Mundo» for a capture that carries a place; null when it has none. */
function usePlaceText() {
  const t = useTranslations("notas");
  return (c: NoteCapture): string | null => {
    if (c.x == null || c.y == null || c.z == null) return null;
    const raw = c.dimension ?? "";
    const id = raw.startsWith("minecraft:") ? raw.slice("minecraft:".length) : raw;
    const dimension =
      id === "overworld"
        ? t("inbox.dimOverworld")
        : id === "the_nether"
          ? t("inbox.dimNether")
          : id === "the_end"
            ? t("inbox.dimEnd")
            : raw;
    return dimension ? t("inbox.place", { x: c.x, y: c.y, z: c.z, dimension }) : `${c.x}, ${c.y}, ${c.z}`;
  };
}

// One capture: its text, when and where it came from, and the three ways to sort it.
function CaptureRow({
  c,
  busy,
  big = false,
  onConvert,
  onAppend,
  onDiscard,
}: {
  c: NoteCapture;
  busy: boolean;
  big?: boolean;
  onConvert: (c: NoteCapture) => void;
  onAppend: (c: NoteCapture) => void;
  onDiscard: (c: NoteCapture) => void;
}) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const place = usePlaceText()(c);
  const source = c.source === "juego" ? t("inbox.fromGame") : t("inbox.fromWeb");
  return (
    <li className="border-b border-nt-line px-0.5 py-3.5 first:border-t">
      <div className={`whitespace-pre-wrap break-words ${big ? "text-[15.5px]" : ""}`}>{c.text}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-nt-ink3">
        <span>{t("inbox.meta", { when: timeAgo(toMs(c.createdAt), { locale }), source })}</span>
        {place && (
          <span className="inline-flex h-6 items-center gap-[5px] rounded-xl bg-nt-hover-strong px-[9px] font-nt-mono text-xs font-semibold text-nt-ink2">
            <Icon name="map-pin" size={13} />
            <span className="sr-only">{t("capture.withLocation")}: </span>
            {place}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5 m-phone:[&>button]:flex-1">
        <Button size="sm" variant="neutral" disabled={busy} onClick={() => onConvert(c)}>
          <span className="m-phone:hidden">{t("inbox.convert")}</span>
          <span className="hidden m-phone:inline">{t("inbox.convertShort")}</span>
        </Button>
        <Button size="sm" variant="neutral" disabled={busy} onClick={() => onAppend(c)}>
          <span className="m-phone:hidden">{t("inbox.append")}</span>
          <span className="hidden m-phone:inline">{t("inbox.appendShort")}</span>
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDiscard(c)} className="m-phone:!flex-none">
          {t("inbox.discard")}
        </Button>
      </div>
    </li>
  );
}

export function CaptureList(props: {
  items: NoteCapture[];
  busy: ReadonlySet<number>;
  big?: boolean;
  onConvert: (c: NoteCapture) => void;
  onAppend: (c: NoteCapture) => void;
  onDiscard: (c: NoteCapture) => void;
}) {
  const t = useTranslations("notas");
  return (
    <ul aria-label={t("inbox.list")} className="m-0 list-none p-0">
      {props.items.map((c) => (
        <CaptureRow
          key={c.id}
          c={c}
          busy={props.busy.has(c.id)}
          big={props.big}
          onConvert={props.onConvert}
          onAppend={props.onAppend}
          onDiscard={props.onDiscard}
        />
      ))}
    </ul>
  );
}

// The Bandeja destination: the capture box, then everything waiting to be sorted.
export function InboxView({
  inbox,
  onAdd,
  onConvert,
  onAppend,
}: {
  inbox: UseInbox;
  onAdd: (text: string, withLocation: boolean) => Promise<boolean>;
  onConvert: (c: NoteCapture) => void;
  onAppend: (c: NoteCapture) => void;
}) {
  const t = useTranslations("notas");
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-nt-paper">
      <div className="mx-auto max-w-[760px] px-9 pb-[60px] pt-[30px] m-compact:px-[18px] m-compact:pb-[30px] m-compact:pt-3.5 m-phone:px-4 m-phone:pb-10 m-phone:pt-[18px]">
        <h1 className="m-0 font-nt-display text-[38px] font-extrabold leading-[1.08] [font-variation-settings:'wdth'_82] m-compact:text-[25px] m-phone:text-[28px]">
          <span className="-mx-[.12em] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[.12em]">
            {t("inbox.title")}
          </span>
        </h1>
        <p className="mb-0 mt-2 text-nt-ink2">{t("inbox.lead")}</p>

        <CaptureBox onInbox={onAdd} placeholder={t("inbox.morePlaceholder")} />

        <div className="mt-[26px]">
          {inbox.status === "loading" && <ListSkeleton rows={3} />}
          {inbox.status === "error" && <ErrorState onRetry={inbox.reload} />}
          {inbox.status === "ready" && inbox.list.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-nt-line2 px-6 py-10 text-center text-nt-ink2">
              <h2 className="m-0 font-nt-display text-[22px] font-[750] text-nt-ink [font-variation-settings:'wdth'_84]">
                {t("inbox.emptyTitle")}
              </h2>
              <p className="m-0 max-w-[340px]">{t.rich("inbox.emptyBody", { k: (chunks) => <Kbd>{chunks}</Kbd> })}</p>
            </div>
          )}
          {inbox.status === "ready" && inbox.list.length > 0 && (
            <CaptureList
              items={inbox.list}
              busy={inbox.busy}
              big
              onConvert={onConvert}
              onAppend={onAppend}
              onDiscard={(c) => void inbox.discard(c)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// «Añadir a una nota…»: the notes the player can edit (owner or editor), filtered by title. A
// radio group like Mover a: arrows move, Enter or «Añadir aquí» confirms.
export function AppendPicker({
  capture,
  notes,
  openId,
  busy = false,
  onPick,
  onClose,
}: {
  capture: NoteCapture;
  notes: NoteVM[];
  /** The note open in the editor, marked so it is easy to find. */
  openId: number | null;
  busy?: boolean;
  onPick: (documentId: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const group = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<number | null>(null);

  const editable = useMemo(
    () => notes.filter((n) => n.role === "owner" || n.role === "editor").sort((a, b) => b.updatedMs - a.updatedMs),
    [notes],
  );
  const rows = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase(locale);
    return needle ? editable.filter((n) => (n.title || "").toLocaleLowerCase(locale).includes(needle)) : editable;
  }, [editable, q, locale]);
  const selected = rows.some((n) => n.id === sel) ? sel : null;

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    if (rows.length === 0) return;
    e.preventDefault();
    const at = rows.findIndex((n) => n.id === selected);
    const next = e.key === "ArrowDown" ? (at + 1) % rows.length : (at - 1 + rows.length) % rows.length;
    setSel(rows[Math.max(0, next)].id);
    requestAnimationFrame(() => group.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  };

  const title = t("inbox.pickTitle");
  const subject = capture.text.length > 90 ? `${capture.text.slice(0, 90)}…` : capture.text;
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[520px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">{title}</h2>
            <p className="m-0 truncate text-[12.5px] text-nt-ink3">{subject}</p>
          </div>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="px-3 pt-3">
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && selected != null && !busy) onPick(selected);
              if (e.key === "ArrowDown" && rows.length) {
                e.preventDefault();
                setSel(rows[0].id);
                requestAnimationFrame(() => group.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
              }
            }}
            placeholder={t("inbox.pickSearch")}
            aria-label={t("inbox.pickSearch")}
            className="h-9 w-full rounded-lg border border-nt-line2 bg-nt-paper px-3 text-nt-ink placeholder:text-nt-ink3"
          />
        </div>
        <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {editable.length === 0 ? (
            <p className="m-0 px-2.5 py-3 text-nt-ink3">{t("inbox.pickEmpty")}</p>
          ) : rows.length === 0 ? (
            <p className="m-0 px-2.5 py-3 text-nt-ink3">{t("inbox.pickNone")}</p>
          ) : (
            <div ref={group} role="radiogroup" aria-label={t("inbox.pickList")} onKeyDown={onKeyDown} className="flex flex-col">
              {rows.map((n, i) => {
                const checked = selected === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    tabIndex={checked || (selected == null && i === 0) ? 0 : -1}
                    onClick={() => setSel(n.id)}
                    onDoubleClick={() => !busy && onPick(n.id)}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left hover:bg-nt-hover-strong m-phone:min-h-11 ${
                      checked ? "bg-nt-pen-soft shadow-[inset_0_0_0_2px_rgb(var(--nt-pen))]" : ""
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-flex size-[17px] flex-none items-center justify-center rounded-full border-[1.6px] ${
                        checked ? "border-nt-pen bg-nt-pen text-nt-paper" : "border-nt-line2 text-transparent"
                      }`}
                    >
                      <Icon name="check" size={11} />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{n.title || t("list.untitled")}</span>
                    {n.id === openId && <span className="flex-none text-[12.5px] text-nt-ink3">{t("inbox.pickCurrent")}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" disabled={selected == null} loading={busy} onClick={() => selected != null && onPick(selected)}>
            {t("inbox.pickConfirm")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
