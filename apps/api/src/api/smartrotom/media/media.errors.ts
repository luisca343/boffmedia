import { DomainError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';

/** 503: an upstream (or its credentials) is not available. */
export class MediaUnavailableError extends DomainError {
  readonly statusCode = 503;
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** 422: the request is well formed but names something that does not exist. */
export class MediaUnprocessableError extends DomainError {
  readonly statusCode = 422;
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}

