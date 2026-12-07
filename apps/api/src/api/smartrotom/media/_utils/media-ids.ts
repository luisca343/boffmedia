/** Id shapes per provider and item kind (checked before any upstream call). */

export const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
export const YOUTUBE_CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
export const YOUTUBE_PLAYLIST_ID = /^(PL|UU|OL|FL)[A-Za-z0-9_-]{10,62}$/;
export const TWITCH_USER_ID = /^[0-9]{1,20}$/;
export const TWITCH_LOGIN = /^[A-Za-z0-9_]{1,25}$/;
export const TWITCH_CLIP_SLUG = /^[A-Za-z0-9_-]{1,100}$/;

export const isYoutubeVideoId = (v: string): boolean =>
  YOUTUBE_VIDEO_ID.test(v);
export const isYoutubeChannelId = (v: string): boolean =>
  YOUTUBE_CHANNEL_ID.test(v);
export const isYoutubePlaylistId = (v: string): boolean =>
  YOUTUBE_PLAYLIST_ID.test(v);
export const isTwitchUserId = (v: string): boolean => TWITCH_USER_ID.test(v);
export const isTwitchLogin = (v: string): boolean => TWITCH_LOGIN.test(v);
export const isTwitchClipSlug = (v: string): boolean =>
  TWITCH_CLIP_SLUG.test(v);

const TWITCH_VOD_ID = /^[0-9]{1,20}$/;

/** A followable channel: YouTube UC id, or the numeric Twitch user id. */
export const isChannelId = (provider: string, id: string): boolean =>
  provider === 'youtube'
    ? isYoutubeChannelId(id)
    : provider === 'twitch'
      ? isTwitchUserId(id)
      : false;

/**
 * A history item. YouTube only has videos. Twitch: a stream is its channel
 * (login or numeric id), a clip its slug, a video (VOD) a numeric id.
 */
export const isHistoryItem = (
  provider: string,
  itemKind: string,
  id: string,
): boolean => {
  if (provider === 'youtube') {
    return itemKind === 'video' && isYoutubeVideoId(id);
  }
  if (provider !== 'twitch') return false;
  if (itemKind === 'stream') return isTwitchLogin(id);
  if (itemKind === 'clip') return isTwitchClipSlug(id);
  if (itemKind === 'video') return TWITCH_VOD_ID.test(id);
  return false;
};
