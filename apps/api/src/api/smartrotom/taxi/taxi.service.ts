import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import { STARBANK_ACCOUNT_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { IStarbankAccountRepository } from '../starbank/repositories/interfaces/starbank-account.repository';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import { TransactionType } from '../starbank/enums/transaction-type.enum';
import { TAXI_ACCOUNT } from '../starbank/house-accounts';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { AuditoriaService } from '../gobierno/_shared/auditoria.service';
import { TaxiStop } from '../wingull/entities/taxi-stop.entity';
import { TeleportOutcome } from '../wingull/entities/teleport-outcome.entity';
import { PassengerOutcome } from '../wingull/entities/group-teleport-outcome.entity';
import {
  MyTaxiTrips,
  TaxiConfig,
  TaxiQuote,
  TaxiStatus,
  TaxiTripView,
  TripResult,
} from './entities/taxi.entity';
import {
  ARRIVAL_TOLERANCE_BLOCKS,
  BONOTAXI_CAP,
  BONOTAXI_EVERY,
  INVITE_RADIUS,
  MINIMUM_FARE,
  PRICE_PER_BLOCK,
  TRIP_CONCEPT_PREFIX,
  distanceBetween,
  quoteFare,
} from './fare';
import { TaxiTripsRepository } from './repositories/taxi-trips.repository';
import { TaxiInvitationsService } from './services/taxi-invitations.service';

/**
 * Riding the taxi.
 *
 * **The player travels first and pays second.** Transferring the fare from the browser and
 * then asking the mod to move the player leaves every ordinary failure — logged out, stop
 * deleted, no safe arrival — with somebody charged and standing where they were, and no refund
 * path (StarBank has no reversal, only a compensating transfer).
 *
 * Charging afterwards removes that hole rather than compensating for it: a trip that did not
 * happen writes no ledger row and no trip row, so it seals no Bonotaxi box.
 *
 * The residual risk is the mirror case: a teleport that succeeds and a charge that then fails
 * is a free ride. That window is one local DB write after every validation has passed, and it
 * is logged as a debt rather than swallowed.
 */
@Injectable()
export class TaxiService {
  constructor(
    private readonly logger: Logger,
    private readonly wingull: WingullFacadeService,
    private readonly houseAccounts: StarbankHouseAccountService,
    private readonly auditoria: AuditoriaService,
    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accountRepository: IStarbankAccountRepository,
    private readonly tripsRepository: TaxiTripsRepository,
    private readonly invitations: TaxiInvitationsService,
  ) {}

  async getConfig(): Promise<TaxiConfig> {
    return {
      minimumFare: MINIMUM_FARE,
      pricePerBlock: PRICE_PER_BLOCK,
      serviceAccountId: await this.houseAccounts.resolveAccountId(TAXI_ACCOUNT),
      tripConceptPrefix: TRIP_CONCEPT_PREFIX,
      bonotaxiEvery: BONOTAXI_EVERY,
      bonotaxiCap: BONOTAXI_CAP,
    };
  }

  /**
   * What a trip to `stopId` would cost the caller right now: the same `quoteFare` `takeTrip`
   * charges with, from the same server-read position and the caller's own Bonotaxi count.
   * Nothing is reserved; `takeTrip` always prices again.
   */
  async quote(
    uuid: string,
    stopId: string,
    originStopId?: string,
  ): Promise<TaxiQuote> {
    const stop = await this.findStop(stopId);
    if (originStopId) {
      // Consulta: priced stop to stop for a player who is not in Teras. No position is read
      // and no Bonotaxi box is counted, so the quote never promises a discount the trip
      // would not get; the pay button is disabled in this mode anyway.
      const from = await this.findStop(originStopId);
      return quoteFare({ distance: distanceBetween(from, stop), sealed: 0 });
    }
    const origin = await this.requireOnline(uuid);
    const sealed = await this.tripsRepository.bonoSealed(uuid);
    // Riders come from the accepted invitations the server holds, never from the query.
    const riders = this.invitations.acceptedFor(uuid, stopId).length;
    return quoteFare({
      distance: distanceBetween(origin, stop),
      sealed,
      riders,
    });
  }

  /**
   * Where the caller is right now, as the game server reports it, for the page to measure
   * fares from when it is open outside the game. Offline is an ordinary answer, not an error.
   * A game server older than the `inDungeonRun` field leaves it unknown (null).
   */
  async myStatus(uuid: string): Promise<TaxiStatus> {
    const position = await this.wingull.getPlayerPosition(uuid);
    const readAt = new Date().toISOString();
    if (!position?.online) {
      return {
        online: false,
        x: null,
        z: null,
        dimension: null,
        inDungeonRun: null,
        readAt,
      };
    }
    return {
      online: true,
      x: position.x,
      z: position.z,
      dimension: position.dimension,
      inDungeonRun:
        typeof position.inDungeonRun === 'boolean'
          ? position.inDungeonRun
          : null,
      readAt,
    };
  }

  /**
   * The caller's whole taxi history, from `rotom_taxi_trips`: paid and free trips, plus the
   * ledger trips that were backfilled as `legacy` (history only, they never seal a Bonotaxi
   * box). Uncapped. `bono` is the caller's card right now.
   */
  async listMyTrips(uuid: string): Promise<MyTaxiTrips> {
    const [rows, sealed] = await Promise.all([
      this.tripsRepository.listByUuid(uuid),
      this.tripsRepository.bonoSealed(uuid),
    ]);

    const trips: TaxiTripView[] = rows.map((row) => ({
      id: row.id,
      stopId: row.stopId,
      charged: row.charged,
      fullFare: row.fullFare,
      kind: row.kind,
      riders: row.riders,
      distance: row.distance,
      transactionId: row.transactionId,
      createdAt: new Date(row.createdAt).toISOString(),
    }));

    return {
      trips,
      since: trips.length ? trips[trips.length - 1].createdAt : null,
      bono: {
        sealed,
        freeNext: quoteFare({ distance: 0, sealed }).free,
      },
    };
  }

  /**
   * `riderUuids` are the riders the caller wants aboard. Only those who accepted THIS caller's
   * invitation for THIS stop travel; anyone else listed is ignored, and the fare counts only
   * accepted riders (the server's view, not the request's).
   */
  async takeTrip(
    stopId: string,
    uuid: string,
    riderUuids: string[] = [],
  ): Promise<TripResult> {
    const stop = await this.findStop(stopId);

    // Priced from where the player actually is, read from the game server — not from a
    // position the browser reports, and never from a quote the browser holds. This is also
    // the online check.
    const origin = await this.requireOnline(uuid);

    const distance = distanceBetween(origin, stop);
    const sealed = await this.tripsRepository.bonoSealed(uuid);
    const aboard = riderUuids.length
      ? this.invitations
          .acceptedFor(uuid, stopId)
          .filter((invitation) => riderUuids.includes(invitation.riderUuid))
      : [];
    // The most this trip can cost (every rider arrives): the caller must be able to afford it.
    const ceiling = quoteFare({ distance, sealed, riders: aboard.length });
    await this.assertCanAfford(uuid, ceiling.total);

    // Travel first, charge second. A free trip only skips the ledger call.
    let fare = ceiling;
    let confirmedByPosition = false;
    let arrivedUuids: string[] = [];
    let leftBehind: string[] = [];

    if (aboard.length === 0) {
      const outcome = await this.wingull.teleportPlayer(stopId, uuid);
      confirmedByPosition = outcome.ok
        ? false
        : await this.resolveOrThrow(outcome, uuid, stop);
    } else {
      const results = await this.travelGroup(
        stop,
        uuid,
        aboard.map((invitation) => invitation.riderUuid),
      );
      confirmedByPosition = results.confirmedByPosition;
      // A rider left behind is not charged to the caller: the fare counts who ARRIVED.
      arrivedUuids = aboard
        .filter(
          (invitation) => results.riders.get(invitation.riderUuid) === 'ok',
        )
        .map((invitation) => invitation.riderUuid);
      leftBehind = aboard
        .filter((invitation) => !arrivedUuids.includes(invitation.riderUuid))
        .map((invitation) => invitation.riderName);
      fare = quoteFare({ distance, sealed, riders: arrivedUuids.length });
      for (const invitation of aboard) {
        this.invitations.complete(
          invitation.id,
          results.riders.get(invitation.riderUuid) ?? 'too_far',
        );
      }
    }

    const transactionId =
      fare.total > 0 ? await this.charge(uuid, stop, fare.total) : null;
    const kind = fare.free ? 'free' : 'paid';

    const tripId = await this.recordTrip(uuid, stop, fare, kind, transactionId);
    await this.recordGuests(arrivedUuids, stop, fare);

    return {
      stopId,
      price: fare.total,
      distance,
      confirmedByPosition,
      tripId,
      charged: fare.total,
      fullFare: fare.base,
      discount: fare.discount,
      kind,
      transactionId,
      riders: arrivedUuids.length,
      leftBehind,
    };
  }

  /**
   * One group teleport. A driver refusal ends the trip exactly like a solo one (nobody moved,
   * nothing charged). An ambiguous answer (503, timeout) is settled by reading positions back:
   * the driver must be standing at the stop, and each rider who is too is counted as arrived.
   */
  private async travelGroup(
    stop: TaxiStop,
    uuid: string,
    riderUuids: string[],
  ): Promise<{
    riders: Map<string, PassengerOutcome>;
    confirmedByPosition: boolean;
  }> {
    const outcome = await this.wingull.teleportGroup(
      stop.id,
      uuid,
      riderUuids,
      INVITE_RADIUS,
    );
    if (outcome.ok) {
      return {
        riders: new Map(
          outcome.passengers.map((passenger) => [
            passenger.uuid,
            passenger.outcome,
          ]),
        ),
        confirmedByPosition: false,
      };
    }
    if (outcome.reason === 'not_available') {
      throw new ServiceUnavailableException(
        userError(ApiErrorCode.TAXI_SERVER_BUSY, outcome.message),
      );
    }
    await this.resolveOrThrow(
      {
        ok: false,
        reason: outcome.reason,
        status: outcome.status,
        message: outcome.message,
      },
      uuid,
      stop,
    );
    const riders = new Map<string, PassengerOutcome>();
    for (const riderUuid of riderUuids) {
      riders.set(
        riderUuid,
        (await this.isStandingAt(riderUuid, stop)) ? 'ok' : 'too_far',
      );
    }
    return { riders, confirmedByPosition: true };
  }

  // A guest row is the rider's own record of a trip somebody else paid for: charged 0, no ledger
  // row, never seals a Bonotaxi box. `fullFare` keeps the trip's fare so the receipt can show it.
  private async recordGuests(
    riderUuids: string[],
    stop: TaxiStop,
    fare: ReturnType<typeof quoteFare>,
  ): Promise<void> {
    for (const riderUuid of riderUuids) {
      try {
        await this.tripsRepository.insert({
          uuid: riderUuid,
          stopId: stop.id,
          distance: Math.round(fare.distance),
          fullFare: fare.base,
          charged: 0,
          kind: 'guest',
          riders: 0,
          transactionId: null,
        });
      } catch (error: any) {
        this.logger.error(
          `Taxi: unrecorded guest trip: ${riderUuid} arrived at '${stop.id}' as a guest but the ` +
            `row could not be written (${error.message}).`,
        );
      }
    }
  }

  // The player has already arrived and the money (if any) already moved, so a failure to write
  // the trip row must not turn into a refusal: it is logged with everything needed to rebuild
  // the row by hand. The cost is that the Bonotaxi may lag one trip.
  private async recordTrip(
    uuid: string,
    stop: TaxiStop,
    fare: ReturnType<typeof quoteFare>,
    kind: 'paid' | 'free',
    transactionId: number | null,
  ): Promise<number | null> {
    try {
      return await this.tripsRepository.insert({
        uuid,
        stopId: stop.id,
        distance: Math.round(fare.distance),
        fullFare: fare.base,
        charged: fare.total,
        kind,
        riders: fare.riders,
        transactionId,
      });
    } catch (error: any) {
      this.logger.error(
        `Taxi: unrecorded trip: ${uuid} travelled to '${stop.id}' (charged ${fare.total}, ` +
          `kind ${kind}, riders ${fare.riders}, transactionId ${transactionId ?? 'none'}) but ` +
          `the trip row could not be written (${error.message}).`,
      );
      return null;
    }
  }

  private async requireOnline(uuid: string) {
    const origin = await this.wingull.getPlayerPosition(uuid);
    if (!origin?.online) {
      throw new UnprocessableEntityException(
        userError(
          ApiErrorCode.TAXI_PLAYER_OFFLINE,
          `Player ${uuid} is not online`,
        ),
      );
    }
    return origin;
  }

  /**
   * Moves a player because an admin said so. **Not a trip.**
   *
   * No fare, so no ledger row — which is the point: the trip history is `rotom_taxi_trips` and an admin
   * moving somebody is not something that belongs in their passport. It deliberately does not reuse `takeTrip`; a
   * zero-value trip would be a lie in the ledger.
   *
   * Being moved with no explanation is alarming, so the player is told in the same flow.
   */
  async adminTeleport(
    stopId: string,
    uuid: string,
    actorUuid: string,
    reason?: string,
  ): Promise<void> {
    // Called for the 404 it throws when the stop does not exist.
    await this.findStop(stopId);
    const outcome = await this.wingull.teleportPlayer(stopId, uuid);

    if (!outcome.ok) {
      // An offline player is an ordinary "can't, they're not here" here rather than a lost
      // fare, and `unresolved` needs no position check either: nothing was going to be charged.
      await this.rejectAdminTeleport(outcome);
    }

    await this.auditoria.log({
      actorUuid,
      action: 'teleport',
      target: reason
        ? `jugador ${uuid} → ${stopId} (${reason})`
        : `jugador ${uuid} → ${stopId}`,
      dep: 'administracion',
      source: 'actividad',
    });

    await this.notifyMoved(uuid, stopId, reason);
  }

  private async rejectAdminTeleport(
    outcome: Extract<TeleportOutcome, { ok: false }>,
  ): Promise<never> {
    switch (outcome.reason) {
      case 'offline':
        throw new UnprocessableEntityException(
          userError(ApiErrorCode.TAXI_PLAYER_OFFLINE, outcome.message),
        );
      case 'unknown_stop':
        throw new NotFoundException(
          userError(ApiErrorCode.TAXI_STOP_NOT_FOUND, outcome.message),
        );
      case 'unsafe_arrival':
        throw new ConflictException(
          userError(ApiErrorCode.TAXI_UNSAFE_ARRIVAL, outcome.message),
        );
      case 'in_dungeon_run':
        throw new ConflictException(
          userError(ApiErrorCode.TAXI_IN_DUNGEON_RUN, outcome.message),
        );
      default:
        throw new ServiceUnavailableException(
          userError(ApiErrorCode.TAXI_SERVER_BUSY, outcome.message),
        );
    }
  }

  // The whisper is courtesy, not correctness: the player has already been moved, so failing to
  // tell them must not fail the action an admin already carried out.
  private async notifyMoved(
    uuid: string,
    stopId: string,
    reason?: string,
  ): Promise<void> {
    const text = reason
      ? `Has sido trasladado a ${stopId} por un administrador: ${reason}`
      : `Has sido trasladado a ${stopId} por un administrador`;
    try {
      await this.wingull.sendMessage(uuid, text);
    } catch (error: any) {
      this.logger.warn(
        `Taxi: could not tell ${uuid} they were moved to '${stopId}': ${error.message}`,
      );
    }
  }

  /**
   * The mod refused, or never answered. Decides whether the player still travelled.
   *
   * Everything except `unresolved` means the mod changed nothing in-game — it validates the
   * stop, the player and the arrival before it moves anyone — so those all end the trip with
   * no charge. `unresolved` is the one case where the teleport may have happened anyway
   * (a busy server thread, a timeout, an unreachable host), and the only honest way to find
   * out is to look at where the player is now.
   *
   * @returns true when the trip is settled on a position read rather than the mod's word
   */
  private async resolveOrThrow(
    outcome: Extract<TeleportOutcome, { ok: false }>,
    uuid: string,
    stop: TaxiStop,
  ): Promise<boolean> {
    switch (outcome.reason) {
      case 'offline':
        throw new UnprocessableEntityException(
          userError(ApiErrorCode.TAXI_PLAYER_OFFLINE, outcome.message),
        );
      case 'unknown_stop':
        throw new NotFoundException(
          userError(ApiErrorCode.TAXI_STOP_NOT_FOUND, outcome.message),
        );
      case 'unsafe_arrival':
        throw new ConflictException(
          userError(ApiErrorCode.TAXI_UNSAFE_ARRIVAL, outcome.message),
        );
      case 'in_dungeon_run':
        throw new ConflictException(
          userError(ApiErrorCode.TAXI_IN_DUNGEON_RUN, outcome.message),
        );
      case 'unauthorized':
        // Not the player's fault, and not something they can act on — but it must be loud,
        // because every trip on the server is failing until somebody fixes the token.
        this.logger.error(
          `Taxi: the game server rejected our credentials (${outcome.message}). No trips can run.`,
        );
        throw new ServiceUnavailableException(
          userError(ApiErrorCode.TAXI_SERVER_BUSY, outcome.message),
        );
      case 'unresolved':
        break;
    }

    if (await this.isStandingAt(uuid, stop)) {
      this.logger.warn(
        `Taxi: teleport of ${uuid} to '${stop.id}' was unconfirmed (${outcome.status}) but they ` +
          'are standing at the stop; charging the fare.',
      );
      return true;
    }

    this.logger.warn(
      `Taxi: teleport of ${uuid} to '${stop.id}' was unconfirmed (${outcome.status}) and they are ` +
        'not at the stop; charging nothing.',
    );
    throw new ServiceUnavailableException(
      userError(ApiErrorCode.TAXI_SERVER_BUSY, outcome.message),
    );
  }

  // A position read that itself fails cannot prove an arrival, so it settles as "did not
  // travel" — the player keeps their money and can try again.
  private async isStandingAt(uuid: string, stop: TaxiStop): Promise<boolean> {
    try {
      const now = await this.wingull.getPlayerPosition(uuid);
      if (!now?.online) return false;
      return distanceBetween(now, stop) <= ARRIVAL_TOLERANCE_BLOCKS;
    } catch (error: any) {
      this.logger.warn(
        `Taxi: could not read back the position of ${uuid} to confirm the trip: ${error.message}`,
      );
      return false;
    }
  }

  /**
   * Takes the fare. The player has already arrived, so a failure here is a debt, not a refusal:
   * it is logged with everything needed to settle it by hand before the exception surfaces.
   */
  private async charge(
    uuid: string,
    stop: TaxiStop,
    price: number,
  ): Promise<number> {
    try {
      return await this.houseAccounts.credit(
        TAXI_ACCOUNT,
        uuid,
        price,
        TransactionType.COMPRA,
        `${TRIP_CONCEPT_PREFIX}${stop.id}`,
      );
    } catch (error: any) {
      this.logger.error(
        `Taxi: ${uuid} travelled to '${stop.id}' but the ${price} fare could not be charged ` +
          `(${error.message}). This is an unpaid trip.`,
      );
      throw error;
    }
  }

  private async findStop(stopId: string): Promise<TaxiStop> {
    const stops = await this.wingull.getTaxiStops();
    const stop = stops?.find((candidate) => candidate.id === stopId);
    if (!stop) {
      throw new NotFoundException(
        userError(
          ApiErrorCode.TAXI_STOP_NOT_FOUND,
          `Unknown taxi stop '${stopId}'`,
        ),
      );
    }
    return stop;
  }

  // Checked up front so a player is not teleported into a trip they cannot pay for — the
  // ledger would refuse the transfer afterwards and the ride would be free.
  private async assertCanAfford(uuid: string, price: number): Promise<void> {
    const account = await this.accountRepository.findUserMainAccount(uuid);
    if (!account) {
      throw new NotFoundException(
        userError(
          ApiErrorCode.TAXI_INSUFFICIENT_FUNDS,
          `Player ${uuid} has no main StarBank account`,
        ),
      );
    }
    if ((account.balance ?? 0) < price) {
      throw new BadRequestException(
        userError(
          ApiErrorCode.TAXI_INSUFFICIENT_FUNDS,
          `Fare is ${price}, balance is ${account.balance ?? 0}`,
        ),
      );
    }
  }
}
