import type { MediaUpstream } from '../media.constants';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { MediaUnavailableError } from '../media.errors';

/**
 * A YouTube or Twitch call failed. Carries the provider and the HTTP status
 * only, never a URL (the YouTube key travels in the query string) or a token.
 */
export class MediaUpstreamError extends Error {
  constructor(
    readonly source: MediaUpstream,
    readonly status: number | null,
    readonly notConfigured = false,
  ) {
    super(
      notConfigured
        ? `${source} credentials are not configured`
        : `${source} request failed (status ${status ?? 'none'})`,
    );
    this.name = 'MediaUpstreamError';
  }
}

/** Coded 503 for an upstream failure; anything else is returned untouched. */
export function mapUpstreamError(error: unknown): unknown {
  if (!(error instanceof MediaUpstreamError)) return error;
  if (error.notConfigured) {
    return new MediaUnavailableError(
      ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED,
      error.message,
    );
  }
  return new MediaUnavailableError(
    error.source === 'youtube'
      ? ApiErrorCode.MEDIA_YOUTUBE_UNAVAILABLE
      : ApiErrorCode.MEDIA_TWITCH_UNAVAILABLE,
    error.message,
  );
}
