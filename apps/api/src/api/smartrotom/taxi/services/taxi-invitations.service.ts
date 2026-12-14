import { randomUUID } from 'crypto';
import {
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PeopleRepository } from '../../gobierno/_shared/people.repository';
import {
  NearbyRider,
  TAXI_RIDER_OUTCOMES,
  TaxiInvitation,
  TaxiNearby,
} from '../entities/taxi.entity';
import { INVITE_RADIUS, MAX_RIDERS } from '../fare';

/** How long a pending invitation can be answered. */
export const INVITE_TTL_MS = 30_000;
/** How long a finished invitation stays readable, so the rider can see their receipt. */
export const INVITE_KEEP_MS = 60_000;
/**
 * How long an ACCEPTED invitation waits for the caller to pay. The 30 s covers the answer; once
 * accepted, the rider is aboard until the caller travels, withdraws or this lapses.
 */
export const ACCEPTED_TTL_MS = 120_000;

type Status = TaxiInvitation['status'];
type Outcome = TaxiInvitation['outcome'];

interface Invitation {
  id: string;
  stopId: string;
  callerUuid: string;
  callerName: string;
  riderUuid: string;
  riderName: string;
  status: Status;
  /** When the current state lapses (pending: answer window; accepted: payment window). */
  expiresAt: number;
  /** When it reached a terminal state; the keep window runs from here. */
  finishedAt: number | null;
  outcome: Outcome;
}

/**
 * Invitations to ride along on a Taxi trip.
 *
 * **Held in memory on purpose.** The API runs as a single instance
 * (docs/runbooks/runbook-api-single-instance.md), so process memory is a correct store for state
 * that lives for 30 seconds; a table would be heavier than the feature. A restart drops pending
 * invitations, which the caller sees as the rider simply not answering.
 *
 * Expiry is checked lazily on every read and write: there is no timer and no cron. Delivery is
 * the rider's Taxi polling `GET /invitations/me` while it is open, plus one game whisper.
 */
@Injectable()
export class TaxiInvitationsService {
  private readonly invitations = new Map<string, Invitation>();

  constructor(
    private readonly logger: Logger,
    private readonly wingull: WingullFacadeService,
    private readonly people: PeopleRepository,
  ) {}

  /** Players near the caller, for the Acompañantes block. Twice the invite radius is shown. */
  async nearby(callerUuid: string): Promise<TaxiNearby> {
    const outcome = await this.wingull.getNearbyPlayers(
      callerUuid,
      INVITE_RADIUS * 2,
    );
    if (!outcome.ok) {
      if (outcome.reason === 'offline') {
        throw new UnprocessableEntityException(
          userError(
            ApiErrorCode.TAXI_PLAYER_OFFLINE,
            `Player ${callerUuid} is not online`,
          ),
        );
      }
      return { available: false, riders: [], inviteRadius: INVITE_RADIUS };
    }
    const riders: NearbyRider[] = outcome.players
      .filter((player) => player.uuid !== callerUuid)
      .map((player) => ({
        uuid: player.uuid,
        name: player.name,
        distance: player.distance,
        canInvite: player.distance <= INVITE_RADIUS,
      }))
      .sort((a, b) => a.distance - b.distance);
    return { available: true, riders, inviteRadius: INVITE_RADIUS };
  }

