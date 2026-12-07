import type { Video } from "../types";
import { durationSeconds, videoIdOf } from "../_utils/youtube";
import {
  SHORTS_CAP,
  UPLOADS_PER_CHANNEL,
  isShortDuration,
  mergeShorts,
  newestFirst,
  recentFollowIds,
  serverShorts,
  type Corto,
} from "../_utils/shorts";
import {
  latestUploadIds,
  uploadsPlaylists,
  videosByIds,
} from "./youtubeService";

export { mergeShorts, serverShorts };

function thumbOfVideo(v: Video): string | undefined {
  const t = v.snippet.thumbnails;
  return (t.medium ?? t.high ?? t.default)?.url;
}

function toCorto(v: Video): Corto | null {
  const durationSec = durationSeconds(v.contentDetails?.duration);
  if (!isShortDuration(durationSec)) return null;
  return {
    id: videoIdOf(v),
    title: v.snippet.title,
    channelId: v.snippet.channelId,
    channelTitle: v.snippet.channelTitle,
    publishedAt: v.snippet.publishedAt,
    thumb: thumbOfVideo(v),
    description: v.snippet.description,
    durationSec,
    server: false,
  };
}

/**
 * Siguiendo (D-52): the uploads of the 10 most recently followed YouTube
 * channels that last 60 s or less, newest first. Quota: 1 channels.list + one
 * playlistItems per channel + one videos.list per 50 ids, so at most 14 units.
 * A channel whose uploads cannot be read is skipped; when none can be read the
 * first failure is thrown, so an outage never reads as "no cortos".
 */
export async function followedShorts(
  follows: Array<{ channelId: string; createdAt?: string }>,
): Promise<Corto[]> {
  const channelIds = recentFollowIds(follows);
  if (channelIds.length === 0) return [];
  const playlists = await uploadsPlaylists(channelIds);
  const ids = channelIds
    .map((id) => playlists[id])
    .filter((id): id is string => Boolean(id));
  if (ids.length === 0) return [];
  const reads = await Promise.allSettled(
    ids.map((id) => latestUploadIds(id, UPLOADS_PER_CHANNEL)),
  );
  const failed = reads.filter(
    (r): r is PromiseRejectedResult => r.status === "rejected",
  );
  if (failed.length === reads.length) throw failed[0].reason;
  const videoIds = reads.flatMap((r) =>
    r.status === "fulfilled" ? r.value : [],
  );
  const videos = await videosByIds(videoIds);
  return videos
    .map(toCorto)
    .filter((c): c is Corto => c !== null)
    .sort(newestFirst)
    .slice(0, SHORTS_CAP);
}
