"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Portal, Icon } from "../ui";
import { ThemedLayer } from "../ui/ThemedLayer";
import { MARKERS, type MarkerKey } from "../../_utils/colors";
import { place, type Rect } from "./bubblePlacement";

// The format bubble (RF-08): bold, underline, strike, rotulador, heading toggle, clear. It follows
// a non-empty selection inside the editor and is placed by place(): above the selection when there
// is room, else below, so it never covers the text being formatted (854x480 and phone included).
// The prebuilt bundle has no Italic or Link plugin, so neither is offered.
// Keyboard: Alt+F10 moves focus into the bubble; arrows move between buttons; Esc returns to the text.

type Editor = any;

const markClass = (m: MarkerKey) => `nt-mk-${m}`;
const FALLBACK = { w: 232, h: 40 };

interface State {
  rect: Rect;
  bold: boolean;
  underline: boolean;
  strike: boolean;
  heading: boolean;
  marked: boolean;
}

function readState(editor: Editor, marker: MarkerKey): State | null {
  const sel = editor.model.document.selection;
  if (sel.isCollapsed) return null;
  const range = sel.getFirstRange();
  const view = editor.editing.view;
  let rect: Rect | null = null;
  try {
    const domRange = view.domConverter.viewRangeToDom(editor.editing.mapper.toViewRange(range));
    const b = domRange.getBoundingClientRect();
    if (b.width || b.height) rect = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
  } catch {
    /* the selection is mid-update; the next change re-reads it */
  }
  if (!rect) return null;
  const mark = sel.getAttribute("htmlMark");
  const heading = editor.commands.get("heading")?.value;
  return {
    rect,
    bold: !!editor.commands.get("bold")?.value,
    underline: !!editor.commands.get("underline")?.value,
    strike: !!editor.commands.get("strikethrough")?.value,
    heading: typeof heading === "string" && heading.startsWith("heading"),
    marked: !!mark?.classes?.includes(markClass(marker)),
  };
}

export function SelectionBubble({ editor, marker }: { editor: Editor | null; marker: MarkerKey }) {
  const t = useTranslations("notas");
  const [st, setSt] = useState<State | null>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  const refresh = useCallback(() => {
    if (!editor) return;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const inBubble = !!bar.current && bar.current.contains(document.activeElement);
      if (!editor.ui.focusTracker.isFocused && !inBubble) return setSt(null);
      setSt(readState(editor, marker));
    });
  }, [editor, marker]);

  useEffect(() => {
    if (!editor) return;
    const sel = editor.model.document.selection;
    sel.on("change:range", refresh);
    sel.on("change:attribute", refresh);
    editor.model.document.on("change:data", refresh);
    editor.ui.focusTracker.on("change:isFocused", refresh);
    // Alt+F10: the standard "go to the toolbar" key.
    editor.keystrokes.set("Alt+F10", (_d: unknown, stop: () => void) => {
      if (!bar.current) return;
      stop();
      bar.current.querySelector<HTMLElement>("button")?.focus();
    });
    window.addEventListener("scroll", refresh, true);
    window.addEventListener("resize", refresh);
    return () => {
      cancelAnimationFrame(raf.current);
      sel.off("change:range", refresh);
      sel.off("change:attribute", refresh);
      editor.model.document.off("change:data", refresh);
      editor.ui.focusTracker.off("change:isFocused", refresh);
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener("resize", refresh);
    };
  }, [editor, refresh]);

  useLayoutEffect(() => {
    if (!st) return setAt(null);
    const size = bar.current ? { w: bar.current.offsetWidth, h: bar.current.offsetHeight } : FALLBACK;
    const p = place(st.rect, { w: window.innerWidth, h: window.innerHeight }, size, { gap: 8, margin: 8, topInset: 8 });
    setAt((prev) => (prev && prev.x === p.x && prev.y === p.y ? prev : { x: p.x, y: p.y }));
  }, [st]);

  if (!editor || !st) return null;

  const done = () => {
    editor.editing.view.focus();
    refresh();
  };
  const exec = (name: string, opts?: Record<string, unknown>) => {
    editor.execute(name, opts);
    done();
  };
  const toggleMark = () => {
    editor.model.change((writer: any) => {
      const sel = editor.model.document.selection;
      const ranges = editor.model.schema.getValidRanges(sel.getRanges(), "htmlMark");
      for (const r of ranges) {
        if (st.marked) writer.removeAttribute("htmlMark", r);
        else writer.setAttribute("htmlMark", { classes: [markClass(marker)] }, r);
      }
    });
    done();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const btns = Array.from(bar.current?.querySelectorAll<HTMLElement>("button") ?? []);
    const i = btns.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      done();
      return;
    }
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % btns.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + btns.length) % btns.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = btns.length - 1;
    if (n >= 0) {
      e.preventDefault();
      btns[n].focus();
    }
  };

  const btn =
    "inline-flex h-[30px] min-w-[30px] items-center justify-center rounded-[7px] px-[7px] text-[13.5px] font-bold text-inherit hover:bg-[rgb(128_128_128/.35)] aria-pressed:bg-[rgb(128_128_128/.5)] m-phone:h-10 m-phone:min-w-10";

  return (
    <Portal>
      <ThemedLayer>
        <div
          ref={bar}
          role="toolbar"
          aria-label={t("bubble.label")}
          // Keep the selection: pressing a button must not blur the editor.
          onMouseDown={(e) => e.preventDefault()}
          onKeyDown={onKeyDown}
          className="fixed z-[90] flex gap-px rounded-[10px] bg-nt-ink p-1 text-nt-paper shadow-[var(--nt-shadow)]"
          style={{ left: at?.x ?? st.rect.left, top: at?.y ?? st.rect.top, visibility: at ? "visible" : "hidden" }}
        >
          <button type="button" className={btn} aria-label={t("bubble.bold")} title={t("bubble.bold")} aria-pressed={st.bold} onClick={() => exec("bold")}>
            <Icon name="bold" size={15} />
          </button>
          <button type="button" className={btn} aria-label={t("bubble.underline")} title={t("bubble.underline")} aria-pressed={st.underline} onClick={() => exec("underline")}>
            <Icon name="underline" size={15} />
          </button>
          <button type="button" className={btn} aria-label={t("bubble.strike")} title={t("bubble.strike")} aria-pressed={st.strike} onClick={() => exec("strikethrough")}>
            <Icon name="strike" size={15} />
          </button>
          <button type="button" className={`${btn} gap-1.5`} aria-label={t("bubble.highlight")} title={t("bubble.highlight")} aria-pressed={st.marked} onClick={toggleMark}>
            <Icon name="pencil" size={15} />
            <span
              aria-hidden="true"
              className="inline-block h-[13px] w-[7px] -rotate-[8deg] rounded-[3px_5px_4px_6px]"
              style={{ background: `rgb(${MARKERS[marker].rgb})` }}
            />
          </button>
          <button
            type="button"
            className={btn}
            aria-label={t("bubble.heading")}
            title={t("bubble.heading")}
            aria-pressed={st.heading}
            onClick={() => exec("heading", { value: st.heading ? "paragraph" : "heading2" })}
          >
            <Icon name="h-2" size={15} />
          </button>
          <button type="button" className={btn} aria-label={t("bubble.clear")} title={t("bubble.clear")} onClick={() => exec("removeFormat")}>
            <span aria-hidden="true" className="font-nt-mono text-xs">
              T×
            </span>
          </button>
        </div>
      </ThemedLayer>
    </Portal>
  );
}