  async create(
    callerUuid: string,
    riderUuid: string,
    stopId: string,
  ): Promise<TaxiInvitation> {
    if (riderUuid === callerUuid) {
      throw new HttpException(
        'You cannot invite yourself',
        HttpStatus.BAD_REQUEST,
      );
    }
    const stops = await this.wingull.getTaxiStops();
    if (!stops?.some((stop) => stop.id === stopId)) {
      throw new HttpException(
        userError(
          ApiErrorCode.TAXI_STOP_NOT_FOUND,
          `Unknown taxi stop '${stopId}'`,
        ),
        HttpStatus.NOT_FOUND,
      );
    }

    // Checked against the game server's own reading, never a distance the browser reports.
    const near = await this.wingull.getNearbyPlayers(callerUuid, INVITE_RADIUS);
    if (!near.ok) {
      if (near.reason === 'offline') {
        throw new UnprocessableEntityException(
          userError(
            ApiErrorCode.TAXI_PLAYER_OFFLINE,
            `Player ${callerUuid} is not online`,
          ),
        );
      }
      throw new ServiceUnavailableException(
        userError(
          ApiErrorCode.TAXI_SERVER_BUSY,
          'Nearby players are not available',
        ),
      );
    }
    const rider = near.players.find((player) => player.uuid === riderUuid);
    if (!rider) {
      throw new HttpException(
        'That player is not close enough',
        HttpStatus.CONFLICT,
      );
    }

    this.sweep();
    let live = 0;
    for (const existing of this.invitations.values()) {
      if (existing.riderUuid === riderUuid && existing.status === 'pending') {
        throw new HttpException(
          'That player already has an invitation',
          HttpStatus.CONFLICT,
        );
      }
      if (
        existing.callerUuid === callerUuid &&
        (existing.status === 'pending' || existing.status === 'accepted')
      ) {
        live += 1;
      }
    }
    if (live >= MAX_RIDERS) {
      throw new HttpException(
        `At most ${MAX_RIDERS} riders per trip`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const names = await this.people.findUsernames([callerUuid, riderUuid]);
    const callerName = names.get(callerUuid) ?? 'Alguien';
    const invitation: Invitation = {
      id: randomUUID(),
      stopId,
      callerUuid,
      callerName,
      riderUuid,
      riderName: names.get(riderUuid) ?? rider.name,
      status: 'pending',
      expiresAt: Date.now() + INVITE_TTL_MS,
      finishedAt: null,
      outcome: null,
    };
    this.invitations.set(invitation.id, invitation);

    // Courtesy, not correctness: the invitation exists whether or not the whisper lands.
    try {
      await this.wingull.sendMessage(
        riderUuid,
        `${callerName} te invita al taxi: abre Taxi en tu SmartRotom (30 s)`,
      );
    } catch (error: any) {
      this.logger.warn(
        `Taxi: could not whisper the invitation to ${riderUuid}: ${error.message}`,
      );
    }
    return this.view(invitation);
  }

  /** Everything the player is part of, as caller or rider; withdrawn ones are not shown. */
  listFor(uuid: string): TaxiInvitation[] {
    this.sweep();
    return [...this.invitations.values()]
      .filter(
        (invitation) =>
          (invitation.riderUuid === uuid || invitation.callerUuid === uuid) &&
          invitation.status !== 'withdrawn',
      )
      .sort((a, b) => a.expiresAt - b.expiresAt)
      .map((invitation) => this.view(invitation));
  }

  /** Only the invited rider answers. A gone invitation is a 410, whatever made it gone. */
  respond(id: string, riderUuid: string, accept: boolean): TaxiInvitation {
    this.sweep();
    const invitation = this.invitations.get(id);
    if (!invitation) throw this.gone();
    if (invitation.riderUuid !== riderUuid) {
      throw new HttpException(
        'This invitation is not yours',
        HttpStatus.FORBIDDEN,
      );
    }
    if (invitation.status !== 'pending') throw this.gone();

    const now = Date.now();
    if (accept) {
      invitation.status = 'accepted';
      invitation.expiresAt = now + ACCEPTED_TTL_MS;
    } else {
      invitation.status = 'declined';
      invitation.finishedAt = now;
    }
    return this.view(invitation);
  }

  /** Only the caller withdraws. Withdrawing something already over is a no-op. */
  withdraw(id: string, callerUuid: string): void {
    this.sweep();
    const invitation = this.invitations.get(id);
    if (!invitation) return;
    if (invitation.callerUuid !== callerUuid) {
      throw new HttpException(
        'This invitation is not yours',
        HttpStatus.FORBIDDEN,
      );
    }
    if (invitation.status === 'pending' || invitation.status === 'accepted') {
      invitation.status = 'withdrawn';
      invitation.finishedAt = Date.now();
    }
  }

  /** The riders who accepted this caller's invitation for this stop and are still aboard. */
  acceptedFor(callerUuid: string, stopId: string): TaxiInvitation[] {
    return this.acceptedRaw(callerUuid, stopId).map((invitation) =>
      this.view(invitation),
    );
  }

  /** Records how a rider fared once the caller travelled; the rider reads it as their receipt. */
  complete(id: string, outcome: (typeof TAXI_RIDER_OUTCOMES)[number]): void {
    const invitation = this.invitations.get(id);
    if (!invitation) return;
    invitation.status = 'done';
    invitation.outcome = outcome;
    invitation.finishedAt = Date.now();
  }

  private acceptedRaw(callerUuid: string, stopId: string): Invitation[] {
    this.sweep();
    return [...this.invitations.values()].filter(
      (invitation) =>
        invitation.callerUuid === callerUuid &&
        invitation.stopId === stopId &&
        invitation.status === 'accepted',
    );
  }

  /** Lazy expiry and cleanup: runs on every read and write, so no timer is needed. */
  private sweep(): void {
    const now = Date.now();
    for (const [id, invitation] of this.invitations) {
      if (
        (invitation.status === 'pending' || invitation.status === 'accepted') &&
        invitation.expiresAt <= now
      ) {
        invitation.status = 'expired';
        invitation.finishedAt = now;
      }
      if (
        invitation.finishedAt !== null &&
        now - invitation.finishedAt >= INVITE_KEEP_MS
      ) {
        this.invitations.delete(id);
      }
    }
  }

  private gone(): GoneException {
    return new GoneException(
      userError(ApiErrorCode.TAXI_INVITE_GONE, 'The invitation is gone'),
    );
  }

  private view(invitation: Invitation): TaxiInvitation {
    return {
      id: invitation.id,
      stopId: invitation.stopId,
      callerUuid: invitation.callerUuid,
      callerName: invitation.callerName,
      riderUuid: invitation.riderUuid,
      riderName: invitation.riderName,
      status: invitation.status,
      expiresAt: new Date(invitation.expiresAt).toISOString(),
      outcome: invitation.outcome,
    };
  }
}
