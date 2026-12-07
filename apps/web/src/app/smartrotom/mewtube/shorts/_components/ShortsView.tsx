"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useFollows } from "@/components/smartrotom/behavior/media/libraryQueries";
import {
  mediaQueryOptions,
  toRegionState,
  type QueryLike,
  type RegionState,
} from "@/components/smartrotom/behavior/media/regionState";
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity";
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline";
import { RegionPanel } from "../../_components/RegionPanel";
import { useTubePlayer } from "../../_components/player/TubePlayerProvider";
import {
  Avatar,
  Button,
  Chip,
  FollowButton,
  ServerTag,
  SignInPrompt,
  Skeleton,
  StatePanel,
  cx,
} from "../../_components/ui";
import { useServerRails } from "../../_hooks/queries";
import { useChannelAvatars, useVideo } from "../../_hooks/useYoutube";
import {
  followedShorts,
  mergeShorts,
  serverShorts,
} from "../../_services/shorts";
import {
  SHORTS_SOURCES,
  indexOfCorto,
  keyDelta,
  otherSource,
  parseSource,
  recentFollowIds,
  stepIndex,
  upNext,
  wheelAllowed,
  type Corto,
  type ShortsSource,
} from "../../_utils/shorts";
import { MEWTUBE_BASE, channelAvatarOf } from "../../_utils/youtube";
import { ShortActions, ShortStage } from "./ShortStage";

const TEN_MINUTES = 10 * 60_000;
const SHORTS_BASE = `${MEWTUBE_BASE}/shorts`;

const shortsHref = (src: ShortsSource, id?: string) =>
  `${SHORTS_BASE}?src=${src}${id ? `&v=${encodeURIComponent(id)}` : ""}`;

type Feed =
  | {
      kind: "identity";
      identity: Exclude<
        ReturnType<typeof useMediaIdentity>,
        { kind: "player" }
      >;
    }
  | {
      kind: "region";
      state: RegionState;
      list: Corto[];
      /** Siguiendo with no followed channel at all: the empty line must not talk about their uploads. */
      noFollows?: boolean;
    };

/**
 * The cortos of one source. Del servidor reads the rails the Home already
 * holds; Siguiendo reads the followed channels (D-52, 10 min cache) and needs a
 * player; Para ti merges both and, without a player, is the server's alone.
 * A failed source never turns into an empty list.
 */
function useShortsFeed(src: ShortsSource): Feed {
  const identity = useMediaIdentity();
  const online = useOnline();
  const rails = useServerRails();
  const follows = useFollows("youtube");
  const isPlayer = identity.kind === "player";
  const followList = follows.data;
  const key = useMemo(
    () => recentFollowIds(followList ?? []).join(","),
    [followList],
  );
  const followed = useQuery({
    queryKey: ["yt", "shorts", "following", identity.uuid, key],
    queryFn: () => followedShorts(followList ?? []),
    enabled: isPlayer && src !== "server" && follows.isSuccess,
    ...mediaQueryOptions,
    staleTime: TEN_MINUTES,
  });
  const server = useMemo(
    () => (rails.data ? serverShorts(rails.data) : undefined),
    [rails.data],
  );

  const followingPart: QueryLike = {
    status:
      follows.status === "error"
        ? "error"
        : follows.isSuccess
          ? followed.status
          : "pending",
    data: followed.data,
    error: follows.status === "error" ? follows.error : followed.error,
    refetch: () =>
      follows.status === "error" ? follows.refetch() : followed.refetch(),
  };
  const serverPart: QueryLike = {
    status: rails.status,
    data: server,
    error: rails.error,
    refetch: rails.refetch,
  };

  if (src === "following") {
    if (!isPlayer)
      return {
        kind: "identity",
        identity: identity as Exclude<typeof identity, { kind: "player" }>,
      };
    const list = followed.data ?? [];
    return {
      kind: "region",
      state: toRegionState(followingPart, list.length === 0, online),
      list,
      noFollows: follows.isSuccess && (followList?.length ?? 0) === 0,
    };
  }
  if (src === "server") {
    const list = server ?? [];
    return {
      kind: "region",
      state: toRegionState(serverPart, list.length === 0, online),
      list,
    };
  }
  const parts = isPlayer ? [serverPart, followingPart] : [serverPart];
  const hasData = parts.some((p) => p.data !== undefined);
  const list = hasData ? mergeShorts(server ?? [], followed.data ?? []) : [];
  const failed = parts.find((p) => p.status === "error");
  const merged: QueryLike = {
    status: hasData
      ? "success"
      : failed
        ? "error"
        : parts.every((p) => p.status === "success")
          ? "success"
          : "pending",
    data: hasData ? list : undefined,
    error: failed?.error,
    refetch: () =>
      parts.filter((p) => p.status === "error").forEach((p) => p.refetch()),
  };
  return {
    kind: "region",
    state: toRegionState(merged, list.length === 0, online),
    list,
  };
}

