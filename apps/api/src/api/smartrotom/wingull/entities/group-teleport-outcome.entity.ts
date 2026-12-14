import { TeleportReason } from './teleport-outcome.entity';

/** What happened to one passenger of a group trip. */
export type PassengerOutcome = 'ok' | 'offline' | 'too_far' | 'unsafe' | 'busy';

export interface PassengerResult {
  uuid: string;
  outcome: PassengerOutcome;
}

/**
 * What the mod's `POST /taxi/teleport-group` answered.
 *
 * `ok: true` means the driver travelled; each passenger then carries their own outcome, because a
 * left-behind passenger is not a failed trip. `ok: false` carries the driver's refusal with the
 * same reasons as a solo teleport (nobody moved), plus `not_available` for a jar older than the
 * route, so the caller can tell "no group trips here" from "unknown stop".
 */
export type GroupTeleportOutcome =
  | { ok: true; passengers: PassengerResult[] }
  | {
      ok: false;
      reason: TeleportReason | 'not_available';
      status: number;
      message: string;
    };
