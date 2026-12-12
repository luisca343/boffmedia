"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import { Portal, Icon, type IconName } from "../ui";
import { ThemedLayer } from "../ui/ThemedLayer";
import { filterSlashItems, SLASH_ITEMS, type SlashCommand, type SlashItem } from "./slashItems";
import { place } from "./bubblePlacement";

// The "/" insert menu (RF-07). It opens at the caret when "/" is typed at the start of a line or
// after a space, filters as the writer keeps typing, and inserts through the bundle's own commands.
// It only reads the editor model; the typed "/query" is removed right before the block is inserted.

type Editor = any;

const ICONS: Record<SlashCommand, IconName> = {
  paragraph: "type",
  heading1: "h-1",
  heading2: "h-2",
  heading3: "h-2",
  bulletedList: "list",
  numberedList: "list-ordered",
  todoList: "list-check",
  blockQuote: "quote",
  codeBlock: "code-block",
  horizontalLine: "minus",
  insertTable: "table",
  wikilink: "link",
  callout: "info",
  image: "image",
  pokemon: "zap",
  location: "map-pin",
};

interface Trigger {
  /** Text typed after the slash. */
  query: string;
  /** Where this slash sits (block path + offset): Esc dismisses that one slash only. */
  key: string;
  /** Viewport rect the menu hangs from (caret, or the block when the caret has no box). */
  rect: { left: number; top: number; right: number; bottom: number };
}

/** The "/query" typed before the caret in the current block, or null. */
function readTrigger(editor: Editor): Omit<Trigger, "rect"> | null {
  const sel = editor.model.document.selection;
  if (!sel.isCollapsed) return null;
  const pos = sel.getFirstPosition();
  const block = pos?.parent;
  if (!block || block.is?.("rootElement")) return null;
  // Not inside code or when the block cannot hold plain text.
  if (block.name === "codeBlock") return null;
  let before = "";
  for (const child of block.getChildren()) {
    if (child.is("$text")) {
      const start = block.getChildStartOffset(child);
      const end = start + child.data.length;
      if (end <= pos.offset) before += child.data;
      else if (start < pos.offset) before += child.data.slice(0, pos.offset - start);
      else break;
    } else if (block.getChildStartOffset(child) < pos.offset) {
      before += "\u0000";
    }
  }
  const m = /(^|\s)\/([^\s/]{0,24})$/.exec(before);
  return m ? { query: m[2], key: `${block.getPath().join(".")}:${pos.offset - m[2].length - 1}` } : null;
}

function caretRect(editor: Editor): Trigger["rect"] | null {
  const dom = window.getSelection();
  if (dom && dom.rangeCount) {
    const r = dom.getRangeAt(0);
    const boxes = r.getClientRects();
    const box = boxes.length ? boxes[0] : r.getBoundingClientRect();
    if (box && (box.width || box.height)) return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    const node = r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement;
    const host = node?.closest("p, h1, h2, h3, li, blockquote, td, th, div");
    if (host) {
      const b = host.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.left + 2, bottom: b.bottom };
    }
  }
  const el = editor.ui.getEditableElement?.() as HTMLElement | undefined;
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { left: b.left, top: b.top, right: b.left + 2, bottom: b.top + 24 };
}

/** Inserts the legacy callout block (GHS allows `div.callout[data-kind]`) and puts the caret inside. */
function insertCallout(editor: Editor) {
  const view = editor.data.processor.toView('<div class="callout" data-kind="info"><p></p></div>');
  const content = editor.data.toModel(view);
  // A callout never nests: inside one, the new callout goes right after the outermost one.
  const ancestors: any[] = editor.model.document.selection.getFirstPosition()?.getAncestors?.() ?? [];
  const isCallout = (el: any) => el?.is?.("element") && /(^|\s)callout(\s|$)/.test(String(el.getAttribute("htmlDivAttributes")?.classes?.join(" ") ?? ""));
  const outer = ancestors.find(isCallout);
  editor.model.change((writer: any) => {
    if (outer) {
      editor.model.insertContent(content, writer.createPositionAfter(outer));
      const added: any = outer.nextSibling;
      const first: any = added?.is?.("element") ? added.getChild(0) : null;
      if (first?.is?.("element")) writer.setSelection(first, "in");
      return;
    }
    editor.model.insertContent(content);
    const sel = editor.model.document.selection;
    const para = sel.getFirstPosition()?.parent;
    if (para?.is?.("element") && para.name === "paragraph" && para.isEmpty) writer.setSelection(para, "in");
  });
}

/** Opens the file picker; the bundle's Base64UploadAdapter inlines the picked image (no upload endpoint). */
function pickImage(editor: Editor) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) editor.execute("uploadImage", { file });
    editor.editing.view.focus();
  };
  input.click();
}

/** Insertions that need more than the editor: the page opens the picker / asks the game. */
export interface SlashActions {
  onPokemon: () => void;
  onLocation: () => void;
}

function run(editor: Editor, command: SlashCommand, actions?: SlashActions) {
  switch (command) {
    case "paragraph":
      editor.execute("paragraph");
      break;
    case "heading1":
    case "heading2":
    case "heading3":
      editor.execute("heading", { value: command });
      break;
    case "insertTable":
      editor.execute("insertTable", { rows: 3, columns: 3 });
      break;
    case "wikilink":
      // Typing "[[" is what opens the bundled Mention picker (link titles + «Crear …»).
      editor.execute("input", { text: "[[" });
      break;
    case "callout":
      insertCallout(editor);
      break;
    case "image":
      pickImage(editor);
      break;
    case "pokemon":
      actions?.onPokemon();
      break;
    case "location":
      actions?.onLocation();
      break;
    default:
      editor.execute(command);
  }
}

