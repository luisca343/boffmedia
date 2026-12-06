"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { HoverCard } from "@boffmedia/ui";
import { useToolT } from "../i18n";
import {
  blockTextureUrls,
  placeholderColor,
  placeholderGlyph,
} from "../engine/textures/blockTexture";
import { useTextureLoader } from "../engine/render";

/** One key/value line in the hover-preview card (e.g. a blockstate or count). */
export interface PreviewRow {
  label: string;
  value: string;
}

export interface BlockThumbProps {
  blockId: string;
  /** Registry version the block belongs to — selects the texture mirror ref. */
  version?: string;
  /** Worker registry id holding this block — used to fetch modded textures. */
  registryId?: string;
  /** Pixel size of the (square) tile. Defaults to 36. */
  size?: number;
  /** Optional ring color class (e.g. status accent). */
  ringClassName?: string;
  className?: string;
  /**
   * Defer loading (both the `<img>` and any worker texture fetch) until the tile
   * scrolls into view. Use in long virtualised-feeling lists (e.g. the block
   * picker dropdown) so opening a registry with thousands of blocks doesn't fire
   * thousands of texture loads at once.
   */
  lazy?: boolean;
  /**
   * Show a large floating preview card on hover (block texture blown up + name +
   * data rows). On by default; pass `false` to opt out. Works in any layout — the
   * card is `position: fixed` so it escapes list/panel overflow.
   */
  preview?: boolean;
  /** Extra data rows shown under the name in the hover preview (states, count…). */
  previewRows?: PreviewRow[];
}

function isVanillaId(blockId: string): boolean {
  return blockId.startsWith("minecraft:") || !blockId.includes(":");
}

/**
 * Visual tile for a single block. Vanilla blocks try the ordered texture mirror
 * candidates (see {@link blockTextureUrls}); modded blocks fetch their texture
 * (extracted from the JAR at scan time) from the worker via the registry id. On
 * any miss — or while a mod texture is loading-then-absent — it renders a
 * deterministic colored placeholder with the block's initial.
 */
const PREVIEW_IMG = 132;

export function BlockThumb({
  blockId,
  version,
  registryId,
  size = 36,
  ringClassName,
  className,
  lazy = false,
  preview = true,
  previewRows,
}: BlockThumbProps) {
  const vanilla = isVanillaId(blockId);
  const loadModTexture = useTextureLoader();

  // Visibility gate. When `lazy`, stays false until the tile scrolls into view;
  // once visible it latches true so the texture isn't dropped on scroll-away.
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!lazy);
  useEffect(() => {
    if (!lazy || visible) return;
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "64px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [lazy, visible]);

  // Vanilla: ordered CDN candidates walked via <img> onError.
  const candidates = useMemo(
    () => (vanilla ? blockTextureUrls(blockId, version) : []),
    [vanilla, blockId, version],
  );
  const [attempt, setAttempt] = useState(0);

  // Modded: single data URL fetched from the worker. `undefined` = still loading.
  const [modUrl, setModUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (vanilla || !visible || !registryId || !loadModTexture) {
      if (vanilla) setModUrl(null);
      return;
    }
    let cancelled = false;
    setModUrl(undefined);
    loadModTexture(registryId, blockId).then((url) => {
      if (!cancelled) setModUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [vanilla, visible, registryId, blockId, loadModTexture]);

  const src = !visible
    ? undefined
    : vanilla
      ? candidates[attempt]
      : (modUrl ?? undefined);
  const pending =
    !vanilla &&
    visible &&
    modUrl === undefined &&
    Boolean(registryId) &&
    Boolean(loadModTexture);
  const showPlaceholder = visible && !pending && !src;

  const imgStyle: CSSProperties = { width: size, height: size, imageRendering: "pixelated" };

  // Hover/focus preview: HoverCard draws it in a body portal (escapes list and
  // panel overflow) and opens it on mouse hover or keyboard focus.
  const colon = blockId.indexOf(":");
  const namespace = colon === -1 ? "minecraft" : blockId.slice(0, colon);
  const name = colon === -1 ? blockId : blockId.slice(colon + 1);
  const t = useToolT("tools.schematicCompat");

  // HoverCard has no Escape handling of its own. Its trigger wrapper is the tab
  // stop, so Escape on it drops focus, which closes the card.
  useEffect(() => {
    if (!preview) return;
    const holder = rootRef.current?.parentElement;
    if (!holder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.activeElement === holder) holder.blur();
    };
    holder.addEventListener("keydown", onKey);
    return () => holder.removeEventListener("keydown", onKey);
  }, [preview]);

  const thumb = (
    <div
      ref={rootRef}
      className={`relative shrink-0 overflow-hidden border border-line/50 ${
        ringClassName ?? ""
      } ${className ?? ""}`}
      style={{ width: size, height: size }}
      title={preview ? undefined : blockId}
    >
      {!visible || pending ? (
        <div className="h-full w-full animate-pulse bg-panel-2/60" />
      ) : showPlaceholder ? (
        <div
          className="flex h-full w-full items-center justify-center text-10 font-bold text-white/90"
          style={{ backgroundColor: placeholderColor(blockId) }}
        >
          {placeholderGlyph(blockId)}
        </div>
      ) : (
        // External media asset (vanilla mirror) or in-worker data URL (mod JAR);
        // plain <img>, no pixel reads.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={vanilla ? `cdn:${attempt}` : "mod"}
          src={src}
          alt={blockId}
          style={imgStyle}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (vanilla) setAttempt((a) => a + 1);
            else setModUrl(null);
          }}
        />
      )}
    </div>
  );

  if (!preview) return thumb;

  return (
    <HoverCard trigger={thumb} aria-label={t("a11y.blockPreview", { block: blockId })}>
      <div className="pointer-events-none flex w-[14.5rem] flex-col gap-2.5">
        <div className="mx-auto overflow-hidden border border-line/60">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt=""
              aria-hidden="true"
              style={{ width: PREVIEW_IMG, height: PREVIEW_IMG, imageRendering: "pixelated" }}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex items-center justify-center text-32 font-bold text-white/90"
              style={{ width: PREVIEW_IMG, height: PREVIEW_IMG, backgroundColor: placeholderColor(blockId) }}
            >
              {placeholderGlyph(blockId)}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="truncate font-mono text-13 font-semibold text-txt">{name}</div>
          <div className="truncate font-mono text-10 text-txt-dim">{namespace}</div>
        </div>
        {previewRows && previewRows.length > 0 ? (
          <div className="flex flex-col gap-1 border-t border-line pt-2">
            {previewRows.map((r) => (
              <div key={r.label} className="flex items-baseline justify-between gap-2 text-10">
                <span className="shrink-0 text-txt-dim">{r.label}</span>
                <span className="min-w-0 truncate font-mono text-txt-muted">{r.value}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </HoverCard>
  );
}
