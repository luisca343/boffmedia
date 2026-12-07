"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useApiError } from "@/hooks/useApiError";
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus";
import { I, cx, useSignInGate } from "../../_components/ui";
import {
  useSavedState,
  useToggleSaved,
  type SavedKind,
} from "../../_hooks/queries";
import { useYouTubePlayer } from "../../_hooks/useYouTubePlayer";
import type { Corto } from "../../_utils/shorts";

/**
 * The one corto on stage (D-52): a 9:16 box with its own IFrame player. It
 * starts muted and plays by itself; the first interaction anywhere in the feed
 * (`interacted`) turns the sound on, and it pauses when the tab is hidden.
 * Pressing the stage plays or pauses.
 */
export function ShortStage({
  corto,
  position,
  total,
  interacted,
  onInteract,
  slide,
}: {
  corto: Corto;
  /** 1-based place in the feed. */
  position: number;
  total: number;
  interacted: boolean;
  onInteract: () => void;
  /** -1 up, 1 down, 0 none: the direction the stage slides in from. */
  slide: -1 | 0 | 1;
}) {
  const t = useTranslations("mewtube.shorts");
  const hostRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const player = useYouTubePlayer(corto.id, hostRef);
  const latest = useRef(player);
  const interactedRef = useRef(interacted);
  useEffect(() => {
    latest.current = player;
    interactedRef.current = interacted;
  });

  // Muted autostart: mute first, then play, so the browser lets it begin.
  const { ready } = player;
  useEffect(() => {
    if (!ready) return;
    const p = latest.current;
    if (!interactedRef.current && !p.muted) p.toggleMute();
    p.toggle();
  }, [ready, corto.id]);

  // The first interaction turns the sound on.
  useEffect(() => {
    if (interacted && latest.current.muted) latest.current.toggleMute();
  }, [interacted]);

  // A hidden tab stops the corto (RF-35); coming back leaves it paused.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && latest.current.playing) latest.current.toggle();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  // The swap slides in, unless the viewer asked for less motion.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || slide === 0 || typeof box.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.animate(
      [
        { transform: `translateY(${slide * 28}px)`, opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 180, easing: "ease-out" },
    );
  }, [corto.id, slide]);

  const pct = total > 0 ? Math.round((position / total) * 100) : 0;
  return (
    <div
      ref={boxRef}
      className="relative aspect-[9/16] w-mtb-short max-h-mtb-player overflow-hidden rounded-mtb-2xl bg-mtb-raised mtb-short:w-mtb-short-tight mtb-short:max-h-mtb-short-tight"
    >
      {corto.thumb && (
        <img
          src={corto.thumb}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <div
        ref={hostRef}
        className="absolute inset-0 overflow-hidden bg-black [&_iframe]:h-full [&_iframe]:w-full"
      />
      <button
        type="button"
        aria-label={player.playing ? t("pause") : t("play")}
        onClick={() => {
          onInteract();
          player.toggle();
        }}
        className="absolute inset-0 rounded-mtb-2xl"
      />
      <div
        role="img"
        aria-label={t("position", { n: position, total })}
        className="pointer-events-none absolute left-3.5 right-3.5 top-3.5 h-1 rounded-full bg-white/30"
      >
        <span
          className="block h-1 rounded-full bg-mtb-accent"
          style={{ width: `${pct}%` }}
        />
      </div>
      {player.muted && !player.error && (
        <button
          type="button"
          onClick={onInteract}
          className="absolute bottom-3.5 left-3.5 flex h-10 items-center gap-2 rounded-mtb-lg bg-mtb-bg px-3.5 font-mtb text-mtb-meta font-semibold text-mtb-ink"
        >
          <I.mute size={16} />
          {t("unmute")}
        </button>
      )}
      {player.error && (
        <p
          className="absolute inset-x-4 bottom-4 m-0 rounded-mtb-lg bg-mtb-bg px-4 py-3 text-mtb-body text-mtb-ink-2"
          role="alert"
        >
          {t("unavailable")}
        </p>
      )}
    </div>
  );
}

const TILE =
  "flex w-16 shrink-0 flex-col items-center justify-center gap-[5px] rounded-mtb-2xl bg-mtb-surface px-1 text-center font-mtb text-mtb-small font-medium leading-[1.1] transition-colors";
const INK = "text-mtb-ink hover:text-mtb-accent-text";
const INK_ON = "text-mtb-accent-text";

/** Me gusta or Guardar (= Ver más tarde): the same optimistic toggle and toast as the watch page, in the 64 px tile. */
function SaveTile({ videoId, kind }: { videoId: string; kind: SavedKind }) {
  const t = useTranslations("mewtube.library");
  const ts = useTranslations("mewtube.shorts");
  const errorText = useApiError();
  const gate = useSignInGate();
  const state = useSavedState(videoId);
  const toggle = useToggleSaved(kind);
  const on = state.data?.[kind] ?? false;

  const change = (next: boolean, withUndo: boolean) => {
    toggle.mutate(
      { videoId, on: next },
      {
        onSuccess: () => {
          if (!withUndo) return;
          showToast({
            message:
              kind === "later"
                ? t(next ? "laterOn" : "laterOff")
                : t(next ? "likedOn" : "likedOff"),
            action: { label: t("undo"), run: () => change(!next, false) },
          });
        },
        onError: (error) =>
          showToast({ message: errorText(error, t("saveError")) }),
      },
    );
  };

  const icon =
    kind === "later" ? (
      on ? (
        <I.check size={20} />
      ) : (
        <I.clock size={20} />
      )
    ) : (
      <I.heart size={20} filled={on} />
    );
  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        onClick={() => gate.run(() => change(!on, true))}
        className={cx(TILE, "h-16 mtb-short:h-12", on ? INK_ON : INK)}
      >
        {icon}
        {kind === "later" ? ts("save") : t("liked")}
      </button>
      {gate.dialog}
    </>
  );
}