function Chips({ src }: { src: ShortsSource }) {
  const t = useTranslations("mewtube.shorts");
  const router = useRouter();
  return (
    <div
      role="group"
      aria-label={t("chipsLabel")}
      className="flex flex-wrap gap-2"
    >
      {SHORTS_SOURCES.map((s) => (
        <Chip
          key={s}
          pressed={src === s}
          onClick={() => src !== s && router.push(shortsHref(s))}
        >
          {t(`source.${s}`)}
        </Chip>
      ))}
    </div>
  );
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/** Title, channel row with Seguir, and the description of the corto on stage. */
function ShortText({ corto }: { corto: Corto }) {
  const t = useTranslations("mewtube.shorts");
  const avatars = useChannelAvatars([corto.channelId]);
  const details = useVideo(corto.id, !corto.description);
  const channel = avatars.data?.[corto.channelId];
  const description = corto.description ?? details.data?.snippet.description;
  return (
    <>
      {corto.server && <ServerTag label={t("serverTag")} />}
      <h1 className="m-0 font-mtb-display text-mtb-title text-mtb-ink [text-wrap:balance]">
        {corto.title}
      </h1>
      <div className="flex items-center gap-3">
        <Link
          href={`${MEWTUBE_BASE}/channel/${corto.channelId}`}
          className="group flex min-w-0 flex-1 items-center gap-3"
        >
          <Avatar
            kind="external"
            size={48}
            src={channel ? channelAvatarOf(channel) : undefined}
            name={corto.channelTitle}
            decorative
          />
          <span className="min-w-0 truncate font-mtb-display text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
            {corto.channelTitle}
          </span>
        </Link>
        <FollowButton channelId={corto.channelId} className="shrink-0" />
      </div>
      {description && (
        <p className="m-0 line-clamp-4 whitespace-pre-line text-mtb-body text-mtb-ink-2">
          {description}
        </p>
      )}
    </>
  );
}

function UpNext({
  items,
  src,
  onPick,
}: {
  items: Corto[];
  src: ShortsSource;
  onPick: () => void;
}) {
  const t = useTranslations("mewtube.shorts");
  if (items.length === 0) return null;
  return (
    <section
      aria-labelledby="mtb-shorts-next"
      className="flex min-w-0 max-w-[320px] flex-[1_1_220px] flex-col gap-3.5 mtb-short:max-h-mtb-short-tight mtb-short:flex-[1_1_180px] mtb-short:overflow-y-auto"
    >
      <h2
        id="mtb-shorts-next"
        className="m-0 font-mtb-display text-mtb-h4 text-mtb-ink"
      >
        {t("upNext")}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
        {items.map((c) => (
          <li key={c.id}>
            <Link
              href={shortsHref(src, c.id)}
              onClick={onPick}
              className="group flex items-center gap-3.5"
            >
              <span className="h-[121px] w-[68px] shrink-0 overflow-hidden rounded-mtb-lg bg-mtb-raised">
                {c.thumb && (
                  <img
                    src={c.thumb}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="line-clamp-2 font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
                  {c.title}
                </span>
                <span className="text-mtb-small text-mtb-ink-3">
                  {c.channelTitle}
                </span>
                <span
                  className={cx(
                    "text-mtb-small",
                    c.server ? "text-mtb-accent-text" : "text-mtb-ink-3",
                  )}
                >
                  {c.server ? t("fromServer") : t("fromYoutube")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Cortos (D-52): one 9:16 corto on stage, arrows, Page keys and the wheel
 * (one step per 400 ms) to move while focus is inside the feed, Anterior and
 * Siguiente, and "A continuación". The URL holds the source and the corto.
 */
export function ShortsView() {
  const t = useTranslations("mewtube.shorts");
  const router = useRouter();
  const params = useSearchParams();
  const src = parseSource(params.get("src"));
  const vParam = params.get("v");
  const feed = useShortsFeed(src);
  const { close } = useTubePlayer();
  const [interacted, setInteracted] = useState(false);
  const [slide, setSlide] = useState<-1 | 0 | 1>(0);
  const regionRef = useRef<HTMLDivElement>(null);
  const lastWheel = useRef<number | null>(null);

  // One audio source (B-48): the docked player gives way to the corto.
  const closed = useRef(false);
  useEffect(() => {
    if (closed.current) return;
    closed.current = true;
    close();
  }, [close]);

  const list = feed.kind === "region" ? feed.list : [];
  const ready =
    feed.kind === "region" && feed.state.kind === "ready" && list.length > 0;
  const index = indexOfCorto(list, vParam);
  const corto = ready ? list[index] : undefined;
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  });

  // The URL always names the corto on stage.
  const currentId = corto?.id;
  useEffect(() => {
    if (currentId && vParam !== currentId)
      router.replace(shortsHref(src, currentId), { scroll: false });
  }, [currentId, vParam, src, router]);

  const step = (delta: -1 | 1) => {
    const next = stepIndex(indexRef.current, delta, list.length);
    if (next === indexRef.current || !list[next]) return;
    indexRef.current = next;
    setSlide(delta);
    router.replace(shortsHref(src, list[next].id), { scroll: false });
  };
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });

  // The wheel is not passive here so a step can keep the page still; it only counts while focus is in the feed.
  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!el.contains(document.activeElement) || Math.abs(e.deltaY) < 4)
        return;
      e.preventDefault();
      const now = Date.now();
      if (!wheelAllowed(lastWheel.current, now)) return;
      lastWheel.current = now;
      setInteracted(true);
      stepRef.current(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ready]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isTextField(e.target)) return;
    setInteracted(true);
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const delta = keyDelta(e.key);
    if (delta === 0) return;
    e.preventDefault();
    step(delta);
  };

  const shell =
    "mx-auto flex min-h-full w-full max-w-mtb-page flex-col gap-6 px-mtb-gutter py-5";

  if (feed.kind === "identity") {
    return (
      <div className={shell}>
        {/* With no corto on stage there is no title h1; the page still needs one. */}
        <h1 className="sr-only">{t("feedLabel")}</h1>
        <Chips src={src} />
        <SignInPrompt kind={feed.identity.kind} />
      </div>
    );
  }
  const { state } = feed;
  if (!ready || !corto) {
    const other = otherSource(src);
    return (
      <div className={shell}>
        {/* With no corto on stage there is no title h1; the page still needs one. */}
        <h1 className="sr-only">{t("feedLabel")}</h1>
        <Chips src={src} />
        {state.kind === "loading" && (
          <div
            role="status"
            aria-busy="true"
            aria-label={t("loading")}
            className="flex flex-wrap justify-center gap-8 pt-6"
          >
            <Skeleton className="aspect-[9/16] w-mtb-short max-h-mtb-player rounded-mtb-2xl mtb-short:w-mtb-short-tight mtb-short:max-h-mtb-short-tight" />
          </div>
        )}
        {(state.kind === "error" || state.kind === "offline") && (
          <RegionPanel state={state} />
        )}
        {state.kind === "empty" && (
          <StatePanel
            kind="empty"
            title={t("emptyTitle")}
            body={
              feed.kind === "region" && feed.noFollows
                ? t("emptyBody.noFollows")
                : t(`emptyBody.${src}`)
            }
            actions={
              other ? (
                <Button variant="accent" href={shortsHref(other)}>
                  {t(`emptyAction.${other}`)}
                </Button>
              ) : (
                <Button variant="accent" href={MEWTUBE_BASE}>
                  {t("home")}
                </Button>
              )
            }
          />
        )}
      </div>
    );
  }

  const url =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}${SHORTS_BASE}?v=${encodeURIComponent(corto.id)}`;
  return (
    <div className="mx-auto flex min-h-full w-full max-w-mtb-page flex-wrap items-center justify-center gap-x-8 gap-y-6 px-mtb-gutter py-5 mtb-short:flex-nowrap mtb-short:gap-x-5">
      {/* The 854x432 window keeps one row: the stage sets the height and the side columns scroll inside it. */}
      <section className="flex min-w-0 max-w-[380px] flex-[1_1_280px] flex-col gap-5 mtb-short:max-h-mtb-short-tight mtb-short:flex-[1_1_200px] mtb-short:overflow-y-auto">
        <Chips src={src} />
        <ShortText key={corto.id} corto={corto} />
      </section>
      <div
        ref={regionRef}
        role="region"
        aria-label={t("feedLabel")}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={() => setInteracted(true)}
        className="flex items-stretch gap-6 rounded-mtb-2xl"
      >
        <ShortStage
          corto={corto}
          position={index + 1}
          total={list.length}
          interacted={interacted}
          onInteract={() => setInteracted(true)}
          slide={slide}
        />
        <ShortActions
          corto={corto}
          url={url}
          canPrev={index > 0}
          canNext={index < list.length - 1}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
        />
      </div>
      <UpNext
        items={upNext(list, index)}
        src={src}
        onPick={() => setSlide(1)}
      />
    </div>
  );
}