export function SlashMenu({ editor, actions }: { editor: Editor | null; actions?: SlashActions }) {
  const t = useTranslations("notas");
  const inGame = useIsMinecraft();
  const uid = useId();
  const [open, setOpen] = useState<Trigger | null>(null);
  const [sel, setSel] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  const items = useMemo<SlashItem[]>(() => {
    const offered = SLASH_ITEMS.filter((i) => (i.inGameOnly ? inGame : true) && (actions || (i.command !== "pokemon" && i.command !== "location")));
    return open ? filterSlashItems(open.query, (i) => t(`slash.${i.labelKey}`), offered) : offered;
  }, [open, t, inGame, actions]);

  // Re-read the trigger whenever the model or the selection moves.
  useEffect(() => {
    if (!editor) return;
    const check = () => {
      const trig = readTrigger(editor);
      if (!trig) {
        setOpen(null);
        setDismissed(null);
        return;
      }
      // Esc closes it for this "/": it reopens only for a new slash.
      if (dismissed === trig.key) return;
      const rect = caretRect(editor);
      if (!rect) return;
      setOpen((prev) => (prev && prev.key === trig.key && prev.query === trig.query && prev.rect.top === rect.top && prev.rect.left === rect.left ? prev : { ...trig, rect }));
    };
    editor.model.document.on("change:data", check);
    editor.model.document.selection.on("change:range", check);
    return () => {
      editor.model.document.off("change:data", check);
      editor.model.document.selection.off("change:range", check);
    };
  }, [editor, dismissed]);

  useEffect(() => setSel(0), [open?.query]);

  const choose = useCallback(
    (item: SlashItem | undefined) => {
      if (!editor || !open || !item) return;
      const pos = editor.model.document.selection.getFirstPosition();
      const len = open.query.length + 1;
      editor.model.change((writer: any) => {
        const from = writer.createPositionAt(pos.parent, Math.max(0, pos.offset - len));
        writer.remove(writer.createRange(from, pos));
      });
      setOpen(null);
      run(editor, item.command, actions);
      editor.editing.view.focus();
    },
    [editor, open, actions],
  );

  // Keys go to the menu in the capture phase, before CKEditor sees them.
  useEffect(() => {
    if (!editor || !open) return;
    const host = editor.ui.view.element as HTMLElement | undefined;
    if (!host) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!items.length) return;
        e.preventDefault();
        e.stopPropagation();
        setSel((s) => (e.key === "ArrowDown" ? (s + 1) % items.length : (s - 1 + items.length) % items.length));
      } else if (e.key === "Enter" || e.key === "Tab") {
        if (!items.length) return;
        e.preventDefault();
        e.stopPropagation();
        choose(items[sel]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDismissed(open.key);
        setOpen(null);
      }
    };
    host.addEventListener("keydown", onKey, true);
    return () => host.removeEventListener("keydown", onKey, true);
  }, [editor, open, items, sel, choose]);

  // Place under the caret; above it (or clamped) when there is no room.
  useLayoutEffect(() => {
    if (!open) {
      setAt(null);
      return;
    }
    const w = panel.current?.offsetWidth ?? 248;
    const h = panel.current?.offsetHeight ?? 260;
    const p = place(
      open.rect,
      { w: window.innerWidth, h: window.innerHeight },
      { w, h },
      { gap: 6, margin: 8, topInset: 8 },
    );
    // Menus prefer below the caret (the writer is looking at the line); flip only when cramped.
    const below = open.rect.bottom + 6;
    const fitsBelow = below + h + 8 <= window.innerHeight;
    setAt({ x: p.x, y: fitsBelow ? below : p.y });
  }, [open, items.length]);

  if (!open) return null;
  const activeId = items.length ? `${uid}-opt-${sel}` : undefined;

  return (
    <Portal>
      <ThemedLayer>
        <div
          ref={panel}
          role="listbox"
          aria-label={t("slash.title")}
          aria-activedescendant={activeId}
          // Focus stays in the editor: pressing an item must not steal it.
          onMouseDown={(e) => e.preventDefault()}
          className="nt-scroll fixed z-[80] max-h-[min(20rem,60vh)] min-w-[216px] max-w-[300px] overflow-y-auto rounded-xl border border-nt-line2 bg-nt-raise p-[5px] text-nt-ink shadow-[var(--nt-shadow)]"
          style={{ left: at?.x ?? open.rect.left, top: at?.y ?? open.rect.bottom + 6, visibility: at ? "visible" : "hidden" }}
        >
          {items.length === 0 ? (
            <div className="px-2.5 py-2 text-[13.5px] text-nt-ink3">{t("slash.empty")}</div>
          ) : (
            items.map((item, i) => (
              <div
                key={item.id}
                id={`${uid}-opt-${i}`}
                role="option"
                aria-selected={i === sel}
                onMouseEnter={() => setSel(i)}
                onClick={() => choose(item)}
                className={`flex h-[34px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-[550] m-phone:h-11 ${
                  i === sel ? "bg-nt-hover-strong font-bold" : ""
                }`}
              >
                <Icon name={ICONS[item.command]} size={15} />
                <span className="truncate">{t(`slash.${item.labelKey}`)}</span>
              </div>
            ))
          )}
        </div>
      </ThemedLayer>
    </Portal>
  );
}