function CopyTile({ url }: { url: string }) {
  const t = useTranslations("mewtube.shorts");
  const [status, setStatus] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    let next: "done" | "failed" = "done";
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      next = "failed";
    }
    setStatus(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        className={cx(TILE, "h-16 mtb-short:h-12", INK)}
      >
        <I.link size={20} />
        {status === "done"
          ? t("copiedShort")
          : status === "failed"
            ? t("copyFailedShort")
            : t("copy")}
      </button>
      <span role="status" className="sr-only">
        {status === "done"
          ? t("copied")
          : status === "failed"
            ? t("copyFailed")
            : ""}
      </span>
    </>
  );
}

/** The action column beside the stage: three 64 px tiles, then Anterior and Siguiente. */
export function ShortActions({
  corto,
  url,
  canPrev,
  canNext,
  onPrev,
  onNext,
}: {
  corto: Corto;
  url: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const t = useTranslations("mewtube.shorts");
  return (
    <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-2.5 self-stretch mtb-short:gap-2">
      <SaveTile key={`liked-${corto.id}`} videoId={corto.id} kind="liked" />
      <SaveTile key={`later-${corto.id}`} videoId={corto.id} kind="later" />
      <CopyTile key={`copy-${corto.id}`} url={url} />
      <span aria-hidden="true" className="h-6 mtb-short:hidden" />
      <button
        type="button"
        aria-label={t("prev")}
        disabled={!canPrev}
        onClick={onPrev}
        className={cx(
          TILE,
          INK,
          "h-12 mtb-short:h-10 disabled:cursor-not-allowed disabled:opacity-mtb-disabled",
        )}
      >
        <I.chevron size={20} className="-rotate-90" />
      </button>
      <button
        type="button"
        aria-label={t("next")}
        disabled={!canNext}
        onClick={onNext}
        className="flex h-12 w-16 shrink-0 items-center mtb-short:h-10 justify-center rounded-mtb-2xl bg-mtb-accent text-mtb-accent-ink transition-colors hover:bg-mtb-accent-hover active:bg-mtb-accent-pressed disabled:cursor-not-allowed disabled:opacity-mtb-disabled"
      >
        <I.chevron size={20} className="rotate-90" />
      </button>
    </div>
  );
}
